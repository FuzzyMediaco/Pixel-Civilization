import type { skyline } from "../islandExpansionData";
import type { Ctx } from "./kit";
import { sydneyOperaHouse } from "./sydneyOperaHouse";
import { burjKhalifa, hsbcHongKong, marinaBaySands, petronasTwinTowers, taipei101 } from "./skylineAsia";
import { lloydsBuilding, rookeryBuilding, stMaryAxe, theShard, tribuneTower, willisTower, wrigleyBuilding } from "./skylineChicagoLondon";
import { casaBatllo, centrePompidou, habitat67 } from "./skylineCultural";
import {
  chryslerBuilding, empireStateBuilding, flatironBuilding, hearstTower, historicWorldTradeCenter,
  oneWorldTradeCenter, rockefellerPlaza, seagramBuilding,
} from "./skylineNewYork";
const skylineArt = {
  empire_state_building: empireStateBuilding,
  chrysler_building: chryslerBuilding,
  original_wtc_twin_towers: historicWorldTradeCenter,
  one_world_trade_center: oneWorldTradeCenter,
  flatiron_building: flatironBuilding,
  rockefeller_plaza: rockefellerPlaza,
  hearst_tower: hearstTower,
  seagram_building: seagramBuilding,
  willis_tower: willisTower,
  tribune_tower: tribuneTower,
  wrigley_building: wrigleyBuilding,
  the_rookery: rookeryBuilding,
  st_mary_axe: stMaryAxe,
  the_shard: theShard,
  lloyds_building: lloydsBuilding,
  taipei_101: taipei101,
  petronas_twin_towers: petronasTwinTowers,
  hsbc_hong_kong: hsbcHongKong,
  marina_bay_sands: marinaBaySands,
  burj_khalifa: burjKhalifa,
  sydney_opera_house: sydneyOperaHouse,
  centre_pompidou: centrePompidou,
  casa_batllo: casaBatllo,
  habitat_67: habitat67,
} satisfies Record<(typeof skyline)[number]["id"], (c: Ctx) => void>;

export function realBuilding(c: Ctx) {
  skylineArt[c.id as keyof typeof skylineArt](c);
}
