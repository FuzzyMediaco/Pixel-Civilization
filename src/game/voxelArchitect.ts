import * as THREE from "three";
import { ELEMENT_BY_ID, getMaxElementLevel, styleCount } from "./catalog";
import { COURTYARD_VILLA_ID } from "./courtyardVilla";
import { currentProductionArt, currentRomeArt } from "./eraArtLoader";
import { normalizeEra, ROME_PILOT_IDS } from "./eraStyles";
import type { DisplayPart } from "./defenseDisplay";
import type { ParcelAppearance } from "./parcelGeometry";
import { stepParts, type MovingPart } from "./partMotion";
import { buildCritterPreview } from "./critterModels";
import { buildDesignAsset, buildDesignTemplate, needsPathBed, placedRoadAsset, type BuiltVoxelAsset } from "./voxelAssetBuilder";
import { PixelVox, VOXEL_SIZE, buildVoxelGeometry, getGhostPreviewMaterial, getPixelVoxelMaterial } from "./voxelCore";
import { invalidateElementMeshes } from "./voxelMeshClient";
import { managesElementAsset, retainElementAsset } from "./voxelMeshCache";

export { buildDesignAsset, buildDesignVoxels, buildCorridorVoxels, trimLandscapeEdge } from "./voxelAssetBuilder";
export type { BuiltRotor, BuiltVoxelAsset } from "./voxelAssetBuilder";
export { peekElementAsset, requestElementAsset, voxelMeshStats, type MeshRequestOptions } from "./voxelMeshClient";
export { retainElementAsset } from "./voxelMeshCache";

const romanPilot = new Set(ROME_PILOT_IDS);

const assetCache = new Map<string, BuiltVoxelAsset>();

export function invalidateVoxelAssetCache(elementId: string): void {
  invalidateElementMeshes(elementId);
  const needle = `|${elementId}|`;
  for (const [k, asset] of assetCache.entries()) {
    if (k.includes(needle)) {
      asset.baseGeo.dispose();
      for (const r of asset.rotors ?? []) r.geo.dispose();
      assetCache.delete(k);
    }
  }
}

export function getOrBuildElementAsset(
  elementId: string,
  level: number,
  variant: number,
  spanX: number,
  spanZ: number,
  connMask = 0,
  appearance: ParcelAppearance = {},
): BuiltVoxelAsset {
  const def = ELEMENT_BY_ID[elementId];
  const clampedLv = Math.max(1, Math.min(getMaxElementLevel(elementId), level | 0));
  const styles = styleCount(elementId), clampedVar = ((variant | 0) % styles + styles) % styles;
  const era = normalizeEra(appearance.era);
  const themed = elementId !== COURTYARD_VILLA_ID &&
    (Boolean(currentProductionArt(era)) || (era === "rome-forum" && currentRomeArt() && romanPilot.has(elementId)));
  const styleKey = themed ? `${appearance.era}:${appearance.eraActivity ?? "idle"}` : "original";
  const surface = needsPathBed(elementId, appearance) ? "mountainPath" : appearance.roadGrade ? "graded" : "flat";
  const key = `${appearance.christmasDecorated ? "christmas" : ""}|${styleKey}|${surface}|${appearance.worldSculpted ? "sculpted" : "model"}|${appearance.corridor?JSON.stringify(appearance.corridor):""}|${elementId}|L${clampedLv}|V${clampedVar}|${spanX}x${spanZ}|C${def?.isNetwork ? connMask : 0}`;
  if (def && (appearance.wallGround || appearance.shoreHeight || appearance.outdoorGround || appearance.footbridge || appearance.edges?.length || appearance.soils?.length || (appearance.lighting && appearance.lighting !== "auto"))) {
    const asset = buildDesignAsset(def, clampedLv, clampedVar, spanX, spanZ, connMask, appearance);
    asset.siteSpecific = true;
    return asset;
  }
  const existing = assetCache.get(key);
  if (existing) return placedRoadAsset(existing, appearance, true);

  if (!def) {
    const fallback = new PixelVox(1);
    fallback.box(-5, 0, -5, 5, 8, 5, "brick");
    const asset = { baseGeo: buildVoxelGeometry(fallback), topY: 2.2 };
    assetCache.set(key, asset);
    return asset;
  }

  const template = buildDesignTemplate(def, clampedLv, clampedVar, spanX, spanZ, def.isNetwork ? connMask : 0, appearance);
  assetCache.set(key, template);
  return placedRoadAsset(template, appearance, true);
}

