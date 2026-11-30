import { eraElementName } from "../game/eraStyles";
import { usePeriodNames } from "./PeriodPicker";
import React, { useMemo, useRef, useState } from "react";
import {
  Box, Building2, Construction, Droplets, Ellipsis, Eraser, Gem, Gift, GitFork, Grid2X2, House, Landmark,
  Lock, Route, Search, Shield, Ship, SlidersHorizontal, Sparkles, Sprout, Store, Trees, Waypoints, Wheat, X, Zap,
} from "lucide-react";
import { WORKS_TOOLS, worksToolFor, type LandKind } from "../game/sculptTools";
import { requiredToolStage } from "../game/terrain";

const WORKS_ICONS: Record<string, typeof Waypoints> = { Waypoints, Landmark, SlidersHorizontal, GitFork, Lock, Shield, Eraser };
import {
  CATEGORY_META,
  type CivElementDef,
  type ElementCategory,
  ELEMENTS,
} from "../game/catalog";
import { buildingCharges, constructionCost, effective, unlockWealth } from "../game/cityEconomy";
import { type IssueFix, suppliesNeed } from "../game/cityIssues";
import { isCustomElementId } from "../game/customElements";
import { buildingLockReason, type GameState } from "../game/simulation";
import { ElementFavicon } from "./ElementFavicon";
import { BottomSheet, Button, IconButton } from "./ui";

export type BuildCategory = "suggested" | "all" | "custom" | "works" | ElementCategory;

export interface BuildSheetBrush {
  kind: string;
  defId?: string;
}

const CATEGORY_ICONS: Record<BuildCategory, typeof Sparkles> = {
  suggested: Sparkles, all: Grid2X2, custom: Box, works: Construction,
  starter: Sprout, christmas: Gift, housing: House, roads_transit: Route, commerce: Store,
  agriculture: Wheat, power_waste: Zap, water_util: Droplets, civic_parks: Building2,
  police_military: Shield, faith: Landmark, maritime: Ship, nature_terrain: Trees,
  landmarks: Landmark, wealth_projects: Gem,
};

const PINNED_CATEGORIES: readonly BuildCategory[] = ["suggested", "housing", "roads_transit", "agriculture", "power_waste"];

const SUGGESTED_IDS = [
  "roads",
  "house",
  "cottages",
  "rowhouse_duplex",
  "farms",
  "wells",
  "windmills",
  "grocery_store",
  "school",
  "fire_department",
  "police_precinct",
  "park",
  "shops",
  "water_towers",
];

const CAT_LABELS: Record<string, string> = {
  suggested: "Suggested",
  all: "All Elements",
  custom: "Custom",
  works: "Works",
  ...Object.fromEntries(CATEGORY_META.map((c) => [c.id, c.label])),
};

const COMPACT_MONEY = (v: number) =>
  new Intl.NumberFormat("en", {
    notation: Math.abs(v) >= 100000 ? "compact" : "standard",
    maximumFractionDigits: Math.abs(v) >= 100000 ? 1 : 0,
  }).format(Math.floor(v));

