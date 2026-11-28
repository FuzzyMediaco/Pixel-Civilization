// Registers the invention, wonder and waste packs (five levels, five styles each).
import { INVENTION_ELEMENTS } from "../../inventionsCatalog";
import type { Ctx } from "../kit";
import { defineDesigns } from "../registry";
import { TESLA_BUILDERS } from "./tesla";
import { WONDER_BUILDERS } from "./wonders";
import { WASTE_BUILDERS } from "./waste";

const builders: Record<string, (c: Ctx) => void> = { ...TESLA_BUILDERS, ...WONDER_BUILDERS, ...WASTE_BUILDERS };
defineDesigns(Object.fromEntries(INVENTION_ELEMENTS.filter((def) => builders[def.id]).map((def) => [def.id, {
  footprints: def.footprints, levels: def.levelNames, growth: def.growth, build: builders[def.id],
}])));
