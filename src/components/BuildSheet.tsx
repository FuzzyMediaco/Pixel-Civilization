import { eraElementName } from "../game/eraStyles";
import { usePeriodNames } from "./PeriodPicker";
import React, { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  Box, Building2, Church, Droplets, FilterX, Gem, Gift, Grid2X2, House, Landmark, PlugZap,
  Paintbrush, Route, Search, Shield, Ship, Sparkles, Sprout, Store, Trees, Wheat, X, Zap,
  type LucideIcon,
} from "lucide-react";
import { worksToolFor } from "../game/sculptTools";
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
import { CAMPING_IDS, plantSpacing } from "../game/outdoorCatalog";
import { BottomSheet, Button, IconButton } from "./ui";

export type BuildCategory = "suggested" | "all" | "custom" | "utilities" | "projects" | ElementCategory;

export interface BuildSheetBrush {
  kind: string;
  defId?: string;
}

type BuildGridCategory = Exclude<BuildCategory, "custom">;
const BUILD_CATEGORY_TILES: Record<BuildGridCategory, { caption: string; Icon: LucideIcon }> = {
  suggested: { caption: "Picks", Icon: Sparkles },
  housing: { caption: "Housing", Icon: House },
  roads_transit: { caption: "Roads", Icon: Route },
  agriculture: { caption: "Farms", Icon: Wheat },
  power_waste: { caption: "Power", Icon: Zap },
  all: { caption: "All items", Icon: Grid2X2 },
  starter: { caption: "Starter", Icon: Sprout },
  commerce: { caption: "Trade", Icon: Store },
  water_util: { caption: "Water", Icon: Droplets },
  utilities: { caption: "Utilities", Icon: PlugZap },
  civic_parks: { caption: "Civic", Icon: Building2 },
  police_military: { caption: "Safety", Icon: Shield },
  maritime: { caption: "Maritime", Icon: Ship },
  nature_terrain: { caption: "Nature", Icon: Trees },
  faith: { caption: "Faith", Icon: Church },
  landmarks: { caption: "Sights", Icon: Landmark },
  wealth_projects: { caption: "Projects", Icon: Gem },
  projects: { caption: "Projects", Icon: Gem },
  christmas: { caption: "Holiday", Icon: Gift },
};

const STANDARD_CATEGORIES: readonly BuildGridCategory[] = [
  "suggested", "housing", "roads_transit", "agriculture", "power_waste", "all",
  "starter", "commerce", "water_util", "civic_parks", "police_military", "maritime",
  "nature_terrain", "faith", "landmarks", "wealth_projects", "christmas",
];
const GOD_CATEGORIES: readonly BuildGridCategory[] = [
  "housing", "roads_transit", "agriculture", "utilities", "commerce", "civic_parks",
  "police_military", "maritime", "nature_terrain", "faith", "projects", "christmas",
];
const GOD_CATEGORY_MAP: Partial<Record<BuildCategory, BuildCategory>> = {
  suggested: "all",
  starter: "all",
  power_waste: "utilities",
  water_util: "utilities",
  landmarks: "projects",
  wealth_projects: "projects",
};

export function buildCategoryForMode(category: BuildCategory, mode: GameState["mode"]): BuildCategory {
  if (mode === "god") return GOD_CATEGORY_MAP[category] ?? category;
  if (category === "utilities") return "water_util";
  if (category === "projects") return "wealth_projects";
  return category;
}

