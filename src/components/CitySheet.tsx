import { usePeriodNames } from "./PeriodPicker";
import { eraStageTreatment } from "../game/eraStage";
import React, { useLayoutEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowUpRight, Coins, Eye, FlaskConical, Hammer, HeartPulse, Layers, MapPin, Shield, TrainFront, Trophy, Users, Wallet, Wrench } from "lucide-react";
import { ELEMENT_BY_ID, STAGES } from "../game/catalog";
import { WEALTH_PROJECTS } from "../game/wealthProjects";
import {
  buildingCharges,
  cityWealth,
  economyOf,
  effective,
  treasuryUpkeepRate,
  claimSurvivalGrant,
  canClaimSurvivalGrant,
  SURVIVAL_RECOVERY_SEC,
  SURVIVAL_REBUILD_GRANT,
  taxRateOf,
  stagePopulationThreshold,
  unlockWealth,
  wealthTiers,
} from "../game/cityEconomy";
import { cityIssues, type CityIssue, type IssueFix } from "../game/cityIssues";
import { isEssentialUtility, MAINTENANCE_INTERVAL_SEC, maintenanceStatus, type GameState, type HeatmapKind, type PlacedElement } from "../game/simulation";
import { CityEconomyPanel, economyTabTitles, type EconomyTab } from "./CityEconomyPanel";
import { CityReport } from "./CityReport";
import { growthLimit } from "./Hud";
import { TransitContent, type TransitContentProps } from "./TransitSheet";
import { BottomSheet, ListRow, type SheetHeight, type TabItem, Tabs } from "./ui";
import "./reportControls.css";

export type CityTab = "issues" | "people" | "money" | "goals" | "layers" | "transit";

const ECONOMY_REPORTS: TabItem<EconomyTab>[] = [
  { id: "population", label: economyTabTitles.population, icon: <Users size={18} aria-hidden="true" /> },
  { id: "happiness", label: economyTabTitles.happiness, icon: <HeartPulse size={18} aria-hidden="true" /> },
  { id: "wealth", label: economyTabTitles.wealth, icon: <Wallet size={18} aria-hidden="true" /> },
  { id: "site", label: economyTabTitles.site, icon: <MapPin size={18} aria-hidden="true" /> },
  { id: "safety", label: economyTabTitles.safety, icon: <Shield size={18} aria-hidden="true" /> },
  { id: "controls", label: economyTabTitles.controls, icon: <FlaskConical size={18} aria-hidden="true" /> },
];