const groupAssetUses = new WeakMap<THREE.Group, () => void>();

export function buildPlacedGroupFromAsset(
  asset: BuiltVoxelAsset,
  ghost = false,
  validGhost = true,
): THREE.Group {
  const group = new THREE.Group();
  if (managesElementAsset(asset)) groupAssetUses.set(group, retainElementAsset(asset));
  group.userData.siteSpecific = Boolean(asset.siteSpecific);
  const mat = ghost ? getGhostPreviewMaterial(validGhost) : getPixelVoxelMaterial();
  const baseMesh = new THREE.Mesh(asset.baseGeo, mat);
  baseMesh.castShadow = !ghost;
  baseMesh.receiveShadow = !ghost;
  baseMesh.userData.isVoxelMesh = true;
  group.add(baseMesh);
  if (asset.roadBank) {
    const bank = new THREE.Mesh(asset.roadBank, mat);
    bank.name = "Road embankment";
    bank.receiveShadow = bank.castShadow = !ghost;
    bank.userData.isVoxelMesh = true;
    group.add(bank);
  }

  if (asset.rotors && asset.rotors.length > 0) {
    const list: MovingPart[] = [];
    const displayParts: DisplayPart[] = [];
    for (const r of asset.rotors) {
      const piv = new THREE.Group();
      piv.position.set(r.pivot[0] * VOXEL_SIZE, r.pivot[1] * VOXEL_SIZE, r.pivot[2] * VOXEL_SIZE);
      const rMesh = new THREE.Mesh(r.geo, mat);
      rMesh.castShadow = !ghost;
      rMesh.userData.isVoxelMesh = true;
      piv.add(rMesh);
      group.add(piv);
      if (r.display) {
        // A flying miniature must never steal a tap from the parcel behind it.
        if (r.display.motion.kind === "drone") rMesh.raycast = () => {};
        displayParts.push({ pivot:piv, home:piv.position.clone(), ...r.display });
      } else {
        list.push({ pivot: piv, axis: r.axis, speed: r.speed, wind: r.wind, path: r.path, unit: r.unit,
          home: [piv.position.x, piv.position.y, piv.position.z] });
      }
    }
    stepParts(list, 0, 0, { reduced: true });
    group.userData.rotorList = list;
    if (displayParts.length) group.userData.defenseDisplay = { parts: displayParts, roof: asset.topY };
  }
  group.userData.smokePoints = asset.smokePoints ?? [];
  // Livestock stand in rest poses here; the game's herd animator hides this and drives instanced animals.
  group.userData.critters = asset.critters ?? [];
  const herd = buildCritterPreview(asset.critters ?? [], mat);
  if (herd) {
    group.add(herd);
    group.userData.critterPreview = herd;
  }
  group.userData.blinkers = asset.blinkers ?? [];

  group.userData.bobOnWater = Boolean(asset.bobOnWater);
  group.userData.topY = asset.topY;
  return group;
}

/** Frame the visible model. Hidden launch stages and effects can be far outside the parcel. */
export function visibleModelBounds(model: THREE.Object3D): THREE.Box3 {
  const bounds = new THREE.Box3();
  const part = new THREE.Box3();
  model.updateWorldMatrix(true, true);
  model.traverseVisible((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const geometry = node.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (geometry.boundingBox && !geometry.boundingBox.isEmpty()) {
      bounds.union(part.copy(geometry.boundingBox).applyMatrix4(node.matrixWorld));
    }
  });
  return bounds;
}

/** Joined lots and previews belong to one placed group. Shared catalog meshes stay cached. */
export function releaseParcelGeometry(group: THREE.Group): void {
  const visit = (node: THREE.Object3D, owned: boolean) => {
    if (node instanceof THREE.Group) {
      const release = groupAssetUses.get(node);
      if (release) {
        release();
        owned = false;
      } else if (node.userData.siteSpecific) owned = true;
    } else if (owned && node instanceof THREE.Mesh && node.userData.isVoxelMesh) node.geometry.dispose();
    for (const child of node.children) visit(child, owned);
  };
  visit(group, false);
}