function inBuildCategory(def: CivElementDef, category: BuildCategory): boolean {
  if (category === "all") return true;
  if (category === "starter") return !!def.isStarter;
  if (category === "custom") return isCustomElementId(def.id);
  if (category === "utilities") return def.category === "power_waste" || def.category === "water_util";
  if (category === "projects") return def.category === "landmarks" || def.category === "wealth_projects";
  return def.category === category;
}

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
  utilities: "Utilities",
  projects: "Projects",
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
  onBrush,
  onClose,
}: {
  state: GameState;
  brush: BuildSheetBrush;
  cat: BuildCategory;
  onCat: (c: BuildCategory) => void;
  fix?: IssueFix;
  onClearFix: () => void;
  onPick: (defId: string) => void;
  onBrush?: () => void;
  onClose: () => void;
}) {
  const { era, name: periodName } = usePeriodNames();
  const inputRef = useRef<HTMLInputElement>(null);
  const searchToggle = useRef<HTMLButtonElement>(null);
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const [natureShelf, setNatureShelf] = useState<"All" | "Plants" | "Camping">("All");
  const searchOpen = searchQuery !== null;
  const query = searchQuery ?? "";
  const god = state.mode === "god";
  const charges = buildingCharges(state);
  const wealth = unlockWealth(state);
  const searching = query.trim().length > 0;
  const activeCat = buildCategoryForMode(fix?.category ?? cat, state.mode);
  const filterCat = fix?.category ?? activeCat;
  const nature = filterCat === "nature_terrain" && !searching && !fix;

  const aqueductStage = toolStageAccess(state, worksToolFor("aqueduct"));
  const aqueductCost = charges ? AQUEDUCT_TILE_COST : 0;
  const isUnlocked = (d: CivElementDef) => d.id === "aqueduct" ? aqueductStage === 0 : god || !buildingLockReason(d, state);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ELEMENTS.filter((d) => isUnlocked(d));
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
    if (filterCat === "suggested") {
      const byId = new Map(list.map((d) => [d.id, d]));
      const top = SUGGESTED_IDS.map((id) => byId.get(id)).filter((d): d is CivElementDef => !!d);
      return top.length ? top : list.slice(0, 12);
    }
    return list.filter(d => inBuildCategory(d, filterCat) && (!nature || natureShelf === "All" ||
      (natureShelf === "Plants" ? plantSpacing(d.id) !== undefined : CAMPING_IDS.has(d.id))));
  }, [state, god, wealth, query, filterCat, fix, era, aqueductStage, nature, natureShelf]);

  const lockedCount = useMemo(() => {
    if (god || filterCat === "suggested" || filterCat === "custom" || searching) return 0;
    return ELEMENTS.filter(d => inBuildCategory(d, filterCat) && !isUnlocked(d)).length;
  }, [god, filterCat, searching, state, wealth, aqueductStage]);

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
          {god && <IconButton
            aria-label="All Elements"
            title="All items"
            icon={<Grid2X2 size={18} aria-hidden="true" />}
            aria-pressed={!searching && activeCat === "all"}
            variant={!searching && activeCat === "all" ? "primary" : undefined}
            onClick={() => pickCategory("all")}
          />}
          {hasCustom && (god ? (
            <IconButton
              aria-label="Custom"
              icon={<Box size={18} aria-hidden="true" />}
              aria-pressed={!searching && activeCat === "custom"}
              variant={!searching && activeCat === "custom" ? "primary" : undefined}
              onClick={() => pickCategory("custom")}
            />
          ) : (
            <Button
              small
              className="ui-build-custom"
              label="Custom"
              icon={<Box size={16} aria-hidden="true" />}
              aria-pressed={!searching && activeCat === "custom"}
              variant={!searching && activeCat === "custom" ? "primary" : undefined}
              onClick={() => pickCategory("custom")}
            />
          ))}
        </div>
      }
      onBack={searchOpen ? closeSearch : undefined}
      scrollKey={searching ? "search:" + query : nature ? activeCat + ":" + natureShelf : activeCat}
      height={god ? "content" : "viewport"}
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
          <div className={"ui-build-category-grid" + (god ? " is-god" : "")} role="group" aria-label="Build categories">
            {(god ? GOD_CATEGORIES : STANDARD_CATEGORIES).map(id => {
              const { caption, Icon } = BUILD_CATEGORY_TILES[id];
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
          {nature && <div className="ui-nature-filters" role="group" aria-label="Nature items">
            {(["All","Plants","Camping"] as const).map(shelf=><Button key={shelf} small label={shelf}
              variant={natureShelf===shelf?"primary":undefined} aria-pressed={natureShelf===shelf} onClick={()=>setNatureShelf(shelf)}/>)}
            {onBrush && <Button small label="Brush" aria-label="Paths and planting brush" icon={<Paintbrush size={16}/>} onClick={onBrush}/>}
          </div>}
        </div>
      }
    >
      {items.length === 0 ? (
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
