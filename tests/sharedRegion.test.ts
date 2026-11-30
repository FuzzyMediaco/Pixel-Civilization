import assert from "node:assert/strict";
import { test } from "node:test";
import { regionalFerryTerminals, regionTimetable } from "../src/game/sharedRegion";
import { createInitialGameState, type PlacedElement } from "../src/game/simulation";

function dock(id: string, gx: number, gz: number): PlacedElement {
  return {
    id, defId: "docks", gx, gz, spanX: 2, spanZ: 3, level: 1, variant: 0, rotation: 0,
    connected: false, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0,
    maintTimerSec: 0, disrepair: false, onFire: false, animProgress: 0, animKind: "place",
  };
}

test("regional service uses only healthy landings reachable from open sea", () => {
  const state = createInitialGameState("real");
  state.elements = [
    dock("coast", -44, -46),
    dock("inland", 0, 0),
    { ...dock("closed", -87, -87), disrepair: true },
  ];
  assert.deepEqual(regionalFerryTerminals(state).map(terminal => terminal.id), ["coast"]);
  assert.deepEqual(regionalFerryTerminals(state, ["closed", "inland"]), []);
});

test("opposite ports share matched departures and arrivals with five-minute crossings", () => {
  const now = Date.UTC(2026, 1, 1);
  const source = regionTimetable(now, true, now);
  const destination = regionTimetable(now, false, now);
  assert.equal(source.nextDeparture, now);
  assert.equal(source.nextArrival, now + 10 * 60_000);
  assert.equal(destination.nextArrival, source.nextDeparture + 5 * 60_000);
  assert.equal(source.nextArrival, destination.nextDeparture + 5 * 60_000);
  assert.equal(regionTimetable(now, true, now + 1).nextDeparture, source.nextArrival);
});