const fmtMoney = (v: number) => {
  const abs = Math.abs(v);
  const sign = v < 0 ? "−" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 100_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${Math.round(abs).toLocaleString("en")}`;
};

const fmtSignedRate = (perMin: number) => {
  const abs = Math.abs(perMin);
  const sign = perMin > 0.05 ? "+" : perMin < -0.05 ? "−" : "";
  if (abs >= 10_000) return `${sign}$${(abs / 1_000).toFixed(1)}k/min`;
  return `${sign}$${Math.round(abs).toLocaleString("en")}/min`;
};

function MiniSparkline({ values, color, label }: { values: number[]; color: string; label: string }) {
  if (values.length < 2) {
    return (
      <div className="ui-spark-empty" aria-label={label}>
        <span>{label}</span>
        <small>Recording trend…</small>
      </div>
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 100;
      const y = 26 - ((v - min) / span) * 22;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const delta = values[values.length - 1] - values[0];
  return (
    <div className="ui-spark-card">
      <div className="ui-spark-head">
        <span>{label}</span>
        <strong className={delta < 0 ? "is-bad" : delta > 0 ? "is-good" : ""}>
          {delta >= 0 ? "+" : ""}
          {fmtMoney(delta)}
        </strong>
      </div>
      <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="ui-spark-svg" aria-hidden="true">
        <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
      </svg>
    </div>
  );
}

export function CitySheet({
  state,
  tab,
  onTab,
  mutate,
  selected,
  onFocus,
  onLocateUnconnected,
  onFix,
  onShowLayer,
  onShowPanel,
  onMaintainAll,
  layers,
  transitProps,
  height,
  onClose,
}: {
  state: GameState;
  tab: CityTab;
  onTab: (t: CityTab) => void;
  mutate: (fn: (s: GameState) => void) => void;
  selected?: PlacedElement;
  onFocus: (id: string) => void;
  onLocateUnconnected: () => void;
  onFix: (fix: IssueFix) => void;
  onShowLayer: (layer: HeatmapKind) => void;
  onShowPanel: (p: "transit" | "money" | "people") => void;
  onMaintainAll: () => void;
  layers?: React.ReactNode;
  transitProps?: Omit<TransitContentProps, "state" | "mutate" | "selected" | "onFocus">;
  height: SheetHeight;
  onClose: () => void;
}) {
  const issues = cityIssues(state);
  const problems = issues.filter((i) => i.severity === "critical" || i.severity === "warning");
  const limit = growthLimit(state);
  const {era} = usePeriodNames();
  const stage = STAGES[Math.max(0, Math.min(STAGES.length - 1, state.currentStage - 1))];
  const next = STAGES[state.currentStage];
  const growthIssue = issues.find((i) => i.id === "growth_limit");
  const tax = taxRateOf(state);
  const charges = buildingCharges(state);
  const econ = economyOf(state);
  const nextUtility = state.mode === "survival" ? state.elements.reduce<PlacedElement | undefined>((next, site) => {
    if (!isEssentialUtility(site) || maintenanceStatus(state, site) === "none") return next;
    const priority = (item: PlacedElement) => item.disrepair ? Infinity : item.maintTimerSec;
    return !next || priority(site) > priority(next) ? site : next;
  }, undefined) : undefined;
  const totalWealth = cityWealth(state);
  const peakWealth = unlockWealth(state);
  const wealthDeltaToday = totalWealth - econ.previousDay;
  const netPerMin = (state.metrics.netIncomePerTick ?? 0) * 60;
  const taxPerMin = (state.metrics.grossIncomePerTick ?? 0) * 60;
  const upkeepPerMin = treasuryUpkeepRate(state) * 60;
  const history = state.history ?? [];
  const moneySeries = history.slice(-30).map((h) => h.money);
  const wealthSeries = history.slice(-30).map((h) => h.wealth ?? h.money);
  const upcomingTier = wealthTiers().find((t) => t > peakWealth);
  const [report, setReport] = useState<EconomyTab>("population");
  const currentReport = report === "controls" && state.mode !== "god" ? "population" : report;
  const reports = state.mode === "god" ? ECONOMY_REPORTS : ECONOMY_REPORTS.slice(0, -1);
  const reportBody = useRef<HTMLDivElement>(null);
  const reportPositions = useRef<Partial<Record<EconomyTab, number>>>({});
  const rememberReport = () => {
    const body = reportBody.current?.closest<HTMLElement>(".ui-sheet-body");
    if (body) reportPositions.current[currentReport] = body.scrollTop;
  };
  const selectReport = (value: EconomyTab) => {
    if (currentReport === value) return;
    rememberReport();
    setReport(value);
  };

  useLayoutEffect(() => {
    const body = reportBody.current?.closest<HTMLElement>(".ui-sheet-body");
    if (tab === "people" && body) body.scrollTop = reportPositions.current[currentReport] ?? 0;
  }, [tab, currentReport]);

  const trailing = (i: CityIssue) =>
    i.repairAll ? (
      <button
        type="button"
        className="ui-row-action-icon"
        aria-label="Repair all"
        title="Repair all"
        onClick={onMaintainAll}
      >
        <Wrench size={14} />
      </button>
    ) : i.fix ? (
      <button
        type="button"
        className="ui-row-action-icon"
        aria-label={i.fix.label}
        title={i.fix.label}
        onClick={() => onFix(i.fix!)}
      >
        <Hammer size={14} />
      </button>
    ) : i.show && "layer" in i.show ? (
      <button
        type="button"
        className="ui-row-action-icon"
        aria-label="Show map layer"
        title="Show map layer"
        onClick={() => onShowLayer((i.show as { layer: HeatmapKind }).layer)}
      >
        <Eye size={14} />
      </button>
    ) : i.show && "panel" in i.show ? (
      <button
        type="button"
        className="ui-row-action-icon"
        aria-label="Open panel"
        title="Open panel"
        onClick={() => {
          const panel = (i.show as { panel: "transit" | "money" | "people" }).panel;
          onTab(panel);
          onShowPanel(panel);
        }}
      >
        <ArrowUpRight size={14} />
      </button>
    ) : undefined;

  const panel = {
    role: "tabpanel",
    id: "city-section-panel-" + tab,
    "aria-labelledby": "city-section-tab-" + tab,
    tabIndex: 0,
  } as const;

  return (
    <BottomSheet
      id="sheet-city"
      title="City"
      subtitle={state.mode === "god" ? "God mode" : "Stage " + stage.stage + " · " + eraStageTreatment(era,stage.stage).name}
      height={height}
      onClose={onClose}
      closeLabel="Close City"
      scrollKey={tab}
      dock={
        <div className="ui-sheet-dock">
          <Tabs
            label="City sections"
            className="ui-city-tabs"
            idPrefix="city-section"
            value={tab}
            onChange={value => {
              if (tab === "people") rememberReport();
              onTab(value);
            }}
            items={[
              { id: "issues", label: "Issues", icon: <AlertTriangle size={16} aria-hidden="true" />, badge: problems.length },
              { id: "people", label: "People", icon: <Users size={16} aria-hidden="true" /> },
              { id: "money", label: "Money", icon: <Coins size={16} aria-hidden="true" /> },
              { id: "goals", label: "Goals", icon: <Trophy size={16} aria-hidden="true" /> },
              { id: "layers", label: "Layers", icon: <Layers size={16} aria-hidden="true" /> },
              { id: "transit", label: "Transit", icon: <TrainFront size={16} aria-hidden="true" /> },
            ]}
          />
          {tab === "people" && <Tabs label="People reports" idPrefix="people-report" iconOnly
            value={currentReport} items={reports} onChange={selectReport} />}
        </div>
      }
    >
      {tab === "issues" && (
        <div className="ui-city-section" {...panel}>
          <div className="ui-list">
            {limit && (
              <ListRow
                icon="👥"
                tone={limit.atCap ? "warn" : undefined}
                title={limit.atCap ? "Growth capped by " + limit.need : "Room for " + limit.cap.toLocaleString() + " people"}
                subtitle={state.population.toLocaleString() + " / " + limit.cap.toLocaleString() + " · next need: " + limit.need}
                trailing={growthIssue ? trailing(growthIssue) : undefined}
              />
            )}
            {issues
              .filter((i) => i.severity !== "good" && i.id !== "growth_limit")
              .map((i) => {
                const locate = i.id === "disconnected";
                return (
                  <ListRow
                    key={i.id}
                    icon={i.severity === "info" ? "ⓘ" : "⚠"}
                    tone={i.severity === "critical" ? "bad" : i.severity === "warning" ? "warn" : undefined}
                    title={i.title}
                    subtitle={locate ? "Show on map · Build a road to connect it." : (i.deltaHappiness ? i.deltaHappiness + "% · " : "") + i.fixHint}
                    onClick={locate ? onLocateUnconnected : undefined}
                    trailing={locate
                      ? <span className="ui-row-action-icon" aria-hidden="true"><Hammer size={14} /></span>
                      : trailing(i)}
                  />
                );
              })}
            {!problems.length && (
              <ListRow
                icon="✓"
                title="No pressing problems"
                subtitle={issues.find((i) => i.severity === "good")?.title ?? "Residents are content."}
              />
            )}
          </div>

          {state.mode === "survival" && (
            <>
              <label className="ui-row" style={{ marginTop: 6 }}>
                <span className="ui-row-body">
                  <b>Free auto-maintenance</b>
                  <small>Tap marked sites to maintain them yourself, or choose automatic service.</small>
                </span>
                <select aria-label="Automatic maintenance coverage"
                  value={state.autoMaintain ? (state.autoMaintainUtilitiesOnly ? "essential" : "all") : "manual"}
                  onChange={event => {
                    const coverage = event.target.value;
                    mutate(city => {
                      city.autoMaintain = coverage !== "manual";
                      city.autoMaintainUtilitiesOnly = coverage === "essential";
                    });
                  }}>
                  <option value="manual">Manual</option>
                  <option value="essential">Essential utilities</option>
                  <option value="all">All buildings</option>
                </select>
              </label>
              {nextUtility && <ListRow
                icon={<Wrench size={14} />}
                title={ELEMENT_BY_ID[nextUtility.defId].name + " maintenance"}
                subtitle={nextUtility.disrepair || nextUtility.maintTimerSec >= MAINTENANCE_INTERVAL_SEC
                  ? "Due now · Free to restore. Reduced output until serviced."
                  : "Due in " + Math.ceil(MAINTENANCE_INTERVAL_SEC - nextUtility.maintTimerSec) + " simulation seconds · Free."}
              />}
              {econ.recovery > 0 && <ListRow
                icon={<AlertTriangle size={14} />}
                title="City recovery window"
                subtitle={Math.max(0, Math.ceil(SURVIVAL_RECOVERY_SEC - econ.recovery)) + " simulation seconds to restore happiness to 45% or rebuild population."}
              />}
              {canClaimSurvivalGrant(state) && <button className="ui-btn" type="button" onClick={() => mutate(city => { claimSurvivalGrant(city); })}>
                Claim ${SURVIVAL_REBUILD_GRANT} emergency infrastructure grant
              </button>}
            </>
          )}

          <details className="ui-fold" open>
            <summary>
              <span>Service supply vs demand</span>
            </summary>
            <div className="ui-fold-body">
              <CityReport state={state} tab="meters" />
            </div>
          </details>

          <details className="ui-fold">
            <summary>
              <span>Fire, crime &amp; emergency crews</span>
              <small>{state.metrics.burningCount > 0 ? `${state.metrics.burningCount} burning` : `Crime ${state.metrics.crimeRate}%`}</small>
            </summary>
            <div className="ui-fold-body">
              <CityEconomyPanel state={state} mutate={mutate} selected={selected} onFocus={onFocus} initialPanel="safety" />
            </div>
          </details>
        </div>
      )}

      {tab === "people" && (
        <div {...panel} tabIndex={undefined}>
          <div className="ui-city-section" ref={reportBody} role="tabpanel" tabIndex={0}
            id={"people-report-panel-" + currentReport} aria-labelledby={"people-report-tab-" + currentReport}>
            <div className="ui-panel-card ui-people-card">
              <h3>{economyTabTitles[currentReport]}</h3>
              <CityEconomyPanel state={state} mutate={mutate} selected={selected} onFocus={onFocus}
                activePanel={currentReport} onPanelChange={selectReport}
                onFix={onFix} onShowLayer={onShowLayer} />
            </div>
          </div>
        </div>
      )}

      {tab === "money" && (
        <div className="ui-city-section" {...panel}>
          {/* Primary Money Hero: clearly separates Spendable Cash, City Wealth (Unlocks), and Net Cash Flow */}
          <div className="ui-kpi-strip" role="group" aria-label="City finances summary">
            <div className="ui-kpi-card">
              <span className="ui-kpi-label">Spendable Cash</span>
              <strong className={"ui-kpi-val" + (charges && state.money < 0 ? " is-bad" : "")}>
                {charges ? fmtMoney(state.money) : "Free"}
              </strong>
              <small className="ui-kpi-sub">{charges ? "Treasury balance" : "Sandbox (no build cost)"}</small>
            </div>
            <div className="ui-kpi-card">
              <span className="ui-kpi-label">City Wealth</span>
              <strong className="ui-kpi-val">{fmtMoney(totalWealth)}</strong>
              <small className={"ui-kpi-sub" + (wealthDeltaToday < 0 ? " is-bad" : wealthDeltaToday > 0 ? " is-good" : "")}>
                {wealthDeltaToday >= 0 ? "+" : ""}
                {fmtMoney(wealthDeltaToday)} today · Unlocks
              </small>
            </div>
            <div className="ui-kpi-card">
              <span className="ui-kpi-label">Net Cash Flow</span>
              <strong className={"ui-kpi-val" + (netPerMin < -0.05 ? " is-bad" : netPerMin > 0.05 ? " is-good" : "")}>
                {fmtSignedRate(netPerMin)}
              </strong>
              <small className="ui-kpi-sub">
                Tax {fmtSignedRate(taxPerMin)} · Upkeep −{fmtMoney(upkeepPerMin)}/m
              </small>
            </div>
          </div>

          {/* Live Simulation Trend Sparklines */}
          <div className="ui-spark-grid">
            {state.mode === "survival" && <p className="ui-muted">Treasury funds construction and public works. Businesses open for free and earn taxes through trade, sales and payroll.</p>}
            <MiniSparkline values={moneySeries} color="#1e6243" label="Treasury trend" />
            <MiniSparkline values={wealthSeries} color="#b4781f" label="City wealth trend" />
          </div>

          {/* Tax control (non-God modes) */}
          {state.mode !== "god" && (
            <div className="ui-panel-card ui-tax-card">
              <div className="ui-card-head">
                <label htmlFor="city-tax">
                  <strong>Tax rate · {tax}%</strong>
                </label>
                <span className="ui-card-sub">
                  {tax > 15 ? `−${(tax - 15) * 2}% happiness` : tax < 15 ? `+${Math.round((15 - tax) * 1.2)}% happiness` : "Neutral mood"}
                </span>
              </div>
              <input
                id="city-tax"
                type="range"
                min={5}
                max={25}
                step={1}
                value={tax}
                aria-label="Tax rate"
                onChange={(e) => {
                  const v = Number(e.target.value);
                  mutate((s) => {
                    s.taxRate = v;
                  });
                }}
              />
            </div>
          )}

          {/* Expandable Financial Breakdowns */}
          <details className="ui-fold" open>
            <summary>
              <span>Income, upkeep &amp; accounts</span>
              <small>{fmtSignedRate(netPerMin)}</small>
            </summary>
            <div className="ui-fold-body">
              <div className="ui-fin-rows">
                <div><span>Tax revenue</span><strong className="is-good">+{fmtMoney(taxPerMin)}/min</strong></div>
                <div><span>Building &amp; service upkeep</span><strong className="is-bad">−{fmtMoney(upkeepPerMin)}/min</strong></div>
                <div><span>Worker wages</span><strong>{fmtMoney(econ.report.wages * 60)}/min</strong></div>
                <div><span>Spendable treasury</span><strong>{fmtMoney(state.money)}</strong></div>
                <div><span>Household savings</span><strong>{fmtMoney(econ.households)}</strong></div>
                <div><span>Business cash</span><strong>{fmtMoney(econ.businesses)}</strong></div>
                <div><span>Peak city wealth (unlocks)</span><strong>{fmtMoney(peakWealth)}</strong></div>
              </div>
            </div>
          </details>

          <details className="ui-fold">
            <summary>
              <span>Recent transfers &amp; ledger</span>
              <small>{econ.ledger.length} entries</small>
            </summary>
            <div className="ui-fold-body">
              {econ.ledger.length ? (
                <ul className="ui-ledger-list">
                  {econ.ledger
                    .slice(-12)
                    .reverse()
                    .map((entry, i) => (
                      <li key={i}>
                        <span>
                          <b>{entry.label}</b>
                          <small>{entry.from} → {entry.to}</small>
                        </span>
                        <strong>{fmtMoney(entry.amount)}</strong>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="ui-muted">Taxes, wages, upkeep, and trade appear here as the city runs.</p>
              )}
            </div>
          </details>

          <details className="ui-fold">
            <summary>
              <span>Wealth project unlocks</span>
              <small>{upcomingTier ? `${fmtMoney(Math.max(0, upcomingTier - peakWealth))} to next` : "All unlocked"}</small>
            </summary>
            <div className="ui-fold-body">
              <div className="ui-wealth-tiers">
                {wealthTiers().map((tier) => {
                  const unlocked = state.mode === "god" || peakWealth >= tier;
                  return (
                    <div key={tier} className={"ui-wealth-tier" + (unlocked ? " is-unlocked" : "")}>
                      <div className="ui-wealth-tier-head">
                        <strong>{fmtMoney(tier)}</strong>
                        <span>{state.mode === "god" ? "Sandbox" : unlocked ? "Unlocked" : "Upcoming"}</span>
                      </div>
                      <p>
                        {WEALTH_PROJECTS.filter((p) => p.wealthThreshold === tier)
                          .map((p) => p.name)
                          .join(" · ")}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </details>

          {state.mode === "god" && (
            <details className="ui-fold">
              <summary>
                <span>God economic controls</span>
                <small>Live overrides</small>
              </summary>
              <div className="ui-fold-body">
                <CityEconomyPanel state={state} mutate={mutate} selected={selected} onFocus={onFocus} initialPanel="controls" />
              </div>
            </details>
          )}
        </div>
      )}

      {tab === "goals" && (
        <div className="ui-city-section" {...panel}>
          {state.mode === "god" ? (
            <div className="ui-panel-card">
              <div className="ui-card-head">
                <strong>Sandbox · All {STAGES.length} Stages Open</strong>
                <span className="ui-card-sub">{state.population.toLocaleString()} pop</span>
              </div>
              <p className="ui-card-meta">Every element, level, and landmark is unlocked in God mode.</p>
            </div>
          ) : next ? (
            <div className="ui-panel-card">
              <div className="ui-card-head">
                <strong>Next: Stage {next.stage} · {eraStageTreatment(era,next.stage).name}</strong>
                <span className="ui-card-sub">
                  {state.population.toLocaleString()} / {stagePopulationThreshold(state,next.minPop).toLocaleString()}
                </span>
              </div>
              <div className="ui-meter">
                <i
                  style={{
                    width:
                      Math.max(
                        0,
                        Math.min(100, ((state.population - stagePopulationThreshold(state,stage.minPop)) / Math.max(1, stagePopulationThreshold(state,next.minPop) - stagePopulationThreshold(state,stage.minPop))) * 100),
                      ) + "%",
                  }}
                />
              </div>
              <p className="ui-card-meta">
                {Math.max(0, stagePopulationThreshold(state,next.minPop) - state.population).toLocaleString()} more residents needed
                {limit?.atCap ? ` · currently capped by ${limit.need}` : ""}.
              </p>
            </div>
          ) : (
            <div className="ui-panel-card">
              <div className="ui-card-head">
                <strong>Stage {stage.stage} · {eraStageTreatment(era,stage.stage).name}</strong>
                <span className="ui-card-sub">Max stage reached</span>
              </div>
              <p className="ui-card-meta">Your island has reached the highest civilization stage.</p>
            </div>
          )}

          <details className="ui-fold" open>
            <summary><span>Stages &amp; unlocks</span></summary>
            <div className="ui-fold-body">
              <CityReport state={state} tab="stages" />
            </div>
          </details>

          <details className="ui-fold">
            <summary><span>Trends &amp; trophies</span></summary>
            <div className="ui-fold-body">
              <CityReport state={state} tab="trends" />
            </div>
          </details>

          <details className="ui-fold">
            <summary><span>Upgrade &amp; mode rules</span></summary>
            <div className="ui-fold-body">
              <CityReport state={state} tab="rules" />
            </div>
          </details>
        </div>
      )}

      {tab === "layers" && <div className="ui-city-section" {...panel}>{layers}</div>}

      {tab === "transit" && (
        <div {...panel}>
          {transitProps && <TransitContent
            state={state}
            mutate={mutate}
            selected={selected}
            onFocus={onFocus}
            {...transitProps}
          />}
        </div>
      )}
    </BottomSheet>
  );
}
