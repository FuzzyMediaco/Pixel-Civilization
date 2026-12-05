import * as THREE from "three";
import { TILE_SIZE } from "./voxelCore";

const chunkSize = TILE_SIZE * 4;

interface Chunk {
  id: string;
  group: THREE.Group;
  bounds: THREE.Box3;
  parcels: Set<Parcel>;
  dirtyBounds: boolean;
}

interface Parcel {
  group: THREE.Group;
  sequence: number;
  mayInstance: boolean;
  dynamic: boolean;
  visible: boolean;
  matrix: THREE.Matrix4;
  bounds: THREE.Box3;
  mesh?: THREE.Mesh;
  material?: THREE.Material | THREE.Material[];
  chunk?: Chunk;
  batch?: Batch;
}

interface Batch {
  key: string;
  chunk: Chunk;
  parcels: Set<Parcel>;
  instances?: THREE.InstancedMesh;
}

/** Only ordinary static, opaque voxel meshes can share a draw. */
function batchMesh(group: THREE.Group, render: THREE.Object3D["onBeforeRender"], shadow: THREE.Object3D["onBeforeShadow"]): THREE.Mesh<THREE.BufferGeometry, THREE.Material> | undefined {
  let base: THREE.Mesh<THREE.BufferGeometry, THREE.Material> | undefined;
  if (!group.visible || group.renderOrder !== 0) return;
  for (const child of group.children) {
    if (!child.visible) continue;
    if (base || child.type !== "Mesh" || !(child instanceof THREE.Mesh) || child.children.length ||
      !child.userData.isVoxelMesh || Array.isArray(child.material) || !child.material.visible ||
      child.material.transparent || child.material.alphaTest || child.geometry.morphAttributes.position?.length ||
      child.customDepthMaterial || child.customDistanceMaterial || child.raycast !== THREE.Mesh.prototype.raycast ||
      child.onBeforeRender !== render ||
      child.onAfterRender !== THREE.Object3D.prototype.onAfterRender ||
      child.onBeforeShadow !== shadow ||
      child.onAfterShadow !== THREE.Object3D.prototype.onAfterShadow || child.matrixWorld.determinant() <= 0) return;
    base = child;
  }
  return base;
}

/** Bounds for the original pick meshes, including invisible crossing proxies. An exact
 * raycast with custom or changing bounds always runs through the original object. */
function ordinaryBounds(group: THREE.Group, bounds: THREE.Box3, scratch: THREE.Box3): boolean {
  bounds.makeEmpty();
  let bounded = true;
  group.traverse(node => {
    if (node instanceof THREE.Mesh && node.type === "Mesh" && node.raycast === THREE.Mesh.prototype.raycast) {
      const geo = node.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      if (geo.boundingBox) bounds.union(scratch.copy(geo.boundingBox).applyMatrix4(node.matrixWorld));
    } else if (node.raycast !== THREE.Object3D.prototype.raycast || node instanceof THREE.Light) {
      bounded = false;
    }
  });
  return bounded && !bounds.isEmpty();
}

/** Exact scene and picking representation for the island's fixed-origin parcel layer. */
export class ParcelLayer<Element, Entry extends { group: THREE.Group }> extends THREE.Group {
  readonly animated = new Map<string, { el: Element; entry: Entry }>();
  private readonly sources = new THREE.Group();
  private readonly parcels = new Map<THREE.Group, Parcel>();
  private readonly unbounded = new Set<Parcel>();
  private readonly chunks = new Map<string, Chunk>();
  private readonly batches = new Map<string, Batch>();
  private readonly dirtyBatches = new Set<Batch>();
  private readonly boundsScratch = new THREE.Box3();
  private readonly clipMatrix = new THREE.Matrix4();
  private readonly lastClipMatrix = new THREE.Matrix4();
  private readonly frustum = new THREE.Frustum();
  private visibilityDirty = true;
  private shadowPass?: boolean;
  private nextSequence = 0;
  private lastPickCandidates = 0;
  private lastVisibleChunks = 0;

  private readonly beforeDraw: THREE.Object3D["onBeforeRender"];
  private readonly beforeShadow: THREE.Object3D["onBeforeShadow"];

  constructor(trackGeometry?: (geometry: THREE.BufferGeometry) => void) {
    super();
    this.beforeDraw = trackGeometry ? (_renderer, _scene, _camera, geometry) => trackGeometry(geometry) : THREE.Object3D.prototype.onBeforeRender;
    this.beforeShadow = trackGeometry ? (_renderer, _object, _camera, _shadowCamera, geometry) => trackGeometry(geometry) : THREE.Object3D.prototype.onBeforeShadow;
    this.matrixAutoUpdate = false;
    this.sources.name = "Exact parcel pick sources";
    this.sources.matrixAutoUpdate = false;
    this.sources.visible = false;
    this.add(this.sources);
  }