export function BuildSheet({
  state,
  brush,
  cat,
  onCat,
  query,
  onQuery,
  fix,
  onClearFix,
  onPick,
  onPickWorks,
  onClose,
}: {
  state: GameState;
  brush: BuildSheetBrush;
  cat: BuildCategory;
  onCat: (c: BuildCategory) => void;
  query: string;
  onQuery: (q: string) => void;
  fix?: IssueFix;
  onClearFix: () => void;
  onPick: (defId: string) => void;
  /** Arm a construction tool from the Works category (bridges, aqueducts, lanes, locks, dams, remove). */
  onPickWorks?: (kind: LandKind) => void;
  onClose: () => void;
}) {
  const { era, name: periodName } = usePeriodNames();
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const god = state.mode === "god";
  const charges = buildingCharges(state);
  const wealth = unlockWealth(state);
  const searching = query.trim().length > 0;
  const activeCat: BuildCategory = fix?.category ?? cat;

  const isUnlocked = (d: CivElementDef) => god || !buildingLockReason(d, state);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = ELEMENTS.filter((d) => isUnlocked(d));
    if (fix?.need) {
      const picked = list.filter((d) => suppliesNeed(d, fix.need!));
      if (picked.length) return picked;
    }
    if (q) {
      return list.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          eraElementName(d.id, era).toLowerCase().includes(q) ||
          d.id.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q) ||
          d.searchAliases?.some(alias => alias.toLowerCase().includes(q)) ||
          d.category.includes(q),
      );
    }
    if (activeCat === "custom") return list.filter((d) => isCustomElementId(d.id));
    if (activeCat === "suggested") {
      const byId = new Map(list.map((d) => [d.id, d]));
      const top = SUGGESTED_IDS.map((id) => byId.get(id)).filter((d): d is CivElementDef => !!d);
      return top.length ? top : list.slice(0, 12);
    }
    if (activeCat === "starter") list = list.filter((d) => d.isStarter);
    else if (activeCat !== "all") list = list.filter((d) => d.category === activeCat);
    return list;
  }, [state, god, wealth, query, activeCat, fix, era]);

  const lockedCount = useMemo(() => {
    if (god || activeCat === "suggested" || activeCat === "custom" || searching) return 0;
    return ELEMENTS.filter(
      (d) =>
        (activeCat === "all" || (activeCat === "starter" ? d.isStarter : d.category === activeCat)) &&
        !isUnlocked(d),
    ).length;
  }, [god, activeCat, searching, state, wealth]);

  const activeTitle = fix ? fix.label : searching ? `Search · ${items.length}` : CAT_LABELS[activeCat] ?? "Build";
  const budgetLabel = charges ? `$${COMPACT_MONEY(state.money)}` : undefined;

  const hasCustom = useMemo(() => ELEMENTS.some((d) => isCustomElementId(d.id)), [ELEMENTS.length]);

  const cats: { id: BuildCategory; label: string }[] = [
    { id: "suggested", label: "Suggested" },
    { id: "all", label: "All elements" },
    ...(hasCustom ? [{ id: "custom" as BuildCategory, label: "Custom" }] : []),
    ...(onPickWorks ? [{ id: "works" as BuildCategory, label: "Works" }] : []),
    ...CATEGORY_META.map((c) => ({ id: c.id as BuildCategory, label: c.label })),
  ];

  const closeCategories = () => {
    setCategoriesOpen(false);
    toggleRef.current?.focus({ preventScroll: true });
  };
  const pickCategory = (id: BuildCategory, fromList = false) => {
    onClearFix();
    onCat(id);
    if (fromList) closeCategories();
    else setCategoriesOpen(false);
  };

  return (
    <BottomSheet
      id="sheet-build"
      title="Build"
      subtitle={activeTitle}
      headerTrail={budgetLabel && <span className="ui-tag">{budgetLabel}</span>}
      onBack={categoriesOpen ? closeCategories : undefined}
      scrollKey={categoriesOpen ? "categories" : activeCat}
      height="half"
      onClose={onClose}
      closeLabel="Close Build"
      dock={
        <div className="ui-sheet-dock is-tight">
          <div className="ui-build-toolbar">
            <div className="ui-search is-compact">
              <Search size={13} aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  onClearFix();
                  setCategoriesOpen(false);
                  onQuery(e.target.value);
                }}
                placeholder="Search elements…"
                aria-label="Search buildable items"
              />
              {query && (
                <button
                  type="button"
                  className="ui-mini-icon-btn"
                  aria-label="Clear search"
                  onClick={() => {
                    onQuery("");
                    inputRef.current?.focus();
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
            {fix && (
              <button
                type="button"
                className="ui-sheet-icon-btn"
                title="Clear filter"
                aria-label="Clear fix filter"
                onClick={onClearFix}
              >
                <X size={14} />
              </button>
            )}
          </div>
          {!searching && (
            <div className="ui-build-category-rail" role="group" aria-label="Build categories">
              {PINNED_CATEGORIES.map((id) => {
                const Icon = CATEGORY_ICONS[id];
                return (
                  <IconButton
                    key={id}
                    className="ui-build-category"
                    variant={activeCat === id ? "primary" : undefined}
                    aria-pressed={activeCat === id}
                    aria-label={CAT_LABELS[id]}
                    title={CAT_LABELS[id]}
                    icon={<Icon size={18} />}
                    onClick={() => pickCategory(id)}
                  />
                );
              })}
              <button
                ref={toggleRef}
                type="button"
                className={"ui-btn ui-iconbtn ui-build-category" + (categoriesOpen || !PINNED_CATEGORIES.includes(activeCat) ? " is-primary" : "")}
                aria-expanded={categoriesOpen}
                aria-controls={categoriesOpen ? "build-category-list" : undefined}
                aria-label="All categories"
                title="All categories"
                onClick={() => setCategoriesOpen(!categoriesOpen)}
              >
                <Ellipsis size={18} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      }
    >
      {categoriesOpen ? (
        <div id="build-category-list" className="ui-build-category-list" role="group" aria-label="All categories">
          {cats.map(({ id, label }) => {
            const Icon = CATEGORY_ICONS[id];
            return (
              <Button
                key={id}
                className="ui-build-category-choice"
                variant={activeCat === id ? "primary" : undefined}
                aria-pressed={activeCat === id}
                icon={<Icon size={18} />}
                label={label}
                onClick={() => pickCategory(id, true)}
              />
            );
          })}
        </div>
      ) : activeCat === "works" && !searching && onPickWorks ? (
        <div className="ui-cards is-compact" role="list" aria-label="Works">
          {WORKS_TOOLS.map((t) => {
            const Icon = WORKS_ICONS[t.icon] ?? Construction;
            const stage = requiredToolStage(worksToolFor(t.kind));
            const locked = (!god || effective(state, "stageRules", 0) > 0) && state.highestStageReached < stage;
            return (
              <button key={t.kind} type="button" role="listitem" className="ui-card is-compact" disabled={locked}
                aria-label={t.label + ", " + (locked ? "unlocks at Stage " + stage : t.desc)} onClick={() => onPickWorks(t.kind)}>
                <span className="ui-works-ico" aria-hidden="true"><Icon size={20} /></span>
                <b>{t.label}</b>
                <small>{locked ? "Stage " + stage : t.desc}</small>
              </button>
            );
          })}
        </div>
      ) : items.length === 0 ? (
        <div className="ui-empty">
          Nothing unlocked matches {query ? `“${query}”` : "this category"} yet.
        </div>
      ) : (
        <>
          <div className={"ui-cards is-compact ui-build-cards" + (god ? " is-god" : "")} role="group" aria-label="Items">
            {items.map((d, i) => {
              const cost = constructionCost(state, d);
              const poor = cost > 0 && state.money < cost;
              const selected = brush.kind === "place" && brush.defId === d.id;
              const label = periodName(d.id);
              const price = cost > 0 ? "$" + cost.toLocaleString() : "Free";
              return (
                <button
                  key={d.id}
                  type="button"
                  className="ui-card is-compact"
                  title={label}
                  aria-pressed={selected}
                  disabled={poor}
                  aria-label={
                    label +
                    (god ? "" : ", " + price) +
                    (poor ? ", not enough funds" : "")
                  }
                  onClick={() => onPick(d.id)}
                >
                  <b>{label}</b>
                  <ElementFavicon def={d} eager={i < 12} />
                  {!god && <span className={"ui-cost" + (poor ? " is-bad" : "")}>{price}</span>}
                </button>
              );
            })}
          </div>
          {lockedCount > 0 && (
            <p className="ui-empty">
              {lockedCount} more unlock at higher stages or city wealth.
            </p>
          )}
        </>
      )}
    </BottomSheet>
  );
}
