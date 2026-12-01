import assert from "node:assert/strict";
import test from "node:test";
import { desktopSyncAllowed } from "../src/game/desktopPreferences";

test("manual and off modes suppress all automatic saves to the cloud, including quit", () => {
  for (const intent of ["auto","quit"] as const) {
    assert.equal(desktopSyncAllowed("manual",intent,7_200_000,0), false);
    assert.equal(desktopSyncAllowed("off",intent,7_200_000,0), false);
  }
  assert.equal(desktopSyncAllowed("manual","manual",0,0), true);
  assert.equal(desktopSyncAllowed("off","manual",0,0), false);
});
test("hourly mode honors the interval and attempts a pending sync when quitting", () => {
  assert.equal(desktopSyncAllowed("hourly","auto",3_599_999,0), false);
  assert.equal(desktopSyncAllowed("hourly","auto",3_600_000,0), true);
  assert.equal(desktopSyncAllowed("hourly","quit",1,0), true);
});
