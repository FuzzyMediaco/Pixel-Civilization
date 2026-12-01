import assert from "node:assert/strict";
import test from "node:test";
import { makeCtx } from "../src/game/designs/kit";
import { seatOutdoorProps } from "../src/game/outdoorGround";
import { packVoxKey, VOXEL_SIZE } from "../src/game/voxelCore";

test("separate Nature props follow their own contours and connected structures retain their footings", () => {
  const ctx = makeCtx("camp_water_pump", 1, 0, 1, 1, 0);
  ctx.v.box(-5,0,0,-4,4,1,"wood");
  ctx.v.box(2,0,0,3,4,1,"oak");
  ctx.v.box(3,0,0,4,2,1,"oak");
  ctx.v.box(4,0,0,5,4,1,"oak");
  ctx.v.box(2,4,0,5,5,1,"oak");
  const offset = seatOutdoorProps(ctx, VOXEL_SIZE, 0, (x) => {
    const ground = x < 0 ? .75 : x < .5 ? .25 : .1;
    return { ground, water: ground };
  });
  assert.equal(offset(-5,0), .75);
  assert.ok(ctx.v.v.has(packVoxKey(-5,6,0)));
  assert.equal(offset(2,0), offset(4,0));
  assert.ok(ctx.v.v.has(packVoxKey(4,1,0)));
  assert.ok(!ctx.v.v.has(packVoxKey(0,0,0)));
});

test("the lily pad rests on the water without building a column down to the lakebed", () => {
  const ctx = makeCtx("water_lilies", 1, 0, 1, 1, 0);
  ctx.v.put(0,0,0,"leaf");
  ctx.v.put(0,1,0,"pink");
  seatOutdoorProps(ctx, VOXEL_SIZE, 0, () => ({ground:-.375, water:.25}));
  assert.equal(ctx.v.size, 2);
  assert.ok(ctx.v.v.has(packVoxKey(0,1,0)));
  assert.ok(ctx.v.v.has(packVoxKey(0,2,0)));
});
