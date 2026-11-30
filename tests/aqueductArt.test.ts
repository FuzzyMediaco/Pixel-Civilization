import assert from "node:assert/strict";
import test from "node:test";
import { aqueductEraPalette, buildAqueductBay, type AqueductBay, type AqueductBoxes } from "../src/game/aqueductArt";
import { aqueductBayAt } from "../src/game/aqueductScene";
import { createInitialGameState } from "../src/game/simulation";
import { applyInfrastructureStroke } from "../src/game/terrain";

type Box = Parameters<AqueductBoxes["box"]>;
const sample: AqueductBay = { x: 0, z: 0, ground: 1, height: 7, level: 1, style: 0, wet: true,
  ports: 10, heights: [], palette: aqueductEraPalette("original", 0) };
function boxes(bay: AqueductBay) {
  const result: Box[] = [];
  buildAqueductBay({box: (...box) => result.push(box)}, bay);
  return result;
}
function contains(box: Box, x: number, y: number, z: number) {
  const [bx, by, bz, w, h, d] = box;
  return x >= bx && x < bx + w && y >= by && y < by + h && z >= bz && z < bz + d;
}

test("five route levels have distinct structural silhouettes at fixed waterline, including short supports", () => {
  for (const height of [2.4, 5.5, 9]) {
    const silhouettes = new Set<string>();
    for (let level = 1; level <= 5; level++) {
      const mesh = boxes({...sample, level, height});
      for (const [x, y, z, w, h, d] of mesh) {
        assert.ok([x,y,z,w,h,d].every(Number.isFinite));
        assert.ok(w > 0 && h > 0 && d > 0);
      }
      assert.ok(!mesh.some(b => contains(b, 0, sample.ground + 0.1, 0)), "The main arch stays open");
      const occupied = [];
      for (let x = -1.95; x < 2; x += 0.15) for (let y = 1.06; y < height + 1.5; y += 0.1) {
        occupied.push(mesh.some(([bx, by,, w, h]) => x >= bx && x < bx + w && y >= by && y < by + h) ? "#" : ".");
      }
      silhouettes.add(occupied.join(""));
    }
    assert.equal(silhouettes.size, 5, `all levels at height ${height}`);
  }
});

test("water connects through bends and graded mixed-level joints and stops at unconnected edges", () => {
  const colors = new Set<number>();
  for (const era of ["original", "rome-forum", "rome-aqueduct"] as const) {
    const palettes = [0,1,2,3].map(s => aqueductEraPalette(era, s));
    assert.equal(new Set(palettes.map(p => p.stone)).size, 4);
    colors.add(palettes[0].stone);
  }
  assert.equal(colors.size, 3);
  const corner = {...sample, level: 4, ports: 3, heights: [6.5, 7.5], neighborLevels: [1, 5]};
  const wet = boxes(corner).filter(b => b[6] === 0x54b6c8);
  const dry = boxes({...corner, wet: false});
  assert.ok(!dry.some(b => b[6] === 0x54b6c8));
  for (let at = 0; at < 2; at += 0.025) {
    assert.ok(wet.some(b => at >= b[0] && at <= b[0] + b[3] && 0 >= b[2] && 0 < b[2] + b[5]), `east ${at}`);
    assert.ok(wet.some(b => 0 >= b[0] && 0 < b[0] + b[3] && -at >= b[2] && -at <= b[2] + b[5]), `north ${at}`);
  }
  assert.ok(!wet.some(b => b[0] < -1.5 || b[2] + b[5] > 1.5));
  assert.ok(wet.some(b => b[0] > 1.45 && b[1] > corner.height));
  assert.ok(wet.some(b => b[2] < -1.5 && b[1] < corner.height));
});

test("the committed bay observes only reciprocal ports and restores the saved level and finish", () => {
  const state = createInitialGameState("god");
  state.elements = [];
  applyInfrastructureStroke(state, {kind:"aqueduct", height:3}, [{gx:0,gz:0},{gx:2,gz:0}]);
  const ducts = state.infrastructure!.conduits;
  Object.assign(ducts["1,0"], {upgradeLevel:4, ports:10, style:2});
  Object.assign(ducts["2,0"], {upgradeLevel:3, ports:8});
  Object.assign(ducts["0,0"], {ports:0});
  const bay = aqueductBayAt(state, 1, 0, "rome-forum", true)!;
  assert.equal(bay.ports, 2);
  assert.equal(bay.level, 4);
  assert.equal(bay.neighborLevels?.[1], 3);
  assert.equal(bay.style, 2);
  assert.deepEqual(bay.palette, aqueductEraPalette("rome-forum", 2));
  assert.equal(bay.x, 6);
});
