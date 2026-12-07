import React, { memo } from "react";
import { Activity, AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Info, Layers, Trophy, X } from "lucide-react";
import { ELEMENTS, ELEMENT_BY_ID, STAGES, getElementUnlockStage, type GameMode } from "../game/catalog";
import { ACHIEVEMENTS, SYNERGY_RULES } from "../game/cityDynamics";
import { effective } from "../game/cityEconomy";
import { populationThreshold } from "../game/progression";
import { CITY_GRANTS, grantProgress } from "../game/cityGrants";
import { type GameState, type HistorySample } from "../game/simulation";
import { STAGE_CATALOG } from "../game/stageCatalog";

const Sparkline: React.FC<{ data: HistorySample[]; pick: (h: HistorySample) => number; color: string; label: string; fmt: (n: number) => string }> = ({
  data,
  pick,
  color,
  label,
  fmt,
}) => {
  const w = 220;
  const h = 46;
  const vals = data.map(pick);
  const last = vals.length ? vals[vals.length - 1] : 0;
  const first = vals.length ? vals[0] : 0;
  const min = Math.min(...vals, 0);
  const max = Math.max(...vals, 1);
  const pts = vals
    .map((v, i) => `${(i / Math.max(1, vals.length - 1)) * w},${h - 3 - ((v - min) / Math.max(1e-6, max - min)) * (h - 6)}`)
    .join(" ");
  const delta = last - first;
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-2.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] font-bold text-stone-600">{label}</span>
        <span className="font-mono-num text-sm font-extrabold text-stone-900">{fmt(last)}</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-1 h-12 w-full" preserveAspectRatio="none" aria-hidden="true">
        {vals.length > 1 ? (
          <>
            <polyline points={`0,${h} ${pts} ${w},${h}`} fill={color} fillOpacity={0.12} stroke="none" />
            <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
          </>
        ) : (
          <text x={4} y={h / 2} fontSize={10} fill="#a8a29e">
            collecting data…
          </text>
        )}
      </svg>
      <div className={`font-mono-num text-[10px] font-bold ${delta >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
        {delta >= 0 ? "▲" : "▼"} {fmt(Math.abs(delta))} over {Math.round(((data[data.length - 1]?.t ?? 0) - (data[0]?.t ?? 0)) / 60)} min
      </div>
    </div>
  );
};

function catalogUnlocks(mode: GameMode) {
  const rows: { id: string; label: string }[][] = STAGES.map(() => []);
  for (const [, ids] of STAGE_CATALOG) for (const id of ids) {
    const def = ELEMENT_BY_ID[id];
    if (mode === "real" && def.category === "christmas") continue;
    rows[getElementUnlockStage(def, mode) - 1].push({
      id,
      label: def.wealthThreshold ? `${def.name} · $${def.wealthThreshold.toLocaleString()} wealth` : def.name,
    });
  }
  return rows;
}
const stageUnlocks = catalogUnlocks("god");
const realStageUnlocks = catalogUnlocks("real");

const StageLadder = memo(function StageLadder({ mode, reached, scale }: {
  mode: GameMode;
  reached: number;
  scale?: number;
}) {
  const unlocks = mode === "real" ? realStageUnlocks : stageUnlocks;
  return (
    <div className="ui-stage-report">
      {mode === "real" && <p className="ui-card-meta">Christmas Village elements are available from the start in Real mode.</p>}
      <ol className="ui-stage-ladder" aria-label="Civilization stages" role="list">
        {STAGES.map(item => (
          <li key={item.stage} className="ui-panel-card ui-stage-entry" data-reached={item.stage <= reached}>
            <header className="ui-stage-head">
              <h3>
                <span className="ui-tag">Stage {item.stage}</span>
                <span>{item.name}</span>
              </h3>
              <p className="ui-card-meta">{populationThreshold(item.minPop, mode, scale).toLocaleString()} population</p>
            </header>
            <p className="ui-card-meta">{mode === "real" && item.stage > 1
              ? `${unlocks[item.stage - 1].length} catalog additions` : item.note}</p>
            <ul className="ui-tags ui-stage-unlocks" aria-label="Catalog additions" role="list">
              {unlocks[item.stage - 1].map(({ id, label }) => (
                <li key={id} className="ui-stage-unlock">{label}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
});

export type ReportSection = "meters" | "trends" | "stages" | "rules";

/** Body sections of the former City report, hosted by the City sheet (Issues and Goals tabs). */
export const CityReport: React.FC<{ state: GameState; tab: ReportSection }> = ({ state, tab }) => {
  const m = state.metrics;

  const meters = [
    { label: "Power Grid", supply: m.powerSupply, demand: m.powerDemand },
    { label: "Clean Water", supply: m.waterSupply, demand: m.waterDemand },
    { label: "Garbage Capacity", supply: m.wasteCapacity, demand: m.wasteDemand },
    { label: "Jobs & Workplaces", supply: m.jobsAvailable, demand: m.jobsNeeded },
    { label: "Food & Groceries", supply: m.foodSupply, demand: m.foodDemand },
    { label: "Schools & Education", supply: m.educationSupply, demand: m.educationDemand },
    { label: "Parks & Leisure", supply: m.recreationSupply, demand: m.recreationDemand,
      detail: [
        m.sculptedLeisure ? m.sculptedLeisure.toLocaleString() + " from Sculpt" : "",
        m.brushLeisure ? m.brushLeisure.toLocaleString() + " from planting" : "",
        m.offRoadLeisure ? m.offRoadLeisure.toLocaleString() + " from parks without streets" : "",
      ].filter(Boolean).join(" · ") },
    ...(m.govDemand > 0
      ? [{ label: "Government Services", supply: m.govSupply, demand: m.govDemand }]
      : []),
  ];

  return (
    <div className="city-report">
          {tab === "meters" && (
            <div className="space-y-5">
              {/* Supply vs Demand Meters */}
              {(
                <div>
                  <h3 className="font-display mb-2.5 text-sm font-bold text-stone-800">
                    Service Supply vs Citizen Demand
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {meters.map((row) => {
                      const ok = row.supply >= row.demand;
                      const pct =
                        row.demand === 0
                          ? 100
                          : Math.min(100, Math.round((row.supply / row.demand) * 100));
                      return (
                        <div
                          key={row.label}
                          className="rounded-lg border border-stone-200 bg-white p-2.5"
                        >
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-stone-700">{row.label}
                              {"detail" in row && row.detail && <small className="ui-kpi-sub">{row.detail}</small>}
                            </span>
                            <span
                              className={`font-mono-num font-bold ${
                                ok ? "text-emerald-700" : "text-rose-700"
                              }`}
                            >
                              {row.supply} / {row.demand}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-xs bg-stone-200">
                            <div
                              className={`h-full ${ok ? "bg-emerald-600" : "bg-rose-600"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {/* Defense Roster & Readiness Breakdown */}
              {(m.defenseUnlocked || m.totalDefenders > 0) && (
                <div className="rounded-lg border border-stone-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-stone-800">
                      Island Defense Readiness ({m.defenseRating}%)
                    </h3>
                    <span className="font-mono-num text-xs font-bold text-stone-600">
                      Power {m.defensePower} / Target {m.requiredDefensePower}
                      {state.mode !== "god" && m.defenseUnlocked
                        ? ` · Stage Raid Sev ${m.stageAttackSeverity.toFixed(1)}`
                        : ""}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                    <div className="rounded border border-emerald-200 bg-emerald-50/70 p-2 text-center">
                      <div className="font-mono-num text-sm font-extrabold text-emerald-900">
                        {m.soldiersCount}
                      </div>
                      <div className="text-[10px] font-bold text-emerald-700">Soldiers</div>
                    </div>
                    <div className="rounded border border-emerald-200 bg-emerald-50/70 p-2 text-center">
                      <div className="font-mono-num text-sm font-extrabold text-emerald-900">
                        {m.tanksCount}
                      </div>
                      <div className="text-[10px] font-bold text-emerald-700">Tanks</div>
                    </div>
                    <div className="rounded border border-sky-200 bg-sky-50/70 p-2 text-center">
                      <div className="font-mono-num text-sm font-extrabold text-sky-900">
                        {m.navalBoatsCount}
                      </div>
                      <div className="text-[10px] font-bold text-sky-700">Patrol Boats</div>
                    </div>
                    <div className="rounded border border-blue-200 bg-blue-50/60 p-2 text-center">
                      <div className="font-mono-num text-sm font-extrabold text-blue-900">
                        {m.copsCount}
                      </div>
                      <div className="text-[10px] font-bold text-blue-700">Police</div>
                    </div>
                    <div className="rounded border border-indigo-200 bg-indigo-50/60 p-2 text-center">
                      <div className="font-mono-num text-sm font-extrabold text-indigo-900">
                        {m.swatCount}
                      </div>
                      <div className="text-[10px] font-bold text-indigo-700">SWAT</div>
                    </div>
                    <div className="rounded border border-stone-200 bg-stone-50 p-2 text-center">
                      <div className="font-mono-num text-sm font-extrabold text-stone-900">
                        {m.totalDefenders}
                      </div>
                      <div className="text-[10px] font-bold text-stone-600">Total Force</div>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-stone-500">
                    Army & naval bases generate the majority of island defense power; police and SWAT respond alongside defenders with light tactical support.
                  </p>
                </div>
              )}
            </div>
          )}

          {tab === "trends" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Sparkline data={state.history ?? []} pick={(h) => h.pop} color="#0369a1" label="Population" fmt={(n) => Math.round(n).toLocaleString()} />
                <Sparkline data={state.history ?? []} pick={(h) => h.wealth??h.money} color="#b45309" label="City wealth" fmt={(n) => `$${Math.round(n).toLocaleString()}`} />
                <Sparkline data={state.history ?? []} pick={(h) => h.happy} color="#047857" label="Happiness" fmt={(n) => `${Math.round(n)}%`} />
              </div>

              <section className="rounded-lg border border-stone-200 bg-white p-3">
                <h4 className="font-display text-sm font-bold text-stone-900">Public works grants</h4>
                <p className="mt-1 text-xs text-stone-600">
                  {state.mode === "god" ? "Explore the goals used in Real and Survival modes." : "Meet all targets at once to earn a one-time treasury payment."}
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {CITY_GRANTS.map(grant => {
                    const paid = state.awardedGrants?.includes(grant.id);
                    return (
                      <div key={grant.id} className="rounded-md border border-stone-200 p-2">
                        <div className="flex items-baseline justify-between gap-2 text-xs font-bold">
                          <span>{grant.name}</span>
                          <span className="text-emerald-700">{paid ? "Received " : ""}${grant.reward.toLocaleString()}</span>
                        </div>
                        {!paid && grantProgress(grant, m, state.mode).map(target => (
                          <div key={target.label} className="mt-1 flex justify-between gap-2 text-[11px] text-stone-600">
                            <span>{target.label}</span>
                            <span className="font-mono-num">{target.current}{target.unit} / {target.goal}{target.unit}</span>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </section>

              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                {[
                  { k: "Cash flow", v: `${(m.netIncomePerTick ?? 0) >= 0 ? "+" : ""}${(m.netIncomePerTick ?? 0).toFixed(1)}/s`, sub: `in ${m.grossIncomePerTick ?? 0} · upkeep ${m.upkeepPerTick ?? 0}` },
                  { k: "Traffic", v: `${m.congestion ?? 0}%`, sub: `${m.trafficTrips ?? 0} trips · ${m.transitShare ?? 0}% transit` },
                  { k: "Power mix", v: `${m.renewablePct ?? 0}% green`, sub: `☀ ${Math.round((m.solarFactor ?? 1) * 100)}% · 🌬 ${Math.round((m.windFactor ?? 1) * 100)}%` },
                  { k: "Land value", v: (m.landValueAvg ?? 0.5).toFixed(2), sub: `pollution ${(m.pollutionAvg ?? 0).toFixed(1)}` },
                ].map((c) => (
                  <div key={c.k} className="rounded-lg border border-stone-200 bg-white p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-stone-500">{c.k}</div>
                    <div className="font-mono-num text-sm font-extrabold text-stone-900">{c.v}</div>
                    <div className="text-[10px] text-stone-500">{c.sub}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-stone-200 bg-white p-3">
                <h4 className="font-display text-sm font-bold text-stone-900">
                  Neighbourhood Synergies · {m.synergyCount ?? 0} active
                </h4>
                <p className="mt-0.5 text-[11px] text-stone-500">Each synergy adds +12% output (up to +48%). Build smart neighbours!</p>
                <div className="mt-2 grid grid-cols-1 gap-1 text-[11px] sm:grid-cols-2">
                  {SYNERGY_RULES.map((r) => {
                    const n = state.elements.filter((e) => e.synergies?.includes(r.id)).length;
                    return (
                      <div key={r.id} className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 ${n > 0 ? "bg-violet-50 text-violet-900" : "text-stone-500"}`}>
                        <span>{r.emoji}</span>
                        <span className="font-bold">{r.label}</span>
                        <span className="ml-auto font-mono-num">{n > 0 ? `×${n}` : ""}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-stone-200 bg-white p-3">
                <h4 className="font-display text-sm font-bold text-stone-900">
                  Trophies · {(state.achievements ?? []).length}/{ACHIEVEMENTS.length}
                </h4>
                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {ACHIEVEMENTS.map((a) => {
                    const got = (state.achievements ?? []).includes(a.id);
                    return (
                      <div
                        key={a.id}
                        className={`rounded-md border px-2 py-1.5 ${got ? "border-amber-400 bg-amber-50" : "border-stone-200 bg-stone-50 opacity-60"}`}
                        title={a.detail}
                      >
                        <div className="text-[11px] font-extrabold text-stone-900">
                          {got ? a.emoji : "🔒"} {a.title}
                        </div>
                        <div className="text-[10px] leading-tight text-stone-500">{a.detail}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === "stages" && (
            <StageLadder
              mode={state.mode}
              reached={state.mode === "god" ? STAGES.length : state.highestStageReached}
              scale={state.mode === "god" ? effective(state, "stageScale", 100) : undefined}
            />
          )}

          {tab === "rules" && (
            <div className="space-y-4 text-xs leading-relaxed text-stone-700">
              <div className="rounded-lg border border-stone-200 bg-white p-3.5">
                <h4 className="font-display text-sm font-bold text-stone-900">
                  Upgrades and architectural styles
                </h4>
                <p className="mt-1">
                  Select a site to see its next level and price. You can upgrade immediately, including while the city is
                  paused. Paid upgrades draw from the treasury. The site keeps its style and fits on its existing lot when
                  expansion space is tight.
                </p>
                <p className="mt-1.5">
                  Every element grows <strong>in its own way</strong>: farms, parks and bases sprawl
                  outward (up to 4×4), towers and turbines shoot skyward, factories become compounds,
                  temples and landmarks gain grandeur, and ships climb hull classes. Each level has its
                  own name — check the inspector to see what's next. Roads, bridges and tracks stay 1×1
                  but gain lanes, lights and capacity.
                </p>
              </div>

              <div className="rounded-lg border border-stone-200 bg-white p-3.5">
                <h4 className="font-display text-sm font-bold text-stone-900">Living City Systems</h4>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li><strong>Traffic:</strong> every building makes trips; roads have capacity by type & level. Rush hour makes journeys slower. Completed passenger trips relieve demand near their stops.</li>
                  <li><strong>Pollution & Land Value:</strong> industry, coal and landfills spread smog; trees, parks and swamps absorb it. Parks, water, landmarks and temples raise land value — homes on valuable land hold up to 2× the people, shops earn more.</li>
                  <li><strong>Synergies:</strong> smart neighbours boost output (Farmstead, Shopping District, Waterfront, Rail Freight…).</li>
                  <li><strong>Live power:</strong> solar follows the sun and clouds, wind turbines follow the wind, hydro loves rain.</li>
                  <li><strong>Auto-bridges:</strong> {state.mode === "real"
                    ? "From Stage 10, roads drawn across water can use the Stone Bridge."
                    : "Roads drawn across water use an available bridge, with ramps where it lands."}</li>
                  <li><strong>Upkeep:</strong> utilities and services cost money to run — keep your cash flow green.</li>
                </ul>
              </div>

              <div className="rounded-lg border border-stone-200 bg-white p-3.5">
                <h4 className="font-display text-sm font-bold text-stone-900">
                  Auto-Generated Cars, Trains & Pixel Villagers
                </h4>
                <p className="mt-1">
                  You never need to manually place cars or people. As soon as you connect buildings
                  with Roads or Train Tracks, pixel villagers, sedans, sports cars, Mini Coopers,
                  Cybertrucks, delivery trucks, buses, taxis, and trains automatically bring your
                  island to life!
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-stone-200 bg-white p-3">
                  <div className="font-display font-bold text-stone-900">God Mode</div>
                  <p className="mt-1">
                    Build freely with every project, level and style available. Accounts, food and
                    services operate live. Open God controls to experiment with a value or trigger an incident.
                  </p>
                </div>
                <div className="rounded-lg border border-stone-200 bg-white p-3">
                  <div className="font-display font-bold text-stone-900">Real Mode</div>
                  <p className="mt-1">
                    Begin at Stage 1: Village with {ELEMENTS.filter(e => e.isStarter).length} starter choices{state.mode === "real" ? " plus the Christmas Village collection" : ""}. Link homes to jobs & utilities
                    via roads, keep Happiness above 65%, and prepare police and defense as your city grows.
                    Stage {STAGES.length} opens at {STAGES.at(-1)!.minPop.toLocaleString()} residents.
                  </p>
                </div>
                <div className="rounded-lg border border-stone-200 bg-white p-3">
                  <div className="font-display font-bold text-stone-900">Survival Mode</div>
                  <p className="mt-1">
                    Three island days below an earned population benchmark trigger a collapse.
                    Rebuild within the recovery period. Professional crews need government authorization,
                    access and water. Routine fires begin at Boomtown after a grace period.
                  </p>
                </div>
              </div>
            </div>
          )}
    </div>
  );
};