  /** Connected surfaces retain their separate draw transforms at shared depth seams. */
  addParcel(group: THREE.Group, mayInstance: boolean): void {
    if (this.parcels.has(group)) return;
    const record: Parcel = {
      group, sequence: this.nextSequence++, mayInstance, dynamic: true, visible: group.visible,
      matrix: new THREE.Matrix4().copy(group.matrix), bounds: new THREE.Box3(),
    };
    this.parcels.set(group, record);
    this.unbounded.add(record);
    this.add(group);
    if (this.beforeDraw !== THREE.Object3D.prototype.onBeforeRender) group.traverse(node => {
      if (node instanceof THREE.Mesh && node.userData.isVoxelMesh) {
        node.onBeforeRender = this.beforeDraw;
        node.onBeforeShadow = this.beforeShadow;
      }
    });
    group.updateWorldMatrix(true, true);
  }

  /** Called when the parcel's material, placement, visibility, or animated status changes. */
  refreshParcel(group: THREE.Group, dynamic?: boolean): void {
    const parcel = this.parcels.get(group);
    if (!parcel) return;
    const explicitEdit = dynamic === undefined;
    dynamic ??= parcel.dynamic;
    const moved = !parcel.matrix.equals(group.matrix) || group.matrixWorldNeedsUpdate;
    if (!explicitEdit && dynamic === parcel.dynamic && group.visible === parcel.visible && !moved &&
      parcel.mesh?.material === parcel.material) return;

    parcel.dynamic = dynamic;
    parcel.visible = group.visible;
    group.updateWorldMatrix(true, true);
    parcel.matrix.copy(group.matrix);
    if (dynamic || !ordinaryBounds(group, parcel.bounds, this.boundsScratch)) {
      this.detachBatch(parcel);
      this.detachChunk(parcel);
      parcel.mesh = undefined;
      parcel.material = undefined;
      this.unbounded.add(parcel);
      if (group.parent !== this) this.add(group);
      return;
    }

    const id = `${Math.floor(group.position.x / chunkSize)},${Math.floor(group.position.z / chunkSize)}`;
    let chunk = this.chunks.get(id);
    if (!chunk) {
      const cell = new THREE.Group();
      cell.name = `Parcels ${id}`;
      cell.matrixAutoUpdate = false;
      chunk = { id, group: cell, bounds: new THREE.Box3(), parcels: new Set(), dirtyBounds: true };
      this.chunks.set(id, chunk);
      this.add(cell);
    }
    if (parcel.chunk !== chunk) {
      this.detachBatch(parcel);
      this.detachChunk(parcel);
      parcel.chunk = chunk;
      chunk.parcels.add(parcel);
    }
    chunk.dirtyBounds = true;
    this.visibilityDirty = true;
    this.unbounded.delete(parcel);

    const base = parcel.mayInstance ? batchMesh(group, this.beforeDraw, this.beforeShadow) : undefined;
    const key = base ? `${id}/${base.geometry.id}/${base.material.id}/${base.castShadow}/${base.receiveShadow}/${base.layers.mask}/${base.renderOrder}/${base.frustumCulled}` : undefined;
    if (parcel.batch?.key !== key) this.detachBatch(parcel);
    // Also track a dimmed mesh, so it rejoins its batch when the filter is cleared.
    parcel.mesh = base ?? group.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh && child.userData.isVoxelMesh);
    parcel.material = parcel.mesh?.material;
    if (base && key) {
      let batch = this.batches.get(key);
      if (!batch) {
        batch = { key, chunk, parcels: new Set() };
        this.batches.set(key, batch);
      }
      parcel.batch = batch;
      batch.parcels.add(parcel);
      this.dirtyBatches.add(batch);
    }
    if (!parcel.batch?.instances && group.parent !== chunk.group) chunk.group.add(group);
  }

  removeParcel(group: THREE.Group): void {
    const parcel = this.parcels.get(group);
    if (!parcel) return;
    this.detachBatch(parcel);
    this.detachChunk(parcel);
    this.unbounded.delete(parcel);
    this.parcels.delete(group);
    group.removeFromParent();
  }

  private detachBatch(parcel: Parcel): void {
    const batch = parcel.batch;
    if (!batch) return;
    parcel.batch = undefined;
    batch.parcels.delete(parcel);
    if (batch.parcels.size) {
      this.dirtyBatches.add(batch);
    } else {
      this.destroyInstances(batch);
      this.batches.delete(batch.key);
      this.dirtyBatches.delete(batch);
    }
  }

  private detachChunk(parcel: Parcel): void {
    const chunk = parcel.chunk;
    if (!chunk) return;
    this.visibilityDirty = true;
    parcel.chunk = undefined;
    chunk.parcels.delete(parcel);
    if (chunk.parcels.size) {
      chunk.dirtyBounds = true;
    } else {
      chunk.group.removeFromParent();
      this.chunks.delete(chunk.id);
    }
  }

  private destroyInstances(batch: Batch): void {
    // Instance attributes are owned by this layer. Geometry and material belong to the source assets.
    batch.instances?.removeFromParent();
    batch.instances?.dispose();
    batch.instances = undefined;
  }

  private flushBatches(): void {
    for (const batch of this.dirtyBatches) {
      const size = batch.parcels.size;
      if (size < 2) {
        this.destroyInstances(batch);
        for (const parcel of batch.parcels) if (parcel.group.parent !== batch.chunk.group) batch.chunk.group.add(parcel.group);
        continue;
      }
      let mesh = batch.instances;
      if (!mesh || mesh.instanceMatrix.count < size) {
        this.destroyInstances(batch);
        const prototype = batch.parcels.values().next().value!.mesh!;
        const capacity = Math.max(4, THREE.MathUtils.ceilPowerOfTwo(size));
        mesh = new THREE.InstancedMesh(prototype.geometry, prototype.material, capacity);
        mesh.matrixAutoUpdate = false;
        mesh.castShadow = prototype.castShadow;
        mesh.receiveShadow = prototype.receiveShadow;
        mesh.layers.mask = prototype.layers.mask;
        mesh.renderOrder = prototype.renderOrder;
        mesh.frustumCulled = prototype.frustumCulled;
        mesh.onBeforeRender = this.beforeDraw;
        mesh.onBeforeShadow = this.beforeShadow;
        batch.instances = mesh;
        batch.chunk.group.add(mesh);
      }
      mesh.count = size;
      let i = 0;
      for (const parcel of batch.parcels) {
        mesh.setMatrixAt(i++, parcel.mesh!.matrixWorld);
        if (parcel.group.parent !== this.sources) this.sources.add(parcel.group);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
    }
    this.dirtyBatches.clear();
  }

  private boundsOf(chunk: Chunk): THREE.Box3 {
    if (chunk.dirtyBounds) {
      chunk.bounds.makeEmpty();
      for (const parcel of chunk.parcels) chunk.bounds.union(parcel.bounds);
      chunk.dirtyBounds = false;
    }
    return chunk.bounds;
  }

  /** The camera can prune whole chunks when no shadow pass needs offscreen casters.
   * Native mesh/frustum tests still use the camera or light appropriate to each pass. */
  prepareFrame(camera: THREE.Camera, shadowPass = true): void {
    this.flushBatches();
    const dirty = this.visibilityDirty || this.shadowPass !== shadowPass;
    if (!shadowPass) {
      camera.updateWorldMatrix(true, false);
      this.clipMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (!dirty && this.clipMatrix.equals(this.lastClipMatrix)) return;
      this.lastClipMatrix.copy(this.clipMatrix);
      this.frustum.setFromProjectionMatrix(this.clipMatrix, camera.coordinateSystem, camera.reversedDepth);
    } else if (!dirty) return;
    this.visibilityDirty = false;
    this.shadowPass = shadowPass;
    this.lastVisibleChunks = 0;
    for (const chunk of this.chunks.values()) {
      chunk.group.visible = shadowPass || this.frustum.intersectsBox(this.boundsOf(chunk));
      this.lastVisibleChunks += Number(chunk.group.visible);
    }
  }

  /** Preserve original triangle intersections, including registration-order ties. */
  intersectParcels(raycaster: THREE.Raycaster): THREE.Intersection[] {
    const candidates = [...this.unbounded];
    for (const chunk of this.chunks.values()) {
      if (!raycaster.ray.intersectsBox(this.boundsOf(chunk))) continue;
      for (const parcel of chunk.parcels) if (raycaster.ray.intersectsBox(parcel.bounds)) candidates.push(parcel);
    }
    candidates.sort((a, b) => a.sequence - b.sequence);
    this.lastPickCandidates = candidates.length;
    return raycaster.intersectObjects(candidates.map(parcel => parcel.group), true);
  }

  getDiagnostics() {
    let batches = 0, instances = 0;
    for (const batch of this.batches.values()) if (batch.instances) {
      batches++;
      instances += batch.instances.count;
    }
    return { parcels: this.parcels.size, dynamicOrCustom: this.unbounded.size, chunks: this.chunks.size,
      visibleChunks: this.lastVisibleChunks, batches, instances, lastPickCandidates: this.lastPickCandidates };
  }

  override updateMatrixWorld(force?: boolean): void {
    if (force || this.matrixWorldNeedsUpdate) {
      super.updateMatrixWorld(force);
      return;
    }
    for (const { entry } of this.animated.values()) entry.group.updateMatrixWorld();
  }

  dispose(): void {
    for (const batch of this.batches.values()) this.destroyInstances(batch);
    for (const { group } of this.parcels.values()) group.removeFromParent();
    this.batches.clear();
    this.dirtyBatches.clear();
    this.parcels.clear();
    this.chunks.clear();
    this.animated.clear();
    this.unbounded.clear();
    this.clear();
  }
}
