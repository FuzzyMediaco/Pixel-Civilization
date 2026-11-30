import { eraElementName } from "../game/eraStyles";
import { usePeriodNames } from "./PeriodPicker";
import React, { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  Box, Building2, Church, Construction, Droplets, Eraser, FilterX, Gem, Gift, GitFork, Grid2X2, House, Landmark,
  Lock, Route, Search, Shield, Ship, SlidersHorizontal, Sparkles, Sprout, Store, Trees, Waypoints, Wheat, X, Zap,
  type LucideIcon,
} from "lucide-react";
import { WORKS_TOOLS, worksToolFor, type LandKind } from "../game/sculptTools";
import { AQUEDUCT_TILE_COST, toolStageAccess } from "../game/terrain";

import {
  CATEGORY_META,
  type CivElementDef,
  type ElementCategory,
  ELEMENTS,
} from "../game/catalog";
import { buildingCharges, constructionCost, unlockWealth } from "../game/cityEconomy";
import { type IssueFix, suppliesNeed } from "../game/cityIssues";
import { isCustomElementId } from "../game/customElements";
import { buildingLockReason, type GameState } from "../game/simulation";
import { ElementFavicon } from "./ElementFavicon";
import { BottomSheet, Button } from "./ui";

const WORKS_ICONS: Record<string, LucideIcon> = { Waypoints, Landmark, SlidersHorizontal, GitFork, Lock, Shield, Eraser };

export type BuildCategory = "suggested" | "all" | "custom" | "works" | ElementCategory;

export interface BuildSheetBrush {
  kind: string;
  defId?: string;
}

const BUILD_CATEGORY_TILES: readonly { id: Exclude<BuildCategory, "custom">; caption: string; Icon: LucideIcon }[] = [
  { id: "suggested", caption: "Picks", Icon: Sparkles },
  { id: "housing", caption: "Housing", Icon: House },
  { id: "roads_transit", caption: "Roads", Icon: Route },
  { id: "agriculture", caption: "Farms", Icon: Wheat },
  { id: "power_waste", caption: "Power", Icon: Zap },
  { id: "all", caption: "All items", Icon: Grid2X2 },
  { id: "starter", caption: "Starter", Icon: Sprout },
  { id: "commerce", caption: "Trade", Icon: Store },
  { id: "water_util", caption: "Water", Icon: Droplets },
  { id: "civic_parks", caption: "Civic", Icon: Building2 },
  { id: "police_military", caption: "Safety", Icon: Shield },
  { id: "works", caption: "Works", Icon: Construction },
  { id: "maritime", caption: "Maritime", Icon: Ship },
  { id: "nature_terrain", caption: "Nature", Icon: Trees },
  { id: "faith", caption: "Faith", Icon: Church },
  { id: "landmarks", caption: "Sights", Icon: Landmark },
  { id: "wealth_projects", caption: "Projects", Icon: Gem },
  { id: "christmas", caption: "Holiday", Icon: Gift },
];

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
  fix?: IssueFix;
  onClearFix: () => void;
  onPick: (defId: string) => void;
  /** Arm a construction tool from the Works category (bridges, aqueducts, lanes, locks, dams, remove). */
  onPickWorks?: (kind: LandKind) => void;
  onClose: () => void;
}) {
  const { era, name: periodName } = usePeriodNames();
  const inputRef = useRef<HTMLInputElement>(null);
  const searchToggle = useRef<HTMLButtonElement>(null);
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const searchOpen = searchQuery !== null;
  const query = searchQuery ?? "";
  const god = state.mode === "god";
  const charges = buildingCharges(state);
  const wealth = unlockWealth(state);
  const searching = query.trim().length > 0;
  const activeCat: BuildCategory = fix?.category ?? cat;

  const aqueductStage = toolStageAccess(state, worksToolFor("aqueduct"));
  const aqueductCost = charges ? AQUEDUCT_TILE_COST : 0;
  const isUnlocked = (d: CivElementDef) => d.id === "aqueduct" ? aqueductStage === 0 : god || !buildingLockReason(d, state);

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
  }, [state, god, wealth, query, activeCat, fix, era, aqueductStage]);

  const lockedCount = useMemo(() => {
    if (god || activeCat === "suggested" || activeCat === "custom" || searching) return 0;
    return ELEMENTS.filter(
      (d) =>
        (activeCat === "all" || (activeCat === "starter" ? d.isStarter : d.category === activeCat)) &&
        !isUnlocked(d),
    ).length;
  }, [god, activeCat, searching, state, wealth, aqueductStage]);

  const activeTitle = fix ? fix.label : searching ? `Search · ${items.length}` : CAT_LABELS[activeCat] ?? "Build";
  const budgetLabel = charges ? `$${COMPACT_MONEY(state.money)}` : undefined;

  const hasCustom = useMemo(() => ELEMENTS.some((d) => isCustomElementId(d.id)), [ELEMENTS.length]);

  const closeSearch = () => {
    setSearchQuery(null);
    searchToggle.current?.focus({ preventScroll: true });
  };
  const toggleSearch = () => {
    if (searchOpen) {
      closeSearch();
      return;
    }
    // Focus while the original tap is still active so mobile Safari can open its keyboard.
    flushSync(() => setSearchQuery(""));
    inputRef.current?.focus({ preventScroll: true });
  };
  const pickCategory = (id: BuildCategory) => {
    onClearFix();
    setSearchQuery(null);
    onCat(id);
  };

  return (
    <BottomSheet
      id="sheet-build"
      title="Build"
      subtitle={activeTitle}
      headerTrail={budgetLabel && <span className="ui-tag">{budgetLabel}</span>}
      headerLead={
        <div className="ui-build-header-actions">
          <button
            ref={searchToggle}
            type="button"
            className={"ui-btn ui-iconbtn is-small" + (searchOpen ? " is-primary" : "")}
            aria-label="Search elements"
            aria-expanded={searchOpen}
            aria-controls={searchOpen ? "build-search" : undefined}
            title={searchOpen ? "Close search" : "Search elements"}
            onClick={toggleSearch}
          >
            <Search size={18} aria-hidden="true" />
          </button>
          {hasCustom && (
            <Button
              small
              className="ui-build-custom"
              label="Custom"
              icon={<Box size={16} aria-hidden="true" />}
              aria-pressed={!searching && activeCat === "custom"}
              variant={!searching && activeCat === "custom" ? "primary" : undefined}
              onClick={() => pickCategory("custom")}
            />
          )}
        </div>
      }
      onBack={searchOpen ? closeSearch : undefined}
      scrollKey={searching ? "search:" + query : activeCat}
      height="viewport"
      onClose={onClose}
      closeLabel="Close Build"
      dock={
        <div className="ui-sheet-dock is-tight">
          {(searchOpen || fix) && (
            <div className="ui-build-toolbar">
              {searchOpen && (
                <div className="ui-search" id="build-search">
                  <Search size={16} aria-hidden="true" />
                  <input
                    ref={inputRef}
                    type="search"
                    value={query}
                    onChange={(e) => {
                      onClearFix();
                      setSearchQuery(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== "Escape") return;
                      e.preventDefault();
                      closeSearch();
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
                        setSearchQuery("");
                        inputRef.current?.focus({ preventScroll: true });
                      }}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
              {fix && (
                <Button
                  small
                  className="ui-build-clear-filter"
                  label="Clear filter"
                  icon={<FilterX size={16} aria-hidden="true" />}
                  onClick={onClearFix}
                />
              )}
            </div>
          )}
          <div className="ui-build-category-grid" role="group" aria-label="Build categories">
            {BUILD_CATEGORY_TILES.filter(({ id }) => id !== "works" || onPickWorks).map(({ id, caption, Icon }) => {
              const selected = !searching && activeCat === id;
              return (
                <Button
                  key={id}
                  small
                  className="ui-build-category"
                  label={caption}
                  icon={<Icon size={17} strokeWidth={1.9} aria-hidden="true" />}
                  variant={selected ? "primary" : undefined}
                  aria-pressed={selected}
                  aria-label={CAT_LABELS[id]}
                  title={CAT_LABELS[id]}
                  onClick={() => pickCategory(id)}
                />
              );
            })}
          </div>
        </div>
      }
    >
      {activeCat === "works" && !searching && onPickWorks ? (
        <div className="ui-cards is-compact" role="group" aria-label="Works">
          {WORKS_TOOLS.map((t) => {
            const Icon = WORKS_ICONS[t.icon] ?? Construction;
            const stage = toolStageAccess(state, worksToolFor(t.kind));
            const locked = stage > 0;
            const caption = locked ? "Stage " + stage : t.kind === "aqueduct" && aqueductCost > 0
              ? "$" + aqueductCost.toLocaleString() + " / tile" : t.desc;
            return (
              <button key={t.kind} type="button" className="ui-card is-compact" disabled={locked}
                aria-label={t.label + ", " + (locked ? "unlocks at " + caption : caption)} onClick={() => onPickWorks(t.kind)}>
                <span className="ui-works-ico" aria-hidden="true"><Icon size={20} /></span>
                <b>{t.label}</b>
                <small>{caption}</small>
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
              const aqueduct = d.id === "aqueduct";
              const cost = aqueduct ? aqueductCost : constructionCost(state, d);
              const poor = cost > 0 && state.money < cost;
              const selected = brush.kind === "place" && brush.defId === d.id;
              const label = periodName(d.id);
              const price = cost > 0 ? "$" + cost.toLocaleString() + (aqueduct ? " / tile" : "") : "Free";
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
