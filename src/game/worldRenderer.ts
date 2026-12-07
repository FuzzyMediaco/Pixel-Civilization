import { PreviewOccupancy } from "./previewOccupancy";
import { desktopPreferences, isWindowsDesktop } from "./desktopPreferences";
import { greatWallGateAt, greatWallGround, linearBuild, type WallGate } from "./greatWall";
import { outdoorContact, outdoorGroundKey, sampleOutdoorGround } from "./outdoorGround";
import { stepParts, type MovingPart } from "./partMotion";
import { IslandFirstFrame } from "./firstFrame";
import { islandExpansionIds } from "./islandExpansionCatalog";
import { RenderLayout, roadBeneathConduit, roadApronRenderKey, roadDrivewayAprons, roadGradeAppearance, roadGradeRenderKey, roadPreviewGround } from "./renderLayout";
import { bridgeDeckWidth } from "./bridgeWorks";
import { periodCar } from "./periodTransit";
import { eraElementSpec, type EraKey } from "./eraStyles";
import { presentationActivity, eraActiveSites } from "./eraActivity";
import { eraStageTreatment, drawStageMarker } from "./eraStage";
import { isBeachParcel } from "./beachTerrain";
import { beachSurfMask, editedCoastline } from "./coastline";
import { CoastlineWorkerClient } from "./coastlineWorkerClient";
import { namedTowerDimensions, namedTowerSummit } from "./namedTowerDimensions";
import { createWaterSurfaceMaterial, WATER_SURFACE_MIN_DEPTH } from "./waterSurface";
import { GRID_SIZE, GRID_HALF } from "./mapBounds";
import { patrolPosition } from "./policeDispatch";
import { getTravelNetwork, sameTravelSite, travelSignature, travelWorldSignature, type TravelNetwork } from "./travelNetwork";
import { advanceCarSegment, departureInterval, getRoadTripNetwork, roadTripPoints, roadVehicleContact, trafficFleetTarget, type RoadTrip, type RoadTripNetwork, type TripPoint } from "./roadTraffic";
import { FarmActivityVisuals } from "./farmActivity";
import { ChimneyPlumes, type ChimneyOutlet } from "./chimneyPlumes";
import { MobilityVisuals, voyagePlacement } from "./mobilityVisuals";
import { PatrolCraftManager } from "./patrolCraft";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  type CivElementDef,
  ELEMENT_BY_ID,
  getMaxElementLevel,
  styleCount,
} from "./catalog";
import {
  GRID_MAX,
  GRID_MIN,
  type GameState,
  type HeatmapKind,
  type PlacedElement,
  type SelectionFilter,
  planConstruction,
  maintenanceStatus,
  planRelocation,
  planGroupRelocation,
  computeHeatmapCells,
  getConnectedRoadCoordSet,
  getTrafficLoadMap,
  getNetworkConnMask,
  gridToWorldCenter,
  islandMarginAtWorld,
  matchesSelectionFilter,
  worldToGrid,
} from "./simulation";
import { TempleLights } from "./faithVisuals";
import { EngineeringView } from "./engineeringView";
import { OutdoorView } from "./outdoorView";
import { footbridgeGrade } from "./footbridges";
import type { OutdoorStroke } from "./outdoorBrush";
import { buildNaturalTerrainChunks } from "./naturalTerrainGeometry";
import { SEA, elevationFromMargin, getTerrainCell, planInfrastructureStroke, registerRoadDemand, roadConnectionOpen, roadTravelOpen, surfaceTravelHeight, tileKey, type Crossing, type InfrastructureTool, type GridPoint, type WorksPreview } from "./terrain";
import { VOXELS_PER_TILE, VOXEL_PITCH, effectiveVoxelRadius, isVoxelSculptTool, sampleTerrainAt, sampleVoxelColumn, worldToVoxel, type VoxelCoord } from "./voxelTerrain";
import { isFlowTool, type SculptSession, type SculptTile } from "./sculptEngine";
import { pickSculptPointer, type SculptPointerColumn, type SculptPointerHit } from "./sculptPointer";
import { buildAqueductBay } from "./aqueductArt";
import { aqueductBayAt } from "./aqueductScene";
import { detectCoastRotation, getTerrainInteractionProfile, isLandformElement, stripsFlatGroundSlabInWorld } from "./terrainInteraction";
import { networkRoadProfile } from "./designs/networks";
import { planFirstStreetFacing } from "./streetFacing";
import { encodeRoadSitePort } from "./roadTopology";
import { cellBeyondEdge, getParcelEdgeKey, getParcelEdges } from "./parcelEdges";
import { getParcelSoils } from "./parcelGeometry";
import { roadBounds, corridorArt, corridorTransform, type CorridorArt } from "./roadCorridors";
import type { RoadGrade } from "./roadGrades";
import { gradedLaneOutline, type RoadRim } from "./gradedRoadMesh";
import { sampleGradedPavement, type DrivewayApron } from "./gradedDriveway";
import { MAX_NETWORK_STROKE_POINTS, networkStrokeSite, networkStrokeVariant, planNetworkStroke, type NetworkStrokePlan } from "./roadConstruction";
import { networkStrokeRingBox, skippedRoadGeometry } from "./roadStrokePreview";
import { roadPointerPath } from "./roadPointerPath";
import { planRoadEarthworks } from "./roadEarthworks";
import { alertFormationSecond, DefenseDisplayClock, nextExerciseSecond, poseDefenseDisplay, type DefenseDisplay } from "./defenseDisplay";
import { hashStr } from "./designs/kit";
import { buildPlacedGroupFromAsset, peekElementAsset, releaseParcelGeometry, requestElementAsset, retainElementAsset, visibleModelBounds, voxelMeshStats, type BuiltVoxelAsset } from "./voxelArchitect";
import { islandEditDelta } from "./islandEdit";
import { ParcelGpuBudget } from "./parcelGpuBudget";
import { PHONE_PARCEL_GPU_BYTES, phoneFrameInterval, phonePixelRatio, usesPhoneGraphics } from "./phoneGraphics";
import { voxelAssetBytes } from "./voxelAssetBuffers";
import { ParcelLayer } from "./parcelLayer";
import {
  PixelVox,
  TILE_SIZE,
  PALETTE,
  VOXEL_SIZE,
  buildVoxelGeometry,
  getDimmedVoxelMaterial,
  getGhostPreviewMaterial,
  getPixelVoxelMaterial,
  voxelNightUniform,
} from "./voxelCore";

export type CameraMode = "pan" | "orbit" | "walk";

export interface SelectionRingProjection {
  x: number;
  y: number;
  radiusPx: number;
  visible: boolean;
}

export interface SelectionRingBox {
  gx: number;
  gz: number;
  spanX: number;
  spanZ: number;
  baseY?: number;
  topY?: number;
}

export interface IslandCameraView {
  mode: CameraMode;
  target: [number, number, number];
  radius: number;
  theta: number;
  phi: number;
  walk: [number, number, number];
  yaw: number;
  pitch: number;
  fov: number;
  autoSpin: boolean;
}

export interface BuildBrush {
  kind: "place" | "move" | "none";
  defId?: string;
  level: number;
  /** -1 means random variant on each placement (default in Real/Survival, optional in God) */
  variantMode: number;
  rotation: number;
  movingElementId?: string;
  movingGroupIds?: readonly string[];
  groupDestination?: [number, number];
  faceManually?: boolean;
}

export type BulkSelectFilter = "all" | "roads" | "buildings" | "aqueducts";

/** A finger must rest this long, or start to move, before it sculpts; a second finger arriving first means pan or zoom. */
const TOUCH_SCULPT_DELAY_MS = 90;

export interface PendingNetworkStroke {
  defId: string;
  points: GridPoint[];
  /** Hold the last visible plan while waiting for confirmation. */
  plan: NetworkStrokePlan;
}

export interface AqueductMapDraft {
  tool: InfrastructureTool;
  points: GridPoint[];
  plan: WorksPreview;
}

const sameTile = (a: GridPoint | null | undefined, b: GridPoint) => a?.gx === b.gx && a.gz === b.gz;

export interface WorldCallbacks {
  /** Called after a visible frame, including the first frame after WebGL restores. */
  onFirstFrame?: () => void;
  onGraphicsContextLost?: (statusMessage?: string) => void;
  onGraphicsFailure?: (error?: unknown) => void;
  onInfrastructureStroke?: (tool:InfrastructureTool,points:GridPoint[],preview?:WorksPreview,plannedState?:GameState)=>void;
  /** Live sculpting: a brush gesture starts here; return false to refuse it. */
  onSculptStart?: (vx: number, vz: number) => boolean;
  /** Move the brush along the columns dragged over since the last call, `dt` seconds on. */
  onSculptDab?: (path: { vx: number; vz: number }[], dt: number) => void;
  /** Only a completed single-pointer stroke can commit. A cancelled stroke discards its preview. */
  onSculptEnd?: (cancelled: boolean) => void;
  /** Tap on an aqueduct channel (it sits above roads, so it wins over them). */
  onSelectAqueduct?: (gx: number, gz: number) => boolean;
  /** Picks the ground or a facility while the aqueduct connection editor is open. */
  onPickAqueductConnection?: (gx: number, gz: number, facility?: string) => void;
  isPickingAqueductConnection?: () => boolean;
  onTilePlace: (gx: number, gz: number) => void;
  onPendingNetworkStroke?: (stroke: PendingNetworkStroke) => void;
  networkElementLimit?: () => number | undefined;
  onCancelPendingStroke?: () => void;
  onBulkSelectElements?: (ids: string[], mode: "add" | "toggle") => void;
  onBulkSelectAqueducts?: (keys: string[], mode: "add" | "toggle") => void;
  onGroupMoveTarget?: (gx: number, gz: number) => void;
  onTileMoveCommit: (elementId: string, gx: number, gz: number) => void;
  onInspectTile?: (gx:number,gz:number)=>boolean|void;
  onSelectService?: (id: string) => void;
  onFollowChange?: (id?: string) => void;
  onMapTap?: () => boolean;
  onSelectElement: (elementId: string | null, additiveShift: boolean) => void;
  onEmptyTileTap?: (gx: number, gz: number) => void;
  onHoverInfo?: (info: { gx: number; gz: number; valid: boolean; reason?: string } | null) => void;
}

function deckPose(span: Crossing) {
  const axisX = span.axis === "x";
  const rise = (span.endHeight - span.startHeight) * (span.direction < 0 ? -1 : 1);
  const length = Math.hypot(rise, TILE_SIZE), width = bridgeDeckWidth(span);
  const angle = Math.atan2(rise, TILE_SIZE);
  return { y: (span.startHeight + span.endHeight) * .5, width: axisX ? length : width,
    depth: axisX ? width : length, rotationX: axisX ? 0 : -angle, rotationZ: axisX ? angle : 0 };
}

type RoadVehicleKind =
  | "sedan"
  | "sports_car"
  | "truck"
  | "military_truck"
  | "cybertruck"
  | "mini_cooper"
  | "bus"
  | "taxi";

interface TrafficAgent {
  id: number;
  kind: RoadVehicleKind;
  trip: RoadTrip;
  points: TripPoint[];
  mesh: THREE.Mesh;
  segment: number;
  progress: number;
  velocity: number;
  speed: number;
  dwell: number;
}

interface VillagerAgent {
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  gx: number;
  gz: number;
  nextGx: number;
  nextGz: number;
  dirX: number;
  dirZ: number;
  facingAngle: number;
  progress: number;
  speed: number;
  sidewalkOffset: number;
  phase: number;
}

interface VoxelParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

const vehicleGeoCache = new Map<string, THREE.BufferGeometry>();

function getVehicleGeometry(kind: RoadVehicleKind, variantSeed: number, era: EraKey = "original"): THREE.BufferGeometry {
  const key = `${era}_${kind}_${variantSeed % 4}`;
  const cached = vehicleGeoCache.get(key);
  if (cached) return cached;

  const v = new PixelVox(500 + variantSeed * 17);
  const paintSet = ["red", "blue", "teal", "orange", "purple", "lime", "white", "sky"];
  const paint = paintSet[variantSeed % paintSet.length];

  if(era!=="original" && !era.startsWith("rome-")) {
    periodCar(v,era,kind,variantSeed);
    const geometry=buildVoxelGeometry(v,.13);vehicleGeoCache.set(key,geometry);return geometry;
  }
  if (era !== "original") {
    // The cart uses the same wheelbase and heading as the canonical road vehicle.
    const cargo = kind.includes("truck"), long = kind === "bus" ? 6 : 4;
    const trim = era === "rome-forum" ? "#ad7748" : "#9d5541";
    v.box(-2,1,-long,2,1,long-2,"#775136");
    for (const x of [-2,2]) {
      v.box(x,2,-long,x,3,long-2,trim);
      for (const z of [-long+1,long-3]) { v.box(x,0,z-1,x,2,z+1,"#544135"); v.put(x,1,z,"#ba9360"); }
    }
    if (cargo) { v.box(-1,2,-3,1,4,-2,"#c28652"); v.box(-1,2,0,1,3,1,"#bb945e"); }
    else {
      for (const x of [-2,2]) for (const z of [-long+1,long-3]) v.put(x,4,z,"#614739");
      v.box(-2,5,-long+1,2,5,long-3,variantSeed%2 ? "#e2c995" : "#b8614c");
    }
    v.box(0,1,long-1,0,1,long+2,"#6c4b39"); v.box(-1,1,long+1,1,3,long+4,"#916744");
    v.box(0,3,long+3,1,4,long+5,"#775338");
    for (const x of [-1,1]) for(const z of [long+1,long+4]) v.put(x,0,z,"#4f4036");
    const geometry = buildVoxelGeometry(v, 0.13); vehicleGeoCache.set(key, geometry); return geometry;
  }
  switch (kind) {
    case "sports_car": {
      const spCol = ["red", "yellow", "cyan", "orange"][variantSeed % 4];
      v.box(-2, 0, -4, 2, 2, 4, spCol);
      v.box(-2, 2, -1, 2, 3, 2, "glass", 0.25);
      v.box(-2, 2, -4, 2, 3, -3, spCol); // spoiler
      break;
    }
    case "cybertruck": {
      v.box(-2, 0, -4, 2, 2, 4, "silver");
      v.box(-2, 2, -2, 2, 3, 2, "steelLight");
      v.put(-1, 2, 2, "screenCyan", 0.8);
      v.put(1, 2, 2, "screenCyan", 0.8);
      break;
    }
    case "mini_cooper": {
      const mCol = ["red", "blue", "teal", "crimson"][variantSeed % 4];
      v.box(-2, 0, -3, 2, 2, 3, mCol);
      v.box(-2, 2, -2, 2, 3, 2, "white"); // iconic white roof!
      break;
    }
    case "military_truck": {
      v.box(-2, 0, -5, 2, 3, 5, "oliveDrab");
      v.box(-2, 3, -5, 2, 5, 1, "camoTan");
      v.box(-2, 3, 1, 2, 5, 4, "oliveDrab");
      break;
    }
    case "truck": {
      v.box(-2, 0, -5, 2, 3, 5, "steel");
      v.box(-2, 2, -5, 2, 5, 1, "white");
      v.box(-2, 2, 1, 2, 4, 5, paint);
      break;
    }
    case "bus": {
      const body="#257d77",cream="#f8e6bb",window="#416478";
      v.box(-3,1,-9,3,5,9,body);
      v.box(-3,5,-8,3,7,8,cream);
      for(const z of [-7,-4,-1,2,5])v.box(-3,5,z,3,6,z+1,window,.17);
      v.box(-2,5,9,2,6,9,window,.17);
      v.box(-2,7,9,2,7,9,"#fbd284",.6);
      v.box(3,2,5,3,6,7,"#424f4d");v.box(3,5,5,3,6,6,"#80aeb0",.2);
      v.box(-2,8,-7,2,8,7,cream);v.box(-1,9,-3,1,9,0,"#a9b9ab");
      break;
    }
    case "taxi": {
      const yellow="#eeb237";
      v.box(-3,1,-6,3,3,6,yellow);v.box(-2,4,-3,2,5,2,"#466571",.18);
      v.box(-2,6,-2,2,6,1,yellow);v.box(-1,7,-1,1,7,0,"#fff3c2",.7);
      for(const x of [-3,3])for(let z=-4;z<4;z++)v.put(x,3,z,z%2?"#3d4140":"#f9eacd");
      break;
    }
    default: {
      // sedan
      v.box(-2, 0, -4, 2, 2, 4, paint);
      v.box(-2, 2, -2, 2, 3, 2, paint);
      v.box(-2, 2, 1, 2, 3, 2, "glass", 0.25);
      break;
    }
  }

  if(["bus","taxi"].includes(kind)){
    const axle=kind==="bus"?6:4,nose=kind==="bus"?9:6;
    for(const x of [-3,3])for(const z of [-axle,axle])v.box(x,0,z-1,x,1,z+1,"rubber");
    for(const x of [-2,2]){v.put(x,2,nose,"warmGlow",.8);v.put(x,2,-nose,"#ce583d",.3);}
  }
  // Wheels
  const wz = kind === "bus" || kind === "truck" ? 4 : 3;
  v.put(-2, 0, -wz + 1, "rubber");
  v.put(1, 0, -wz + 1, "rubber");
  v.put(-2, 0, wz - 1, "rubber");
  v.put(1, 0, wz - 1, "rubber");

  const geo = buildVoxelGeometry(v, 0.13);
  vehicleGeoCache.set(key, geo);
  return geo;
}

interface PlacedRenderEntry {
  matchesFilter?: boolean;
  displaySeed?: number;
  sampledProgress?: number;
  progressAt?: number;
  cosmeticAt?: number;
  smallOnScreen?: boolean;
  smokeActive?: boolean;
  key: string;
  group: THREE.Group;
  modelBounds?: THREE.Box3;
  wx: number;
  baseY: number;
  wz: number;
  spanX: number;
  spanZ: number;
  topY: number;
  accentHex: string;
  isBuilding: boolean;
  lastLevel: number;
  disrepairBadge?: THREE.Mesh;
  disconnectBadge?: THREE.Mesh;
}

type RenderParcel = NonNullable<ReturnType<RenderLayout["parcels"]["get"]>>;
type AssetReady = { asset: BuiltVoxelAsset; release: () => void };
type PreparedPreview = {
  key: string;
  controller: AbortController;
  apply: (asset: BuiltVoxelAsset) => void;
  ready?: AssetReady;
};
type PreviewTile = { key: string; mask: number; ghost?: THREE.Group; outline: THREE.LineSegments };
type ParcelAssetRequest = {
  key: string;
  controller: AbortController;
  ready?: AssetReady & { gateAsset?: BuiltVoxelAsset };
  marker: ReturnType<typeof eraStageTreatment> | undefined;
};

export class PixelWorldRenderer {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private farmActivity!: FarmActivityVisuals;
  private mobilityVisuals!: MobilityVisuals;
  private following?: string;
  private activeTravel?: TravelNetwork;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private readonly phoneGraphics = usesPhoneGraphics();
  private readonly parcelGpu = this.phoneGraphics ? new ParcelGpuBudget(PHONE_PARCEL_GPU_BYTES) : undefined;
  private phoneReduced = false;
  private inputUntil = 0;
  private disposed = false;
  private graphicsFailed = false;
  private contextLost = false;
  private pendingSceneState?: { state: GameState; selectedIds: string[] };
  private frameId = 0;
  private frameFence: WebGLSync | null = null;
  private environmentTarget?: THREE.WebGLRenderTarget;

  private callbacks: WorldCallbacks;
  private gameState: GameState;
  private readonly renderLayout = new RenderLayout();
  private readonly sceneSites = new Map<string, PlacedElement>();
  private readonly dirtyParcelIds = new Set<string>();
  private readonly urgentParcelIds = new Set<string>();
  private readonly parcelRequests = new Map<string, ParcelAssetRequest>();
  private readonly pendingParcelOutlines = new Map<string, THREE.LineSegments>();
  private readonly smokeEntries = new Map<string, PlacedRenderEntry>();
  private readonly beaconEntries = new Map<string, PlacedRenderEntry>();
  private readonly farmSites = new Map<string, PlacedElement>();
  private renderState?: GameState;
  private renderEra?: EraKey;
  private activeEraSites?: ReturnType<typeof eraActiveSites>;
  private eraArrivalKey = "";
  private travelKey = "";
  private travelWorldKey = "";
  private liftCount = 0;
  private farmsDirty = false;
  private smokeDirty = false;
  private beaconsDirty = false;
  private outlinesDirty = false;
  private sceneSyncMs = 0;
  private pendingUploadBytes = 0;
  private graphicsFrameBytes = 0;
  private readonly seenGpuAssets = new WeakSet<BuiltVoxelAsset>();
  private readonly maxUploadBytes = (this.phoneGraphics ? 2 : 5) * 1024 * 1024;
  private readonly uploadFrustum = new THREE.Frustum();
  private readonly uploadMatrix = new THREE.Matrix4();
  private readonly uploadBounds = new THREE.Sphere();
  private brush: BuildBrush = { kind: "none", level: 1, variantMode: -1, rotation: 0 };
  private selectedIds: string[] = [];
  private quickBuildTile: GridPoint | null = null;

  // Camera state
  private cameraMode: CameraMode = "pan";
  private constructionTarget?: THREE.Vector3;
  private target = new THREE.Vector3(0, 0, 0);
  private spherical = { radius: 68, theta: Math.PI * 0.25, phi: 0.88 };
  private walkPos = new THREE.Vector3(0, 2.3, 18);
  private walkYaw = Math.PI;
  private walkPitch = -0.12;
  private keysDown = new Set<string>();

  // Scene groups & lighting
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private bounceLight!: THREE.DirectionalLight;
  private skyBgColor = new THREE.Color(0xc2e9ff);
  private fogColor = new THREE.Color(0xd7f0ff);

  private templeLights = new TempleLights();
  private engineering = new EngineeringView(true);
  private outdoors = new OutdoorView();
  private worksTool:InfrastructureTool|null=null;
  private hoverVoxel:[number,number]|null=null;
  private worksStroke:GridPoint[]=[];
  private worksAnchor:GridPoint|null=null;
  private aqueductAnchor: GridPoint | null = null;
  private liveAqueductDraft: AqueductMapDraft | null = null;
  private pendingAqueductDraft: AqueductMapDraft | null = null;
  private shownAqueductDraft: AqueductMapDraft | null = null;
  private aqueductPickGeometry = new Map<string, THREE.Box3[]>();
  private aqueductPickStamp = "";
  private aqueductHasBays = false;
  private liveGesture: { pending: VoxelCoord[]; last: VoxelCoord; initial: boolean; lastDab: number; nextDabAt: number } | null = null;
  /** A touch that will start sculpting once it has rested or moved, unless a second finger joins it first. */
  private pendingSculpt: { vox: VoxelCoord; path: VoxelCoord[]; x: number; y: number; timer: number } | null = null;
  private sculptPointer: { x: number; y: number } | null = null;
  private sculptHit: SculptPointerHit | null = null;
  private sculptSession: SculptSession | null = null;
  private heldSculptPreview = false;
  private readonly sculptNatureOffsets = new Map<string, number>();
  private brushRing: THREE.Group | null = null;
  private highlightKeys: string[] = [];
  private islandGroup = new THREE.Group();
  private placedGroup = new ParcelLayer<PlacedElement, PlacedRenderEntry>(this.parcelGpu && (geometry => this.parcelGpu!.drew(geometry)));
  private overlayGroup = new THREE.Group();
  private heatmapGroup = new THREE.Group();
  private trafficGroup = new THREE.Group();
  private villagerGroup = new THREE.Group();
  private crimeGroup = new THREE.Group();
  private attackGroup = new THREE.Group();
  private weatherGroup = new THREE.Group();
  private fxGroup = new THREE.Group();

  private coastlineTexture?:THREE.DataTexture;
  private beachSurfTexture?: THREE.DataTexture;
  private naturalCoastline?:Uint8Array;
  private naturalTide?:Uint8Array;
  private coastalStamp="";
  private readonly coastlineWorker = new CoastlineWorkerClient(() => this.scheduleInteractionFrame());
  private pendingCoastalState?: { state: GameState; background: boolean; pixels?: { coast: Uint8Array; surf: Uint8Array } };
  private pendingOutdoorChange?: { full: boolean; dirtyTiles: Set<string> };
  private renderedGeography?:number;
  private placedEntries = new Map<string, PlacedRenderEntry>();
  private activeHeatmap: HeatmapKind = "none";
  private selectionFilter: SelectionFilter = "all";
  private heatmapKey = "";
  private autoSpin360 = false;

  // Clouds & Rain
  private cloudMeshes: THREE.Group[] = [];
  private readonly cloudMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .9 });
  private readonly rainDrops: THREE.Vector3[] = [];
  private rain?: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly rainMatrix = new THREE.Matrix4().makeScale(.08, 1.4, .08);
  private lightningFlash = 0;
  private lightningCooldown = 6;
  private shockwaveRings: { mesh: THREE.Mesh; life: number; maxLife: number; maxScale: number }[] = [];

  // Shared crime & police materials (reused across all incidents to prevent GPU memory leaks)
  private crimeDarkMat = new THREE.MeshLambertMaterial({ color: 0x181a20 });
  private crimeStripeMat = new THREE.MeshLambertMaterial({ color: 0xd1d5db });
  private crimeSkinMat = new THREE.MeshLambertMaterial({ color: 0xf5cfa8 });
  private crimeLootMat = new THREE.MeshLambertMaterial({ color: 0xd4a366 });
  private crimeCrowbarMat = new THREE.MeshLambertMaterial({ color: 0x9ca3af });
  private crimeAlertMat = new THREE.MeshBasicMaterial({ color: 0xd946ef });
  private copBlackMat = new THREE.MeshLambertMaterial({ color: 0x181a20 });
  private copWhiteMat = new THREE.MeshLambertMaterial({ color: 0xfcfaf5 });
  private copNavyMat = new THREE.MeshLambertMaterial({ color: 0x1d4ed8 });
  private copCapMat = new THREE.MeshLambertMaterial({ color: 0x1e3a8a });
  private copGoldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  private copHeadlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  private sirenRedMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c });
  private sirenBlueMat = new THREE.MeshBasicMaterial({ color: 0x2a7bff });

  // Crime & Police Car Render Maps
  private crimeVisuals = new Map<
    string,
    {
      burglar: {
        root: THREE.Group;
        leftLeg: THREE.Mesh;
        rightLeg: THREE.Mesh;
        leftArm: THREE.Mesh;
        rightArm: THREE.Mesh;
        lootBag: THREE.Mesh;
        alertMesh: THREE.Mesh;
        crowbar: THREE.Mesh;
      };
      copCar: THREE.Group | null;
      sirenRed: THREE.Mesh | null;
      sirenBlue: THREE.Mesh | null;
      headlightL: THREE.Mesh | null;
      headlightR: THREE.Mesh | null;
      copOfficer: {
        root: THREE.Group;
        leftLeg: THREE.Mesh;
        rightLeg: THREE.Mesh;
        leftArm: THREE.Mesh;
        rightArm: THREE.Mesh;
      } | null;
      copAngle: number;
      officerAngle: number;
      sparkAccum: number;
      captureBurstDone: boolean;
    }
  >();

  // Attack & Defender Unit Render Maps
  private attackVisuals = new Map<string, THREE.Group>();
  private defenderVisuals = new Map<
    string,
    { grp: THREE.Group; sirenA?: THREE.Mesh; sirenB?: THREE.Mesh; kind: string }
  >();
  private attackBoltAccum = 0;
  private defenderBoltAccum = 0;

  // Hover & Ghost
  private pointerNdc = new THREE.Vector2();
  private raycaster = new THREE.Raycaster();
  private editMarker?: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private editMarkerFrame = 0;
  private editMarkerUntil = 0;
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private hoverGrid: [number, number] | null = null;
  private ghostGroup: THREE.Group | null = null;
  private ghostKey = "";
  private ghostPose?: { x: number; y: number; z: number; rotation: number };
  private readonly previewAssets = new Map<string, PreparedPreview>();
  private interactionFrameId = 0;
  private pointerMoves: PointerEvent[] = [];
  private idlePointerMove?: PointerEvent;
  private hoverPreviewDirty = false;
  private networkPreviewDirty = false;
  private radiusGeometryKey = "";
  private curbPreviews = new Map<string,{key:string; original:THREE.Group; ghost:THREE.Group; wasVisible:boolean}>();
  private cursorOutline!: THREE.LineSegments;
  private flatCursorEdges?: THREE.BufferGeometry;
  private roadPreviewMaterial?: THREE.Material;
  private groupOutline = new THREE.LineSegments(new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ transparent: true, opacity: 0.92 }));
  private selectionOutlines: THREE.LineSegments[] = [];
  private readonly modelBounds = new WeakMap<BuiltVoxelAsset, THREE.Box3>();
  private readonly projectedSelectionBounds = new THREE.Box3();
  private readonly selectionOutlineMaterial = new THREE.LineBasicMaterial({ color: 0xf4c44e });
  private readonly bulkOutlineMaterial = new THREE.LineBasicMaterial({ color: 0xff5a5f });
  private readonly quickOutlineMaterial = new THREE.LineBasicMaterial({ color: 0x2fb996 });
  private interactionShadersPending = false;
  private radiusRingMesh: THREE.Mesh | null = null;
  private buildingPulseTarget?: { id: string; startedAt: number };
  private buildingPulse = new THREE.Mesh(
    new THREE.RingGeometry(0.87, 1, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xffce61, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    }),
  );

  // Shared badge & particle geometries
  private unitCubeGeo = new THREE.BoxGeometry(1, 1, 1);
  private wrenchMat = new THREE.MeshStandardMaterial({
    color: 0xffb642,
    emissive: 0xff8c1a,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  private disconnectMat = new THREE.MeshStandardMaterial({
    color: 0xdf5246,
    emissive: 0xa8342b,
    emissiveIntensity: 0.45,
    roughness: 0.5,
  });

  // Autonomous traffic, villagers & voxel FX
  private trafficAgents: TrafficAgent[] = [];
  private villagerAgents: VillagerAgent[] = [];
  private readonly villagerMaterials = new Map<number, THREE.MeshLambertMaterial>();
  private particles: VoxelParticle[] = [];
  private readonly particleLimit = this.phoneGraphics ? 112 : 512;
  private readonly burningSites = new Set<string>();
  private trafficSyncAccum = 0;
  private patrolCraft = this.phoneGraphics ? new PatrolCraftManager(7, 6) : new PatrolCraftManager();
  // Cached network sets (recomputed only when the layout changes, not every frame)
  private roadTrips?: RoadTripNetwork;
  private cachedRoadSet = new Set<string>();
  private carSequence = 0;
  private routeCursor = 0;
  private departureTimer = 0;
  private carClock = 0;
  private availableAfter: number[] = [];
  /** Road deck height (m) per tile for bridges / overpasses so vehicles ride on top */
  private streets = new Map<string, { base: number; profile: ReturnType<typeof networkRoadProfile>;
    grade?: RoadGrade; corridor?: CorridorArt; roadAprons?: readonly DrivewayApron[] }>();
  // Pooled smoke / steam particles & blinking beacons
  private readonly plumes = new ChimneyPlumes();
  private blinkMesh: THREE.InstancedMesh | null = null;
  private blinkPhases: number[] = [];
  private blinkStates = new Uint8Array();
  private blinkKey = "";
  private fireEmitAccum = 0;

  // Pointer & pinch-zoom interaction state
  private isPointerDown = false;
  private pointerButton = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointerPos = { x: 0, y: 0 };
  private isDraggingCamera = false;
  private pointerPanOverride = false;
  private spaceDown = false;
  private pendingTouchStart: { gx: number; gz: number; clientX: number; clientY: number } | null = null;
  private networkStroke: GridPoint[] = [];
  private liveNetworkDraft: PendingNetworkStroke | null = null;
  private readonly networkPreviewTiles = new Map<string, PreviewTile>();
  private pendingNetworkStroke: PendingNetworkStroke | null = null;
  private hasPendingBridgeConfirm = false;
  private pendingBridgeStroke: { tool: InfrastructureTool; points: GridPoint[] } | null = null;
  private cancelPendingOnTap = false;
  private networkPreviewGroup = new THREE.Group();
  private skippedRoadKey = "";
  private skippedRoadMarks = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: .96, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  private bulkSelectMode = false;
  private bulkSelectFilter: BulkSelectFilter = "all";
  private bulkStrokeIds = new Set<string>();
  private bulkAqueductStroke = false;
  private bulkLastGrid: [number, number] | null = null;
  private bulkHasDragged = false;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private lastPinchAngle: number | null = null;
  private lastPinchMid: { x: number; y: number } | null = null;
  private hadMultiTouch = false;

  // Billboard selection ring observer & projection scratch
  private selectionRingObserver: ((pos: SelectionRingProjection | null) => void) | null = null;
  private customRingTarget: SelectionRingBox | null = null;
  private lastRingProjectionKey = "";
  private projVec = new THREE.Vector3();

  private frameAt = performance.now();
  private elapsed = 0;
  private serviceClock = 0;
  private readonly defenseClock = new DefenseDisplayClock();
  private nextShadowAt = 0;
  private shadowDirty = true;
  private readonly onVisibilityChange = () => {
    this.frameAt = performance.now();
    if (document.hidden) {
      this.inputUntil = 0;
      this.cancelGraphicsInput();
      this.stopRenderLoop();
    } else this.scheduleNextFrame();
  };
  private frameWindowSeconds = 0;
  private frameWindowCount = 0;
  private frameWindowTarget = 0;
  private resolutionChangeAt = 0;
  private lastShadowLight = new THREE.Vector3(Infinity, Infinity, Infinity);
  private shadowRefreshes = 0;

  private firstFrameAnnounced = false;
  private openingFrameAnnounced = false;

  constructor(canvas: HTMLCanvasElement, initialState: GameState, callbacks: WorldCallbacks, private readonly recovery = false) {
    this.canvas = canvas;
    this.gameState = initialState;
    this.callbacks = callbacks;

    // 1. Probe WebGL renderer to adapt gracefully on software GL
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !recovery && !this.phoneGraphics,
      powerPreference: recovery || this.phoneGraphics ? "default" : "high-performance",
    });
    // Three's development diagnostics synchronously read all shader logs on first draw.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;

    try {
      this.initializeScene();
    } catch (error) {
      this.dispose(true);
      throw error;
    }
  }

  private initializeScene(): void {
    const gl = this.renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererName = String(
      dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    );
    this.isSoftwareGl = /SwiftShader|llvmpipe|Software|Microsoft Basic Render/i.test(rendererName);

    this.renderer.setPixelRatio(this.pixelRatioLimit());
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.97;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !this.recovery;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    // 2. Scene, Sky & Environment
    this.scene = new THREE.Scene();
    // The scene and parcel container never move. Animated children still update normally.
    this.scene.matrixAutoUpdate = false;
    this.placedGroup.matrixAutoUpdate = false;
    this.farmActivity = new FarmActivityVisuals(this.scene, () => this.camera);
    this.mobilityVisuals = new MobilityVisuals(this.scene, getVehicleGeometry, (x, z, heading, reach) => this.gradedRide(x, z, heading, reach));
    this.scene.background = new THREE.Color(0xc2e9ff);
    this.scene.fog = new THREE.FogExp2(0xd7f0ff, 0.0021);

    this.buildEnvironment();

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 2000);
    this.updateCameraTransform();

    // 4. Sunlit GeminIsland Lighting (modulated live by Day/Night & Weather)
    this.hemiLight = new THREE.HemisphereLight(0xf0f8ff, 0x6ea84f, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3db, 2.25);
    this.sunLight.position.set(88, 128, 72);
    if (this.renderer.shadowMap.enabled) {
      this.sunLight.castShadow = true;
      const shadowSize = this.phoneGraphics ? 1024 : 2048;
      this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      const d = 135;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 15;
      this.sunLight.shadow.camera.far = 340;
      this.sunLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.sunLight);

    this.bounceLight = new THREE.DirectionalLight(0x9bd7ff, 0.42);
    this.bounceLight.position.set(-70, 48, -80);
    this.scene.add(this.bounceLight);

    // 5. Build Terrain + Ocean + Weather + Scene Hierarchy
    this.buildIslandAndOcean();
    this.scene.add(this.engineering.group,this.engineering.preview,this.templeLights.group,this.outdoors.group);
    this.buildWeatherVisuals();
    this.scene.add(this.islandGroup);
    this.scene.add(this.heatmapGroup);
    this.scene.add(this.placedGroup);
    this.scene.add(this.overlayGroup);
    this.scene.add(this.trafficGroup);
    this.scene.add(this.villagerGroup);
    this.scene.add(this.crimeGroup);
    this.scene.add(this.attackGroup);
    this.scene.add(this.patrolCraft.root);
    this.scene.add(this.weatherGroup);
    this.scene.add(this.fxGroup);
    this.fxGroup.add(this.plumes.mesh);

    // Cursor outline
    const cursorBox = new THREE.BoxGeometry(1, 1, 1);
    this.flatCursorEdges = new THREE.EdgesGeometry(cursorBox);
    cursorBox.dispose();
    this.cursorOutline = new THREE.LineSegments(
      this.flatCursorEdges,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }),
    );
    this.cursorOutline.visible = false;
    this.overlayGroup.add(this.cursorOutline);
    this.editMarker = new THREE.LineSegments(this.flatCursorEdges, new THREE.LineBasicMaterial({
      color: 0x64f5df, transparent: true, opacity: .7,
    }));
    this.editMarker.visible = false;
    this.overlayGroup.add(this.editMarker);
    this.groupOutline.visible = false;
    this.overlayGroup.add(this.groupOutline);
    this.overlayGroup.add(this.networkPreviewGroup);
    this.skippedRoadMarks.name = "Skipped road tiles";
    this.skippedRoadMarks.raycast = () => {};
    this.skippedRoadMarks.visible = false;
    this.skippedRoadMarks.renderOrder = 22;
    this.overlayGroup.add(this.skippedRoadMarks);
    this.buildingPulse.visible = false;
    this.buildingPulse.renderOrder = 20;
    this.overlayGroup.add(this.buildingPulse);

    this.bindEvents();
    this.syncScene(this.gameState, []);
    this.prepareInteractionShaders();
    this.scheduleNextFrame();
  }

  private prepareInteractionShaders(): void {
    const probes = new THREE.Group();
    const solid = new THREE.Mesh(this.unitCubeGeo, getPixelVoxelMaterial());
    const repeated = new THREE.InstancedMesh(this.unitCubeGeo, getPixelVoxelMaterial(), 1);
    solid.receiveShadow = repeated.receiveShadow = true;
    probes.add(solid, repeated, new THREE.Mesh(this.unitCubeGeo, getDimmedVoxelMaterial()),
      new THREE.Mesh(this.unitCubeGeo, getGhostPreviewMaterial()),
      new THREE.LineSegments(this.flatCursorEdges, this.cursorOutline.material),
      new THREE.LineSegments(this.flatCursorEdges, this.selectionOutlineMaterial));
    const previous = new Set(this.renderer.info.programs);
    const reflectPrograms = () => {
      if (this.graphicsPaused) return;
      const gl = this.renderer.getContext();
      for (const shader of this.renderer.info.programs ?? []) {
        if (previous.has(shader)) continue;
        const program = shader.program;
        if (program instanceof WebGLProgram && !gl.getProgramParameter(program, gl.LINK_STATUS)) {
          throw new Error(gl.getProgramInfoLog(program) || "A map shader failed to link.");
        }
        // Cache native uniform and attribute lookups while the opening overlay still owns the canvas.
        shader.getUniforms();
      }
    };
    if (this.renderer.extensions.has("KHR_parallel_shader_compile")) {
      this.interactionShadersPending = true;
      void this.renderer.compileAsync(probes, this.camera, this.scene).then(reflectPrograms)
        .catch(error => this.handleGraphicsError("compiling the map materials", error)).finally(() => {
          this.interactionShadersPending = false;
          repeated.dispose();
        });
    } else {
      try {
        this.renderer.compile(probes, this.camera, this.scene);
        reflectPrograms();
      } finally {
        repeated.dispose();
      }
    }
  }

  private buildEnvironment(): void {
    if (this.recovery) return;
    this.environmentTarget?.dispose();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    try {
      const size = this.phoneGraphics ? (this.phoneReduced ? 64 : 128) : 256;
      this.environmentTarget = pmrem.fromScene(room, .04, .1, 100, { size });
      this.scene.environment = this.environmentTarget.texture;
      this.scene.environmentIntensity = 0.28;
    } finally {
      room.dispose();
      pmrem.dispose();
    }
  }

  private buildIslandAndOcean(): void {
    this.renderedGeography = this.gameState.terrainVersion ?? 1;
    const size = GRID_SIZE * TILE_SIZE;
    const version = this.renderedGeography;

    const landMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.87,
      metalness: 0.0,
      flatShading: true,
    });

    this.engineering.patchLand(landMat, true);
    for (const geometry of buildNaturalTerrainChunks(version)) {
      const tile = new THREE.Mesh(geometry, landMat);
      tile.receiveShadow = !this.isSoftwareGl;
      tile.matrixAutoUpdate = false;
      this.islandGroup.add(tile);
    }

    // Bilinear shoreline distance at one meter per texel.
    const coastRes = GRID_SIZE * 4;
    const coast = new Uint8Array(coastRes * coastRes);
    const tide = new Uint8Array(coast.length);
    const worldMin = -GRID_HALF * TILE_SIZE;
    const stepM = size / coastRes;
    // Sample the same voxel centers as editedCoastline so untouched tiles never need resampling.
    const sampleOffset = (Math.floor(stepM / VOXEL_PITCH / 2) + 0.5) * VOXEL_PITCH;
    for (let z = 0; z < coastRes; z++) {
      const wz = worldMin + z * stepM + sampleOffset;
      for (let x = 0; x < coastRes; x++) {
        const wx = worldMin + x * stepM + sampleOffset;
        const margin = islandMarginAtWorld(wx, wz, version);
        coast[z * coastRes + x] = Math.round(THREE.MathUtils.clamp((margin + 36) / 48, 0, 1) * 255);
        tide[z * coastRes + x] = Number(SEA - elevationFromMargin(margin) > WATER_SURFACE_MIN_DEPTH);
      }
    }
    this.naturalCoastline = coast;
    this.naturalTide = tide;
    this.coastalStamp = "";
    this.coastlineTexture = new THREE.DataTexture(coast, coastRes, coastRes, THREE.RedFormat);
    this.coastlineTexture.minFilter = this.coastlineTexture.magFilter = THREE.LinearFilter;
    this.coastlineTexture.needsUpdate = true;
    this.beachSurfTexture = new THREE.DataTexture(new Uint8Array(GRID_SIZE ** 2), GRID_SIZE, GRID_SIZE, THREE.RedFormat);
    this.beachSurfTexture.minFilter = this.beachSurfTexture.magFilter = THREE.LinearFilter;
    this.beachSurfTexture.needsUpdate = true;

    const oceanGeo = new THREE.PlaneGeometry(size * 4, size * 4, 1, 1);
    oceanGeo.rotateX(-Math.PI / 2);

    this.engineering.waterUniforms.uCoast.value = this.coastlineTexture;
    this.engineering.waterUniforms.uBeachSurf.value = this.beachSurfTexture;
    const oceanMat = createWaterSurfaceMaterial(this.engineering.waterUniforms, true);

    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.y = SEA;
    this.islandGroup.add(oceanMesh);
  }

  public getCameraView(): IslandCameraView {
    return {
      mode: this.cameraMode,
      target: this.target.toArray(),
      ...this.spherical,
      walk: this.walkPos.toArray(),
      yaw: this.walkYaw, pitch: this.walkPitch, fov: this.camera.fov,
      autoSpin: this.autoSpin360,
    };
  }

  /** Returns false for older or incomplete saves so the island can use its own starting view. */
  public restoreCameraView(view?: IslandCameraView): boolean {
    this.buildingPulseTarget = undefined;
    this.buildingPulse.visible = false;
    this.stopWatchingConstruction();
    this.followService();
    this.keysDown.clear();
    const vector = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
    if (!view || !["pan", "orbit", "walk"].includes(view.mode) || !vector(view.target) || !vector(view.walk) ||
        ![view.radius, view.theta, view.phi, view.yaw, view.pitch, view.fov].every(Number.isFinite)) {
      this.cameraMode = "pan";
      this.autoSpin360 = false;
      this.recentreCamera();
      return false;
    }
    this.cameraMode = view.mode;
    this.target.fromArray(view.target);
    this.spherical = {radius:view.radius, theta:view.theta, phi:view.phi};
    this.walkPos.fromArray(view.walk);
    this.walkYaw = view.yaw;
    this.walkPitch = view.pitch;
    this.camera.fov = THREE.MathUtils.clamp(view.fov, 20, 68);
    this.autoSpin360 = view.autoSpin === true;
    this.camera.updateProjectionMatrix();
    this.updateCameraTransform();
    return true;
  }

  public setCameraMode(mode: CameraMode): void {
    if (mode === "walk") this.followService();
    this.cameraMode = mode;
    if (mode === "walk") {
      this.walkPos.set(this.target.x, 2.3, this.target.z + 12);
      this.walkYaw = Math.PI;
      this.walkPitch = -0.08;
    } else if (this.camera.fov !== 44) {
      this.camera.fov = 44;
      this.camera.updateProjectionMatrix();
    }
    this.updateCameraTransform();
  }

  public recentreCamera(): void {
    this.target.set(0, 0, 0);
    this.spherical = { radius: 68, theta: Math.PI * 0.25, phi: 0.88 };
    this.camera.fov = 44;
    this.camera.updateProjectionMatrix();
    if (this.cameraMode === "walk") {
      this.walkPos.set(0, 2.3, 18);
      this.walkYaw = Math.PI;
      this.walkPitch = -0.08;
    }
    this.updateCameraTransform();
  }

  public zoomBy(factor: number): void {
    if (this.cameraMode === "walk") {
      this.camera.fov = THREE.MathUtils.clamp(this.camera.fov * factor, 20, 68);
      this.camera.updateProjectionMatrix();
      return;
    }
    this.spherical.radius = THREE.MathUtils.clamp(this.spherical.radius * factor, 5.5, GRID_SIZE*TILE_SIZE*1.7);
    this.updateCameraTransform();
  }

  public followService(id?: string): void {
    if (this.following === id) return;
    this.following = id;
    this.callbacks.onFollowChange?.(id);
    if(id){this.spherical.radius=21;this.cameraMode="pan";this.updateCameraTransform();}
  }
  public focusGrid(gx: number, gz: number, distance = 21, elevation = 0.6): void {
    this.notePhoneInput();
    this.stopWatchingConstruction();
    this.followService();
    const [x,z]=gridToWorldCenter(gx,gz);
    this.target.set(x,elevation,z);this.spherical.radius=distance;this.updateCameraTransform();
  }
  public watchConstruction(gx: number, gz: number): void {
    if (this.cameraMode === "walk" || this.following || this.activePointers.size) return;
    const [x, z] = gridToWorldCenter(gx, gz);
    this.constructionTarget = new THREE.Vector3(x, .6, z);
  }
  public stopWatchingConstruction(): void {
    this.constructionTarget = undefined;
  }
  public focusElement(elementId: string, pulse = false): void {
    this.notePhoneInput();
    this.stopWatchingConstruction();
    this.followService();
    const el = this.gameState.elements.find((e) => e.id === elementId);
    if (!el) return;
    const entry = this.placedEntries.get(el.id);
    const [wx, wz] = this.gameState.mobility?.voyages[el.id] && entry
      ? [entry.group.position.x, entry.group.position.z]
      : gridToWorldCenter(el.gx, el.gz, el.spanX, el.spanZ);
    const tower = namedTowerDimensions(el.defId);
    const topY = entry?.topY ?? (tower ? namedTowerSummit(el.defId, el.level) * VOXEL_SIZE : 2.5);
    const lookY = Math.min(8, Math.max(0.6, topY * 0.35));

    if (this.cameraMode === "walk") {
      this.walkPos.set(wx, 2.3, wz + Math.max(6, el.spanZ * 4));
      this.walkYaw = Math.PI;
      this.walkPitch = -0.06;
    } else {
      if (pulse || tower || el.defId === "mega_skyscraper") {
        // Frame the parcel and neighboring road tiles even in a narrow portrait viewport.
        const parcelAndRoads = (Math.hypot(el.spanX, el.spanZ) + 3) * TILE_SIZE;
        const viewportSpan = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * Math.min(1, this.camera.aspect);
        this.target.set(wx, (entry?.baseY ?? 0) + Math.max(0.6, topY * 0.4), wz);
        this.spherical.radius = parcelAndRoads / viewportSpan + topY * 1.4;
      } else {
        this.target.set(wx, lookY, wz);
        this.spherical.radius = Math.max(9.5, Math.min(28, topY * 2.1 + el.spanX * 4.5));
      }
      this.spherical.phi = 1.02;
    }
    this.updateCameraTransform();
    if (pulse) {
      const startedAt = performance.now();
      this.buildingPulseTarget = { id: elementId, startedAt };
      this.updateBuildingPulse(startedAt);
    }
  }

  private updateBuildingPulse(now: number): void {
    const target = this.buildingPulseTarget;
    if (!target) return;
    const entry = this.placedEntries.get(target.id);
    const elapsed = now - target.startedAt;
    if (!entry || elapsed >= 2400) {
      this.buildingPulse.visible = false;
      this.buildingPulseTarget = undefined;
      return;
    }
    const progress = (elapsed % 1200) / 1200;
    const spread = 1 + progress * 0.15;
    const footprint = TILE_SIZE * spread / Math.SQRT2;
    this.buildingPulse.visible = true;
    this.buildingPulse.position.set(entry.wx, entry.baseY + 0.35 + entry.topY * progress, entry.wz);
    this.buildingPulse.scale.set(entry.spanX * footprint + 0.25, 1, entry.spanZ * footprint + 0.25);
    this.buildingPulse.material.opacity = 0.9 * (1 - progress);
  }

  /** Draw the tiles a sculpting gesture has just changed, straight from its working ground. */
  public previewSculpt(session: SculptSession, dirty: readonly SculptTile[]): void {
    if (this.heldSculptPreview && this.sculptSession !== session) this.endSculptPreview();
    this.sculptSession = session;
    this.engineering.previewSculpt(session, dirty);
    for (const tile of dirty) {
      const element = this.renderLayout.occupancy.get(tile.key);
      const def = element && ELEMENT_BY_ID[element.defId];
      if (!element || !def?.passiveNature || def.isWaterFeature || element.sculptsTerrain) continue;
      const entry = this.placedEntries.get(element.id);
      if (!entry) continue;
      const [vx, vz] = worldToVoxel(entry.wx, entry.wz);
      const saved = sampleTerrainAt(this.gameState, entry.wx, entry.wz);
      const surface = Math.max(saved.elevation, saved.depth ? saved.waterLevel : -Infinity);
      const offset = session.surfaceAt(vx, vz) - surface;
      const previous = this.sculptNatureOffsets.get(element.id) ?? 0;
      this.sculptNatureOffsets.set(element.id, offset);
      entry.group.position.y += offset - previous;
      entry.group.updateMatrix();
      this.placedGroup.refreshParcel(entry.group);
    }
    this.refreshSculptPointer();
  }
  /** Keep an accepted gesture visible until its saved surface replaces it. */
  public endSculptPreview(holdForCommit = false, session?: SculptSession): void {
    if (session && session !== this.sculptSession) return;
    this.heldSculptPreview = holdForCommit && Boolean(this.sculptSession);
    this.engineering.endSculptPreview(this.heldSculptPreview);
    if (this.heldSculptPreview) return;
    this.sculptSession = null;
    for (const [id, offset] of this.sculptNatureOffsets) {
      const entry = this.placedEntries.get(id);
      if (!entry) continue;
      entry.group.position.y -= offset;
      entry.group.updateMatrix();
      this.placedGroup.refreshParcel(entry.group);
    }
    this.sculptNatureOffsets.clear();
    this.refreshSculptPointer();
  }
  public previewOutdoors(stroke: OutdoorStroke, dirty: readonly string[]): void {
    this.outdoors.preview(stroke.tiles, dirty);
  }
  public endOutdoorPreview(): void {
    this.outdoors.endPreview();
  }
  /** Outline a set of tiles, such as a selected aqueduct run. */
  private waterRoutePreview?: THREE.LineSegments<THREE.BufferGeometry,THREE.LineBasicMaterial>;
  public setWaterRoutePreview(route: readonly [number,number][] | null, blocker?: [number,number]): void {
    if(this.waterRoutePreview){
      this.waterRoutePreview.removeFromParent();
      this.waterRoutePreview.geometry.dispose();
      this.waterRoutePreview.material.dispose();
      this.waterRoutePreview=undefined;
    }
    if(!route?.length && !blocker)return;
    const positions:number[]=[];
    const point=([gx,gz]:readonly [number,number])=>[(gx+.5)*TILE_SIZE,
      getTerrainCell(this.gameState,gx,gz).waterLevel+.30,(gz+.5)*TILE_SIZE];
    for(let n=1;n<(route?.length??0);n++){
      const a=point(route![n-1]),b=point(route![n]);
      if(Math.hypot(a[0]-b[0],a[2]-b[2])>7)continue;
      positions.push(...a,...b);
      if(n%4===0){
        const dx=(b[0]-a[0])*.22,dz=(b[2]-a[2])*.22;
        positions.push(b[0]-dx+dz,b[1],b[2]-dz-dx,...b,b[0]-dx-dz,b[1],b[2]-dz+dx,...b);
      }
    }
    if(blocker){
      const [x,y,z]=point(blocker);
      positions.push(x-1,y,z-1,x+1,y,z+1,x-1,y,z+1,x+1,y,z-1);
    }
    const lines=new THREE.BufferGeometry();
    lines.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    this.waterRoutePreview=new THREE.LineSegments(lines,new THREE.LineBasicMaterial({color:blocker?0xee7956:0x8bfff0,depthTest:false}));
    this.waterRoutePreview.renderOrder=25;
    this.scene.add(this.waterRoutePreview);
  }

  public setHighlightTiles(keys: string[]): void {
    this.highlightKeys = keys;
    this.updateHoverOverlay();
  }
  public setInfrastructureTool(tool:InfrastructureTool|null):void{
    this.cancelSculptGesture();
    this.liveAqueductDraft = null;
    if (tool?.kind !== "aqueduct") this.aqueductAnchor = null;
    else if (this.worksTool?.kind !== "aqueduct" || tool.aqueductAnchor !== this.worksTool.aqueductAnchor)
      this.aqueductAnchor = tool.aqueductAnchor ?? null;
    this.worksTool=tool;this.worksStroke=[];this.worksAnchor=null;this.updateHoverOverlay();
  }

  public setPendingAqueductDraft(draft: AqueductMapDraft | null): void {
    if (this.pendingAqueductDraft === draft) return;
    if (!draft && this.pendingAqueductDraft) this.hoverGrid = null;
    if (draft && this.shownAqueductDraft?.plan === draft.plan) this.shownAqueductDraft = draft;
    this.pendingAqueductDraft = draft;
    this.updateHoverOverlay();
  }

  public setBrush(brush: BuildBrush): void {
    this.notePhoneInput();
    this.brush = brush;
    this.ghostKey = ""; // force ghost refresh
    if (brush.kind !== "place") {
      this.networkStroke = [];
      this.pendingNetworkStroke = null;
      this.rebuildNetworkStrokePreview();
    }
    this.updateHoverOverlay();
    if (brush.kind === "place" && brush.defId) {
      const [spanX, spanZ] = ELEMENT_BY_ID[brush.defId]?.baseSpan ?? [1, 1];
      this.prewarmArt(brush.defId, brush.level, Math.max(0, brush.variantMode), spanX, spanZ);
    }
  }

  public setPendingNetworkStroke(stroke: PendingNetworkStroke | null): void {
    if (stroke === this.pendingNetworkStroke) return;
    this.pendingNetworkStroke = stroke;
    if (!stroke) {
      this.networkStroke = [];
    }
    this.rebuildNetworkStrokePreview();
    this.updateHoverOverlay();
  }

  public setHasPendingBridgeConfirm(
    active: boolean,
    pending?: { tool: InfrastructureTool; points: GridPoint[] } | null,
  ): void {
    this.hasPendingBridgeConfirm = active;
    this.pendingBridgeStroke = active && pending ? pending : null;
    this.updateHoverOverlay();
  }

  public setBulkSelect(active: boolean, filter: BulkSelectFilter = "all"): void {
    const changed = this.bulkSelectMode !== active || this.bulkSelectFilter !== filter;
    this.bulkSelectMode = active;
    this.bulkSelectFilter = filter;
    if (!active) {
      this.bulkStrokeIds.clear();
      this.bulkAqueductStroke = false;
      this.bulkLastGrid = null;
      this.bulkHasDragged = false;
    }
    if (changed) {
      this.rebuildSelectionAndRadiusOverlays();
      this.updateHoverOverlay();
    }
  }

  public setQuickBuildTile(pt: GridPoint | null): void {
    const changed =
      (this.quickBuildTile?.gx ?? null) !== (pt?.gx ?? null) ||
      (this.quickBuildTile?.gz ?? null) !== (pt?.gz ?? null);
    this.quickBuildTile = pt ? { gx: pt.gx, gz: pt.gz } : null;
    if (changed) {
      this.rebuildSelectionAndRadiusOverlays();
    }
  }

  public rotateCameraBy(deltaTheta: number): void {
    if (this.cameraMode === "walk") {
      this.walkYaw += deltaTheta;
    } else {
      this.spherical.theta += deltaTheta;
    }
    this.updateCameraTransform();
  }

  public setAutoSpin(enabled: boolean): void {
    this.autoSpin360 = enabled;
  }

  public setSelectionRingObserver(cb: ((pos: SelectionRingProjection | null) => void) | null): void {
    this.selectionRingObserver = cb;
    this.lastRingProjectionKey = "";
    this.projectSelectionRing();
  }

  public setCustomRingTarget(box: SelectionRingBox | null): void {
    this.customRingTarget = box;
    this.lastRingProjectionKey = "";
    this.projectSelectionRing();
  }

  public setNetworkStrokeRingTarget(stroke: PendingNetworkStroke): void {
    this.setCustomRingTarget(networkStrokeRingBox(stroke.plan, piece => {
      const [x, z] = gridToWorldCenter(piece.gx, piece.gz, piece.spanX, piece.spanZ);
      const ground = this.getGroundElevationForElement(piece.def, x, z) + VOXEL_SIZE;
      const mask = this.networkPreviewTiles.get(tileKey(piece.gx, piece.gz))?.mask ?? 0;
      const profile = networkRoadProfile(piece.def.id, mask);
      return ground + (profile?.heights[8 * 16 + 8] ?? 0) * VOXEL_SIZE;
    }));
  }

  /** Screen position of a tile marker, with an optional elevation for raised works. */
  public projectSharedTile(gx: number, gz: number, height?: number) {
    if (height === undefined) {
      const cell = getTerrainCell(this.gameState, gx, gz);
      height = Math.max(cell.elevation, cell.waterLevel ?? SEA) + 0.65;
    }
    const point = this.projVec.set((gx + 0.5) * TILE_SIZE, height, (gz + 0.5) * TILE_SIZE).project(this.camera);
    if (Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return null;
    return { x: (point.x + 1) * this.canvas.clientWidth / 2, y: (1 - point.y) * this.canvas.clientHeight / 2 };
  }

  private projectSelectionRing(): void {
    if (!this.selectionRingObserver) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let hasTarget = false;

    if (this.customRingTarget) {
      const box = this.customRingTarget;
      minX = box.gx * TILE_SIZE;
      maxX = (box.gx + box.spanX) * TILE_SIZE;
      minZ = box.gz * TILE_SIZE;
      maxZ = (box.gz + box.spanZ) * TILE_SIZE;
      minY = box.baseY ?? 0;
      maxY = minY + Math.max(1.2, box.topY ?? 2.4);
      hasTarget = true;
    } else {
      for (const id of this.selectedIds) {
        const el = this.sceneSites.get(id);
        if (!el) continue;
        const entry = this.placedEntries.get(id);
        const bounds = this.projectedSelectionBounds;
        if (entry?.modelBounds) {
          bounds.copy(entry.modelBounds).applyMatrix4(entry.group.matrix);
        } else {
          const deck = this.selectionDeck(el);
          const rect = roadBounds(el);
          const y = deck?.y ?? entry?.baseY ?? 0;
          bounds.min.set(rect.minX * TILE_SIZE, y, rect.minZ * TILE_SIZE);
          bounds.max.set(rect.maxX * TILE_SIZE, y + .18, rect.maxZ * TILE_SIZE);
          if (deck) {
            const [x, z] = gridToWorldCenter(el.gx, el.gz, el.spanX, el.spanZ);
            bounds.min.set(x - deck.width / 2, y - .08, z - deck.depth / 2);
            bounds.max.set(x + deck.width / 2, y + .08, z + deck.depth / 2);
          }
        }
        minX = Math.min(minX, bounds.min.x);
        maxX = Math.max(maxX, bounds.max.x);
        minZ = Math.min(minZ, bounds.min.z);
        maxZ = Math.max(maxZ, bounds.max.z);
        minY = Math.min(minY, bounds.min.y);
        maxY = Math.max(maxY, bounds.max.y);
        hasTarget = true;
      }
    }

    if (!hasTarget) {
      if (this.lastRingProjectionKey !== "none") {
        this.lastRingProjectionKey = "none";
        this.selectionRingObserver(null);
      }
      return;
    }

    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const cxW = (minX + maxX) * 0.5;
    const cyW = (minY + maxY) * 0.5;
    const czW = (minZ + maxZ) * 0.5;

    this.projVec.set(cxW, cyW, czW).project(this.camera);
    const inFront = this.projVec.z >= -1 && this.projVec.z <= 1;
    const centerX = (this.projVec.x * 0.5 + 0.5) * w;
    const centerY = (-this.projVec.y * 0.5 + 0.5) * h;

    let maxCornerDist = 0;
    const xs = [minX, maxX];
    const ys = [minY, maxY];
    const zs = [minZ, maxZ];
    for (const x of xs) {
      for (const y of ys) {
        for (const z of zs) {
          this.projVec.set(x, y, z).project(this.camera);
          const sx = (this.projVec.x * 0.5 + 0.5) * w;
          const sy = (-this.projVec.y * 0.5 + 0.5) * h;
          const d = Math.hypot(sx - centerX, sy - centerY);
          if (d > maxCornerDist) maxCornerDist = d;
        }
      }
    }

    const maxAllowedRadius = Math.max(66, Math.min(w, h) * 0.34);
    const radiusPx = THREE.MathUtils.clamp(Math.round(maxCornerDist * 0.8 + 30), 66, Math.min(132, maxAllowedRadius));
    const padX = Math.min(w * 0.45, radiusPx + 28);
    const padY = Math.min(h * 0.45, radiusPx + 28);
    const x = Math.round(THREE.MathUtils.clamp(centerX, padX, w - padX));
    const y = Math.round(THREE.MathUtils.clamp(centerY, padY, h - padY));
    const visible = inFront && centerX > -180 && centerX < w + 180 && centerY > -180 && centerY < h + 180;

    const key = `${x},${y},${radiusPx},${visible ? 1 : 0}`;
    if (key !== this.lastRingProjectionKey) {
      this.lastRingProjectionKey = key;
      this.selectionRingObserver({ x, y, radiusPx, visible });
    }
  }

  public setHeatmap(kind: HeatmapKind): void {
    this.activeHeatmap = kind;
    this.heatmapKey = "";
    this.rebuildHeatmapOverlay();
  }

  public setSelectionFilter(filter: SelectionFilter): void {
    if (this.selectionFilter === filter) return;
    this.selectionFilter = filter;
    for (const el of this.gameState.elements) {
      const entry = this.placedEntries.get(el.id);
      if (entry) {
        this.applySelectionFilterToEntry(entry, el);
      }
    }
  }

  private applySelectionFilterToEntry(entry: PlacedRenderEntry, el: PlacedElement): void {
    const def = ELEMENT_BY_ID[el.defId];
    const visibleMatch = !def || matchesSelectionFilter(def, this.selectionFilter);
    if (entry.matchesFilter !== visibleMatch) {
      entry.matchesFilter = visibleMatch;
      const mat = visibleMatch ? getPixelVoxelMaterial() : getDimmedVoxelMaterial();
      entry.group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.userData?.isVoxelMesh) child.material = mat;
      });
    }
    if (entry.disrepairBadge) {
      const status = maintenanceStatus(this.gameState, el);
      entry.disrepairBadge.visible = visibleMatch && (el.disrepair || status === "soon" || status === "due");
    }
    if (entry.disconnectBadge) {
      entry.disconnectBadge.visible =
        visibleMatch &&
        this.gameState.mode !== "god" &&
        Boolean(def) &&
        !def!.isNetwork &&
        !def!.passiveNature &&
        def!.domain === "land" &&
        !el.connected;
    }
    const group = entry.group;
    const dynamic = group.userData.rotorList?.length || group.userData.defenseDisplay || group.userData.bobOnWater ||
      this.gameState.mobility?.voyages[el.id] || el.animProgress > .001 ||
      group.scale.x !== 1 || group.scale.y !== 1 || group.position.y !== entry.baseY ||
      entry.disrepairBadge?.visible || entry.disconnectBadge?.visible;
    if (dynamic) {
      this.placedGroup.animated.set(el.id, {el, entry});
    } else {
      this.placedGroup.animated.delete(el.id);
      if (group.matrixWorldNeedsUpdate) group.updateMatrixWorld();
    }
    this.placedGroup.refreshParcel(group, Boolean(dynamic));
  }

  private clearGeography(){
    this.coastlineWorker.reset();
    this.pendingCoastalState = undefined;
    const materials = new Set<THREE.Material>();
    this.islandGroup.traverse(o=>{
      if(o instanceof THREE.Mesh||o instanceof THREE.LineSegments){
        o.geometry.dispose();
        for (const material of Array.isArray(o.material) ? o.material : [o.material]) materials.add(material);
      }
    });
    for (const material of materials) material.dispose();
    this.islandGroup.clear();
    this.coastlineTexture?.dispose();
    this.beachSurfTexture?.dispose();
  }
  private appearanceEra: EraKey = "original";
  private readonly reduceMotion = typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : undefined;
  public setAppearanceEra(era: EraKey): void {
    if (era === this.appearanceEra) return;
    this.appearanceEra = era;
    this.ghostKey = "";
    this.mobilityVisuals.setAppearanceEra(era);
    for (const car of this.trafficAgents) car.mesh.geometry = getVehicleGeometry(car.kind, car.id % 8, era);
    this.syncState(this.gameState, this.selectedIds);
    this.setBrush(this.brush);
  }
  public syncState(state: GameState, selectedIds: string[]): void {
    if (this.disposed || this.graphicsFailed) return;
    this.pendingSceneState = { state, selectedIds };
    if (this.contextLost || this.renderer.getContext().isContextLost()) {
      this.pauseForContextLoss();
      return;
    }
    this.scheduleInteractionFrame();
  }

  public setSelection(ids: string[]): void {
    const changed = ids.length !== this.selectedIds.length || ids.some((id, index) => id !== this.selectedIds[index]);
    this.selectedIds = ids;
    if (this.pendingSceneState) this.pendingSceneState.selectedIds = ids;
    if (this.graphicsPaused || !changed) return;
    this.notePhoneInput();
    this.rebuildSelectionAndRadiusOverlays();
    this.projectSelectionRing();
    const site = ids.length === 1 ? this.sceneSites.get(ids[0]) : undefined;
    if (site) {
      const rotated = site.rotation % 2 !== 0;
      this.prewarmArt(site.defId, site.level, site.variant, rotated ? site.spanZ : site.spanX, rotated ? site.spanX : site.spanZ);
    }
  }

  private warmArtGeneration = 0;

  private prewarmArt(defId: string, level: number, variant: number, spanX: number, spanZ: number): void {
    const generation = ++this.warmArtGeneration;
    const era = this.appearanceEra;
    const warm = () => {
      if (this.disposed || this.warmArtGeneration !== generation || this.appearanceEra !== era ||
          this.activePointers.size || this.parcelRequests.size >= 6) return;
      const otherStyle = (variant + 1) % Math.max(1, styleCount(defId));
      const builds = [[level, variant], [Math.min(getMaxElementLevel(defId), level + 1), variant], [level, otherStyle]];
      for (const [lv, style] of builds) void requestElementAsset(defId, lv, style, spanX, spanZ, 0, { era },
        { priority: "background" }).catch(() => undefined);
    };
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(warm);
    else window.setTimeout(warm, 75);
  }

  public isSceneSettled(): boolean {
    const pendingIsland = this.pendingSceneState?.state.islandId;
    return (!pendingIsland || pendingIsland === this.gameState.islandId) &&
      !this.dirtyParcelIds.size && !this.urgentParcelIds.size && !this.parcelRequests.size &&
      this.placedEntries.size === this.renderLayout.parcels.size && !this.farmsDirty && this.isTerrainPresentationSettled();
  }

  public isTerrainPresentationSettled(): boolean {
    return !this.pendingCoastalState && !this.pendingOutdoorChange && this.engineering.isTerrainSettled();
  }

  private applyCoastalTextures(state: GameState, pixels?: { coast: Uint8Array; surf: Uint8Array }): void {
    if (!this.coastlineTexture || !this.naturalCoastline) return;
    this.coastlineTexture.image.data = pixels?.coast ?? editedCoastline(state, this.naturalCoastline, this.naturalTide);
    this.coastlineTexture.needsUpdate = true;
    if (this.beachSurfTexture) {
      if (pixels) this.beachSurfTexture.image.data = pixels.surf;
      else beachSurfMask(state, this.beachSurfTexture.image.data as Uint8Array);
      this.beachSurfTexture.needsUpdate = true;
    }
  }

  private processTerrainPresentation(): void {
    const coast = this.pendingCoastalState;
    if (coast?.background && !coast.pixels) coast.pixels = this.coastlineWorker.take();
    const ready = !coast?.background || Boolean(coast.pixels) || this.coastlineWorker.failed;
    const terrainPending = !this.engineering.isTerrainSettled();
    if (terrainPending) this.engineering.processTerrainWork(ready);
    if (!this.engineering.isTerrainSettled()) {
      this.scheduleInteractionFrame();
      return;
    }
    if (!ready) return;
    if (coast) {
      this.applyCoastalTextures(coast.state, coast.pixels);
      this.pendingCoastalState = undefined;
    }
    if (this.pendingOutdoorChange) {
      this.outdoors.sync(this.gameState, this.renderLayout.occupancy, this.coastalStamp, this.appearanceEra, this.pendingOutdoorChange);
      this.pendingOutdoorChange = undefined;
    }
    if (this.heldSculptPreview) this.endSculptPreview();
    if (terrainPending) this.shadowDirty = true;
  }

  public getPerformanceMetrics() {
    return {
      softwareGL: this.isSoftwareGl,
      phoneGraphics: this.phoneGraphics,
      pixelRatio: this.renderer.getPixelRatio(),
      render: { ...this.renderer.info.render },
      memory: { ...this.renderer.info.memory },
      sceneSyncMs: this.sceneSyncMs,
      shadowRefreshes: this.shadowRefreshes,
      shaderPrograms: this.renderer.info.programs?.length ?? 0,
      newAssetBytesLastFrame: this.graphicsFrameBytes,
      installedParcels: this.placedEntries.size,
      layoutParcels: this.renderLayout.parcels.size,
      pendingAssets: this.dirtyParcelIds.size + this.urgentParcelIds.size + this.parcelRequests.size,
      assetCache: voxelMeshStats(),
      parcelGpu: this.parcelGpu?.stats(),
      parcels: this.placedGroup.getDiagnostics(),
    };
  }

  private syncScene(state: GameState, selectedIds: string[]): void {
    const before = this.renderState;
    const reset = !before || state.islandId !== before.islandId;
    const eraChanged = this.renderEra !== this.appearanceEra;
    const selectionChanged = this.selectedIds !== selectedIds;
    if (reset && before) {
      this.cancelSculptGesture();
      this.endSculptPreview();
      this.coastlineWorker.reset();
      this.pendingCoastalState = undefined;
      this.pendingOutdoorChange = undefined;
      this.dirtyParcelIds.clear();
      this.urgentParcelIds.clear();
      for (const id of this.parcelRequests.keys()) this.cancelParcelRequest(id);
      for (const id of this.placedEntries.keys()) this.removeParcel(id, false);
      this.clearNetworkStrokePreview();
      this.sceneSites.clear();
      this.burningSites.clear();
      this.farmSites.clear();
      this.discardPreviewAsset("hover");
      this.ghostKey = "";
      this.liftCount = 0;
    }
    this.gameState = this.renderState = state;
    this.renderEra = this.appearanceEra;
    this.selectedIds = selectedIds;
    this.defenseClock.sync(state.activePlaySec, state.activeAttack, this.elapsed);
    const deferTerrain = !reset && before?.terrainVersion === state.terrainVersion;
    if (this.renderedGeography !== (state.terrainVersion ?? 1)) {
      this.clearGeography();
      this.buildIslandAndOcean();
    }

    const coastalStamp = [state.islandId, state.terrainVersion ?? 1,
      state.infrastructure?.coastlineStamp ?? state.infrastructure?.stamp ?? state.infrastructure?.revision ?? 0].join("/");
    const coastChanged = coastalStamp !== this.coastalStamp;
    if (coastChanged) {
      this.coastalStamp = coastalStamp;
      const background = deferTerrain && !this.coastlineWorker.failed && Boolean(this.naturalCoastline && this.naturalTide);
      this.pendingCoastalState = { state, background };
      if (background) this.coastlineWorker.enqueue(state, this.naturalCoastline!, this.naturalTide!);
    }

    const delta = before && !reset ? islandEditDelta(state, before) : undefined;
    this.renderLayout.update(state, this.parcelGround, delta);
    const layout = this.renderLayout.changes;
    if (reset || eraChanged || before?.infrastructure !== state.infrastructure || layout.terrainChanged || this.heldSculptPreview) {
      this.engineering.sync(state, this.appearanceEra, deferTerrain);
    }
    if (reset || eraChanged || layout.full || layout.dirtyTiles.size || before?.infrastructure !== state.infrastructure || coastChanged) {
      const change = this.pendingOutdoorChange ??= { full: false, dirtyTiles: new Set() };
      change.full ||= layout.full;
      for (const tile of layout.dirtyTiles) change.dirtyTiles.add(tile);
    }

    let travelChanged = reset || layout.full;
    let trafficChanged = travelChanged;
    const topology = new Set([...layout.layoutIds, ...layout.assetIds]);
    const badgesChanged = before?.mode !== state.mode || before?.currentStage !== state.currentStage;
    // Local edits carry explicit sites. Compare snapshots after a load or a skipped revision.
    const changes = delta && !delta.global && !layout.full ? [...delta.added, ...delta.changed] : state.elements;
    const removed = layout.removed;
    for (const id of removed) {
      travelChanged = trafficChanged = true;
      if (this.sceneSites.get(id)?.defId === "canal_boat_lift") this.liftCount--;
      this.sceneSites.delete(id);
      this.burningSites.delete(id);
      this.removeParcel(id, !reset && Boolean(state.activeAttack));
    }
    const movedVoyages = before?.mobility?.voyages !== state.mobility?.voyages;
    for (const el of changes) {
      const prior = this.sceneSites.get(el.id);
      this.sceneSites.set(el.id, el);
      if (el.onFire) this.burningSites.add(el.id);
      else this.burningSites.delete(el.id);
      if (!prior) {
        if (el.defId === "canal_boat_lift") this.liftCount++;
        travelChanged = true;
      } else if (prior.defId !== el.defId) {
        if (prior.defId === "canal_boat_lift") this.liftCount--;
        if (el.defId === "canal_boat_lift") this.liftCount++;
      }
      if (!travelChanged && prior !== el && prior && !sameTravelSite(prior, el)) travelChanged = true;
      if (prior?.connected !== el.connected) trafficChanged = true;
      const entry = this.placedEntries.get(el.id);
      if (entry && (badgesChanged || prior?.animProgress !== el.animProgress || prior?.animKind !== el.animKind ||
          prior?.onFire !== el.onFire || prior?.connected !== el.connected || prior?.disrepair !== el.disrepair ||
          (prior?.maintTimerSec !== el.maintTimerSec && maintenanceStatus(before ?? state, prior ?? el) !== maintenanceStatus(state, el)))) {
        this.updateParcelStatus(el, entry);
        if (this.appearanceEra !== "original") topology.add(el.id);
      }
      if (!entry && !prior) topology.add(el.id);
    }
    if (movedVoyages) {
      for (const id of new Set([...Object.keys(before?.mobility?.voyages ?? {}), ...Object.keys(state.mobility?.voyages ?? {})])) {
        if (Boolean(before?.mobility?.voyages[id]) !== Boolean(state.mobility?.voyages[id])) topology.add(id);
      }
    }
    const travelWorldKey = travelWorldSignature(state, this.liftCount > 0);
    if (travelWorldKey !== this.travelWorldKey) travelChanged = true;
    if (travelChanged) {
      this.travelWorldKey = travelWorldKey;
      this.travelKey = travelSignature(state);
    }
    const showTravel = Boolean(state.mobility || state.projectOps?.calls.length || state.crimeIncidents.some(i => i.policeOriginId));
    if (showTravel && (travelChanged || !this.activeTravel)) this.activeTravel = getTravelNetwork(state, this.travelKey);
    else if (!showTravel) this.activeTravel = undefined;
    if (travelChanged || trafficChanged) this.refreshNetworkCache(this.travelKey);

    const priorActivity = this.activeEraSites;
    let eraActivityChanged = false;
    if (this.appearanceEra !== "original") {
      const arrivals = (state.mobility?.lines ?? []).filter(line => line.enabled && line.at && line.dwell > 0 && !line.blocked)
        .map(line => [line.id, line.at, line.mode, line.rail?.service, line.rail?.contract?.sink,
          line.rail?.contract?.drop, Boolean(line.rail?.contract?.unloadedHere)].join(":"))
        .join("|");
      eraActivityChanged = eraChanged || reset || layout.topologyChanged || layout.networkChanged || travelChanged ||
        arrivals !== this.eraArrivalKey || before?.weather !== state.weather ||
        before?.infrastructure?.storage !== state.infrastructure?.storage ||
        Boolean(before?.metrics.powerSupply) !== Boolean(state.metrics.powerSupply);
      if (eraActivityChanged) this.activeEraSites = eraActiveSites(state);
      this.eraArrivalKey = arrivals;
    }
    const eraStageChanged = this.appearanceEra !== "original" && before?.currentStage !== state.currentStage;
    if (eraChanged || layout.full || eraActivityChanged || eraStageChanged) {
      for (const site of state.elements) {
        if (layout.full || eraChanged) {
          topology.add(site.id);
          continue;
        }
        const spec = eraElementSpec(site.defId, this.appearanceEra);
        if (!spec) continue;
        if ((eraStageChanged && (spec.family === "market" || spec.family === "station")) ||
            (eraActivityChanged && this.activeEraSites && (!priorActivity || !before ||
              presentationActivity(before, site, spec.family, priorActivity) !==
              presentationActivity(state, site, spec.family, this.activeEraSites)))) topology.add(site.id);
      }
    }

    for (const id of topology) {
      this.cancelParcelRequest(id);
      if (layout.full || reset || eraChanged) this.dirtyParcelIds.add(id);
      else this.urgentParcelIds.add(id);
    }
    if (!layout.full && !reset) {
      for (const el of delta?.added ?? []) this.showPendingParcelOutline(el.id);
    }
    if (selectionChanged || reset || this.selectedIds.some(id => topology.has(id) || removed.has(id))) this.outlinesDirty = true;
    if (layout.topologyChanged || layout.terrainChanged || layout.networkChanged || eraChanged ||
        (this.hoverGrid && this.brush.kind !== "none" && Math.floor(before?.money ?? -1) !== Math.floor(state.money))) this.updateHoverOverlay();
    if (this.activeHeatmap !== "none") this.rebuildHeatmapOverlay(this.travelKey);
    if (state.crimeIncidents.length || before?.crimeIncidents.length) this.syncCrimeVisuals();
    if (state.activeAttack || before?.activeAttack) this.syncAttackVisuals();
  }

  private readonly parcelGround = (def: CivElementDef, x: number, z: number) => this.getGroundElevationForElement(def, x, z);

  private showPendingParcelOutline(id: string): void {
    if (this.pendingParcelOutlines.has(id) || this.pendingParcelOutlines.size >= 48) return;
    const el = this.sceneSites.get(id), parcel = this.renderLayout.parcels.get(id);
    if (!el || !parcel) return;
    const line = new THREE.LineSegments(this.flatCursorEdges, this.cursorOutline.material);
    line.scale.set(el.spanX * TILE_SIZE, .25, el.spanZ * TILE_SIZE);
    line.position.set(parcel.wx, parcel.baseY + VOXEL_SIZE + .06, parcel.wz);
    this.overlayGroup.add(line);
    this.pendingParcelOutlines.set(id, line);
  }

  private removePendingParcelOutline(id: string): void {
    this.pendingParcelOutlines.get(id)?.removeFromParent();
    this.pendingParcelOutlines.delete(id);
  }

  private cancelParcelRequest(id: string): void {
    const request = this.parcelRequests.get(id);
    if (!request) return;
    this.parcelRequests.delete(id);
    request.controller.abort();
    request.ready?.release();
  }

  private removeParcel(id: string, destroyed: boolean): void {
    this.cancelParcelRequest(id);
    this.removePendingParcelOutline(id);
    this.dirtyParcelIds.delete(id);
    this.urgentParcelIds.delete(id);
    const entry = this.placedEntries.get(id);
    if (!entry) return;
    if (destroyed && entry.isBuilding) this.spawnDestructionVfx(entry, false);
    this.placedGroup.removeParcel(entry.group);
    releaseParcelGeometry(entry.group);
    this.placedEntries.delete(id);
    this.placedGroup.animated.delete(id);
    if (this.smokeEntries.delete(id)) this.smokeDirty = true;
    if (this.beaconEntries.delete(id)) this.beaconsDirty = true;
    if (this.farmSites.delete(id)) this.farmsDirty = true;
    this.shadowDirty = true;
  }

  private updateParcelStatus(el: PlacedElement, entry: PlacedRenderEntry): void {
    if (entry.sampledProgress !== el.animProgress) {
      entry.sampledProgress = el.animProgress;
      entry.progressAt = this.elapsed;
    }
    if (entry.group.userData.smokePoints?.length) {
      const active = el.connected && !el.disrepair;
      if (active !== entry.smokeActive) {
        entry.smokeActive = active;
        this.smokeDirty = true;
      }
    }
    if (entry.group.userData.blinkers?.length && entry.sampledProgress) this.beaconsDirty = true;
    this.applySelectionFilterToEntry(entry, el);
  }

  private prepareParcel(id: string, interactive: boolean): void {
    const state = this.gameState, el = this.sceneSites.get(id), parcel = this.renderLayout.parcels.get(id);
    const def = el && ELEMENT_BY_ID[el.defId];
    if (!el || !def || !parcel) return;
    const { localSpanX, localSpanZ, connMask, worldSculpted, edges, soils, corridor, roadGrade,
      roadAprons, footbridge, contact, gate, wx, wz, baseY } = parcel;
    const lighting = el.exteriorLighting ?? "auto";
    const spec = eraElementSpec(el.defId, this.appearanceEra);
    const eraActivity = spec && this.activeEraSites ? presentationActivity(state, el, spec.family, this.activeEraSites) : "idle";
    const marker = spec && (spec.family === "market" || spec.family === "station")
      ? eraStageTreatment(this.appearanceEra, state.currentStage) : undefined;
    const shoreProps = worldSculpted && isBeachParcel(el.defId);
    const key = [shoreProps || el.wallSegment || gate ? this.coastalStamp : "", this.appearanceEra, eraActivity,
      marker?.level ?? "", parcel.key, el.level, el.variant, el.christmasDecorated, lighting].join("|");
    const entry = this.placedEntries.get(id);
    if (entry && !state.mobility?.voyages[id]) {
      const group = entry.group;
      const angle = def.isNetwork || el.wallSegment ? 0 : (el.rotation * Math.PI) / 2;
      const moved = group.position.x !== wx || group.position.z !== wz || group.rotation.y !== angle || entry.baseY !== baseY;
      if (moved) {
        const heightChange = baseY - entry.baseY;
        const previewOffset = this.sculptNatureOffsets.get(id);
        if (this.heldSculptPreview && previewOffset !== undefined) this.sculptNatureOffsets.set(id, previewOffset - heightChange);
        else group.position.y += heightChange;
        group.position.set(wx, group.position.y, wz);
        group.rotation.y = angle;
        group.updateMatrix();
        entry.wx = wx;
        entry.wz = wz;
        entry.baseY = baseY;
        group.userData.baseY = baseY;
        this.shadowDirty = true;
        if (this.beaconEntries.has(id)) this.beaconsDirty = true;
        if (this.farmSites.has(id)) this.farmsDirty = true;
      }
      this.updateParcelStatus(el, entry);
    }
    if (entry?.key === key) return;
    const appearance = { edges, soils, lighting, corridor, worldSculpted, footbridge, christmasDecorated: el.christmasDecorated,
      era: this.appearanceEra, eraActivity, shoreSeaLevel: SEA - baseY,
      shoreHeight: shoreProps ? this.shorePropSurface(wx, wz, el.rotation, baseY, state) : undefined,
      outdoorGround: contact ? sampleOutdoorGround(state, wx, wz, el.rotation, baseY, contact) : undefined,
      wallGround: el.wallSegment ? greatWallGround(state, wx, wz, baseY) : undefined,
      ...roadGradeAppearance(state, wx, wz, roadGrade, undefined, roadAprons),
    };
    const controller = new AbortController();
    const request: ParcelAssetRequest = { key, controller, marker };
    const keep = (asset: BuiltVoxelAsset | undefined, gateAsset?: BuiltVoxelAsset) => {
      if (controller.signal.aborted || this.disposed || this.parcelRequests.get(id) !== request) return;
      if (!asset) this.parcelRequests.delete(id);
      else {
        const releaseBase = retainElementAsset(asset);
        const releaseGate = gateAsset && retainElementAsset(gateAsset);
        request.ready = { asset, gateAsset, release: () => { releaseBase(); releaseGate?.(); } };
      }
      this.scheduleInteractionFrame();
    };
    this.parcelRequests.set(id, request);
    const args = [el.defId, el.level, el.variant, localSpanX, localSpanZ, connMask, appearance] satisfies Required<Parameters<typeof peekElementAsset>>;
    const gateArgs = gate && this.wallGateArguments(gate, wx, wz, baseY, roadGrade);
    const cached = peekElementAsset(...args);
    const cachedGate = gateArgs && peekElementAsset(...gateArgs);
    if (cached && (!gateArgs || cachedGate)) {
      keep(cached, cachedGate);
      return;
    }
    const options = { signal: controller.signal, priority: interactive ? "interactive" : "background" } as const;
    const baseWork = cached ?? requestElementAsset(...args, options);
    const gateWork = cachedGate ?? (gateArgs ? requestElementAsset(...gateArgs, options) : undefined);
    void Promise.all([baseWork, gateWork]).then(([asset, gateAsset]) => keep(asset, gateAsset), (error: unknown) => {
      if (controller.signal.aborted || this.disposed) return;
      this.parcelRequests.delete(id);
      this.handleGraphicsError("building an island parcel", error);
    });
  }

  private processParcelWork(): void {
    if (!this.parcelRequests.size && !this.dirtyParcelIds.size && !this.urgentParcelIds.size) return;
    const deadline = performance.now() + 3;
    this.uploadFrustum.setFromProjectionMatrix(this.uploadMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    let installed = 0;
    for (const [id, request] of this.parcelRequests) {
      if (!request.ready) continue;
      const { asset, gateAsset } = request.ready;
      const el = this.sceneSites.get(id), parcel = this.renderLayout.parcels.get(id);
      if (el && parcel) {
        // Offscreen groups keep CPU geometry until a draw can see them. They do not consume this frame's upload budget.
        const radius = Math.hypot(el.spanX * TILE_SIZE, el.spanZ * TILE_SIZE, asset.topY) + TILE_SIZE;
        this.uploadBounds.set(this.uploadBounds.center.set(parcel.wx, parcel.baseY, parcel.wz), radius);
        if (this.uploadFrustum.intersectsSphere(this.uploadBounds) || this.gameState.mobility?.voyages[id]) {
          const bytes = (this.seenGpuAssets.has(asset) ? 0 : voxelAssetBytes(asset)) +
            (gateAsset && !this.seenGpuAssets.has(gateAsset) ? voxelAssetBytes(gateAsset) : 0);
          if (this.pendingUploadBytes && this.pendingUploadBytes + bytes > this.maxUploadBytes) continue;
          this.pendingUploadBytes += bytes;
          this.seenGpuAssets.add(asset);
          if (gateAsset) this.seenGpuAssets.add(gateAsset);
        }
      }
      this.parcelRequests.delete(id);
      try {
        if (el && parcel) this.installParcel(el, parcel, request.key, request.marker, asset, gateAsset);
      } finally {
        request.ready.release();
      }
      if (++installed >= 6 || performance.now() >= deadline) break;
    }
    while (this.parcelRequests.size < 10 && performance.now() < deadline) {
      const interactive = this.urgentParcelIds.size > 0;
      const queue = interactive ? this.urgentParcelIds : this.dirtyParcelIds;
      const id = queue.values().next().value;
      if (id === undefined) break;
      queue.delete(id);
      this.dirtyParcelIds.delete(id);
      this.prepareParcel(id, interactive);
    }
  }

  private installParcel(el: PlacedElement, parcel: RenderParcel, renderKey: string,
    marker: ReturnType<typeof eraStageTreatment> | undefined, asset: BuiltVoxelAsset, gateAsset?: BuiltVoxelAsset): void {
    const state = this.gameState, def = ELEMENT_BY_ID[el.defId];
    const { localSpanX, localSpanZ, worksSpan, terrainOverbuilt, wx, wz, baseY } = parcel;
    const prior = this.placedEntries.get(el.id);
    const wasAttackDowngrade = Boolean(prior && state.activeAttack && el.level < prior.lastLevel);
    const wasUpgradeOrMerge = !wasAttackDowngrade && (Boolean(prior) || el.animProgress > .5);
    if (prior) this.removeParcel(el.id, wasAttackDowngrade);
    this.removePendingParcelOutline(el.id);
    const group = buildPlacedGroupFromAsset(asset, false);
    if (gateAsset) group.add(buildPlacedGroupFromAsset(gateAsset, false));
    const deck = worksSpan && !worksSpan.run.startsWith("junction-") ? deckPose(worksSpan) : undefined;
    let modelBounds: THREE.Box3 | undefined;
    if (!terrainOverbuilt && !deck) {
      modelBounds = (gateAsset ? undefined : this.modelBounds.get(asset)) ?? visibleModelBounds(group);
      if (!gateAsset) this.modelBounds.set(asset, modelBounds);
      if (modelBounds.isEmpty()) modelBounds = undefined;
    }
    group.position.set(wx, baseY + (this.sculptNatureOffsets.get(el.id) ?? 0), wz);
    group.rotation.y = def.isNetwork || el.wallSegment ? 0 : (el.rotation * Math.PI) / 2;
    const voyage = state.mobility?.voyages[el.id];
    if (voyage) {
      const position = voyagePlacement(state, voyage.position, voyage.status === "Submerged", this.activeTravel);
      group.position.set(position.x, position.y, position.z);
      group.rotation.y = voyage.heading;
    }
    if (terrainOverbuilt || deck) group.traverse(o=>{if(o instanceof THREE.Mesh)o.visible=false;});
    if (deck && worksSpan) {
      const pick = new THREE.Mesh(this.unitCubeGeo, this.wrenchMat);
      pick.position.y = deck.y - baseY - .04;
      pick.scale.set(deck.width, .10, deck.depth);
      pick.rotation.set(deck.rotationX, 0, deck.rotationZ);
      pick.visible = false;
      pick.userData.crossingDeckPick = true;
      if (worksSpan.shape === "lift" && !worksSpan.end) {
        pick.raycast = (ray, hits) => {
          pick.position.y = surfaceTravelHeight(this.gameState, el.gx, el.gz, worksSpan.axis, .5) - baseY - .04;
          pick.updateWorldMatrix(true, false);
          THREE.Mesh.prototype.raycast.call(pick, ray, hits);
        };
      }
      group.add(pick);
    }
    group.userData.elementId = el.id;
    group.userData.baseY = baseY;
    if (marker) drawStageMarker(group, marker, localSpanX, localSpanZ);

    // Disrepair amber badge
    const disrepairBadge = new THREE.Mesh(this.unitCubeGeo, this.wrenchMat);
    disrepairBadge.scale.set(0.55, 0.55, 0.55);
    disrepairBadge.position.set(0, (asset.topY || 2.5) + 1.1, 0);
    disrepairBadge.visible = false;
    group.add(disrepairBadge);

    // Disconnected red road-needed badge
    const disconnectBadge = new THREE.Mesh(this.unitCubeGeo, this.disconnectMat);
    disconnectBadge.scale.set(0.42, 0.42, 0.42);
    disconnectBadge.position.set(0, (asset.topY || 2.5) + 0.9, 0);
    disconnectBadge.visible = false;
    group.add(disconnectBadge);

    // Voxel meshes stay fixed in their local frames, including meshes beneath animated rotor pivots.
    group.traverse(child => {
      if (child.userData.isVoxelMesh || child === disrepairBadge || child === disconnectBadge) {
        child.updateMatrix();
        child.matrixAutoUpdate = false;
      }
    });
    group.updateMatrix();
    group.matrixAutoUpdate = false;
    this.placedGroup.addParcel(group, !def.isNetwork);
    const installed: PlacedRenderEntry = {
      key: renderKey,
      group,
      modelBounds,
      wx,
      baseY,
      wz,
      spanX: el.spanX,
      spanZ: el.spanZ,
      topY: asset.topY || 2.5,
      displaySeed: group.userData.defenseDisplay ? hashStr(el.id) : undefined,
      accentHex: def.accentHex,
      isBuilding: !def.isNetwork && !def.passiveNature,
      lastLevel: el.level,
      disrepairBadge,
      disconnectBadge,
    };
    this.placedEntries.set(el.id, installed);

    if (!prior && !wasUpgradeOrMerge && el.animKind === "place" && el.animProgress > 0.7 && !def.isNetwork) {
      this.spawnCelebrationBurst(wx, baseY + 0.3, wz, 8 + el.spanX * el.spanZ * 3, 0xd8c6a1);
    }
    if (wasUpgradeOrMerge && el.animProgress > 0.7) {
      this.spawnCelebrationBurst(
        wx,
        deck ? deck.y + .3 : baseY + Math.min(8, (asset.topY || 2.2) * 0.65),
        wz,
        el.animKind === "merge" ? 26 : 14,
        el.animKind === "merge" ? 0xf4c44e : 0x64f5df,
      );
    }
    if (group.userData.smokePoints?.length) this.smokeEntries.set(el.id, installed);
    if (group.userData.blinkers?.length) {
      this.beaconEntries.set(el.id, installed);
      this.beaconsDirty = true;
    }
    if (group.userData.critters?.length) {
      this.farmSites.set(el.id, el);
      this.farmsDirty = true;
    }
    this.updateParcelStatus(el, installed);
    this.shadowDirty = true;
    if (this.selectedIds.includes(el.id)) this.outlinesDirty = true;
  }

  private shorePropSurface(wx: number, wz: number, rotation: number, baseY: number, state = this.gameState) {
    const quarter = ((rotation % 4) + 4) % 4;
    const cos = [1, 0, -1, 0][quarter], sin = [0, 1, 0, -1][quarter];
    return (x: number, z: number) => {
      const s = sampleTerrainAt(state, wx + x * cos + z * sin, wz - x * sin + z * cos);
      return (s.depth > 0 ? s.waterLevel : s.elevation) - baseY;
    };
  }

  private getGroundElevationForElement(def: CivElementDef, wx: number, wz: number): number {
    const [gx, gz] = worldToGrid(wx, wz);
    const hasVoxel = Boolean(this.gameState.infrastructure?.voxels?.[tileKey(gx, gz)]);
    if (hasVoxel) {
      const sample = sampleTerrainAt(this.gameState, wx, wz);
      if (def.domain === "water" || def.isWaterFeature) {
        return sample.depth > 0.02 ? sample.waterLevel + 0.015 : sample.elevation + 0.015;
      }
      return (sample.depth > 0.02 ? sample.waterLevel : sample.elevation) + 0.025 - VOXEL_SIZE;
    }
    const cell = this.gameState.infrastructure?.cells[tileKey(gx, gz)];
    if (cell) {
      if (def.domain === "water" || def.isWaterFeature) return cell.depth ? cell.waterLevel + 0.015 : cell.elevation + 0.015;
      return (cell.depth ? cell.waterLevel : cell.elevation) + 0.025 - VOXEL_SIZE;
    }
    if (def.domain === "water") return -0.58;
    const m = islandMarginAtWorld(wx, wz, this.gameState.terrainVersion);
    // The top of a lot's ground voxel meets the island surface. A small clearance prevents z-fighting.
    if (m >= 2.0) return 0.025 - VOXEL_SIZE;
    if (def.archetype === "bridge_span" || def.archetype === "bridge_suspension" || def.archetype === "dock_pier") {
      return -0.15;
    }
    return Math.max(-0.55, -((2.0 - m) / 9.0) * 1.1);
  }

  public triggerLightningStrike(): void {
    this.lightningFlash = 1.0;
    this.lightningCooldown = 3.5 + Math.random() * 4;
    const lx = (Math.random() - 0.5) * 110;
    const lz = (Math.random() - 0.5) * 110;
    // Jagged glowing lightning bolt column reaching down to ground!
    for (let y = 0; y < 14 && this.particles.length < this.particleLimit; y++) {
      const seg = new THREE.Mesh(
        this.unitCubeGeo,
        new THREE.MeshBasicMaterial({ color: y % 2 === 0 ? 0xe0f2fe : 0x7dd3fc }),
      );
      seg.scale.set(0.32, 2.2, 0.32);
      seg.position.set(
        lx + Math.sin(y * 1.9) * 1.4,
        y * 2.1 + 1,
        lz + Math.cos(y * 2.3) * 1.4,
      );
      this.fxGroup.add(seg);
      this.particles.push({
        mesh: seg,
        vx: (Math.random() - 0.5) * 1.5,
        vy: 0,
        vz: (Math.random() - 0.5) * 1.5,
        life: 0,
        maxLife: 0.24,
        gravity: 0,
      });
    }
  }

  private spawnDestructionVfx(entry: PlacedRenderEntry, partialDamage: boolean): void {
    const accentNum = Number.parseInt(entry.accentHex.replace("#", ""), 16) || 0xd97706;
    const debrisColors = [accentNum, 0x78716c, 0x57534e, 0xa8a29e, 0xd6d3d1];
    const rubbleCount = partialDamage ? 14 : this.isSoftwareGl || this.phoneGraphics ? 18 : 28;
    const spread = Math.max(1.2, entry.spanX * 1.4);

    // 1. Tumbling structural rubble chunks
    for (let i = 0; i < rubbleCount && this.particles.length < this.particleLimit; i++) {
      const mat = new THREE.MeshLambertMaterial({
        color: debrisColors[i % debrisColors.length],
      });
      const chunk = new THREE.Mesh(this.unitCubeGeo, mat);
      const s = 0.24 + Math.random() * 0.34;
      chunk.scale.set(s, s * (0.7 + Math.random() * 0.6), s);
      chunk.position.set(
        entry.wx + (Math.random() - 0.5) * spread,
        entry.baseY + 0.4 + Math.random() * Math.min(5, entry.topY * 0.85),
        entry.wz + (Math.random() - 0.5) * spread,
      );
      const ang = Math.random() * Math.PI * 2;
      const horiz = 3.2 + Math.random() * 7.5;
      this.fxGroup.add(chunk);
      this.particles.push({
        mesh: chunk,
        vx: Math.cos(ang) * horiz,
        vy: 5.5 + Math.random() * 8.5,
        vz: Math.sin(ang) * horiz,
        life: 0,
        maxLife: 1.05 + Math.random() * 0.65,
        gravity: 16.5,
      });
    }

    // 2. Fireball burst voxels
    const fireColors = [0xff5e1a, 0xff9f1c, 0xfff3b0];
    const fireCount = partialDamage ? 8 : 14;
    for (let i = 0; i < fireCount && this.particles.length < this.particleLimit; i++) {
      const fMat = new THREE.MeshBasicMaterial({ color: fireColors[i % fireColors.length] });
      const fMesh = new THREE.Mesh(this.unitCubeGeo, fMat);
      const s = 0.36 + Math.random() * 0.32;
      fMesh.scale.set(s, s, s);
      fMesh.position.set(
        entry.wx + (Math.random() - 0.5) * spread * 0.7,
        entry.baseY + 0.6 + Math.random() * 1.8,
        entry.wz + (Math.random() - 0.5) * spread * 0.7,
      );
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 4.2;
      this.fxGroup.add(fMesh);
      this.particles.push({
        mesh: fMesh,
        vx: Math.cos(ang) * spd,
        vy: 3.5 + Math.random() * 4.5,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
        gravity: 3.5,
      });
    }

    // 3. Rising dark collapse smoke plume
    const smokeCount = partialDamage ? 6 : 12;
    for (let i = 0; i < smokeCount && this.particles.length < this.particleLimit; i++) {
      const sMat = new THREE.MeshLambertMaterial({ color: i % 2 === 0 ? 0x292524 : 0x44403c });
      const smoke = new THREE.Mesh(this.unitCubeGeo, sMat);
      const sz = 0.48 + Math.random() * 0.42;
      smoke.scale.set(sz, sz, sz);
      smoke.position.set(
        entry.wx + (Math.random() - 0.5) * spread * 0.8,
        entry.baseY + 0.8 + Math.random() * 1.6,
        entry.wz + (Math.random() - 0.5) * spread * 0.8,
      );
      this.fxGroup.add(smoke);
      this.particles.push({
        mesh: smoke,
        vx: (Math.random() - 0.5) * 2.1,
        vy: 2.8 + Math.random() * 2.6,
        vz: (Math.random() - 0.5) * 2.1,
        life: 0,
        maxLife: 1.15 + Math.random() * 0.55,
        gravity: -1.4,
      });
    }

    // 4. Expanding ground crater/shockwave ring
    if (this.shockwaveRings.length >= 12) return;
    const ringGeo = new THREE.RingGeometry(0.45, 0.9, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff8c1a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(entry.wx, entry.baseY + VOXEL_SIZE + 0.04, entry.wz);
    this.fxGroup.add(ring);
    this.shockwaveRings.push({
      mesh: ring,
      life: 0,
      maxLife: 0.55,
      maxScale: Math.max(3.2, entry.spanX * 2.8),
    });
  }

  private spawnCelebrationBurst(wx: number, wy: number, wz: number, count: number, hexColor: number): void {
    const paletteHexes = [hexColor, 0xfcfaf5, 0xffb642, 0x96d65f, 0x5ce6db];
    for (let i = 0; i < count && this.particles.length < this.particleLimit; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: paletteHexes[i % paletteHexes.length],
      });
      const mesh = new THREE.Mesh(this.unitCubeGeo, mat);
      const s = 0.22 + Math.random() * 0.2;
      mesh.scale.set(s, s, s);
      mesh.position.set(
        wx + (Math.random() - 0.5) * 1.6,
        wy + Math.random() * 0.8,
        wz + (Math.random() - 0.5) * 1.6,
      );
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 4.8;
      this.fxGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 4.5 + Math.random() * 5.5,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.45,
        gravity: 13.5,
      });
    }
  }

  private emitFireVoxels(dt: number): void {
    this.fireEmitAccum += dt;
    if (this.fireEmitAccum < 0.09) return;
    this.fireEmitAccum = 0;

    for (const id of this.burningSites) {
      if (this.particles.length >= this.particleLimit) break;
      const el = this.sceneSites.get(id);
      if (!el?.onFire) continue;
      const [wx, wz] = gridToWorldCenter(el.gx, el.gz, el.spanX, el.spanZ);
      const entry = this.placedEntries.get(el.id);
      const topY = (entry?.group.userData.topY as number) || 2.4;

      const isSmoke = Math.random() < 0.35;
      const col = isSmoke ? 0x52565e : Math.random() < 0.5 ? 0xff6b1a : 0xffbe3b;
      const mat = new THREE.MeshBasicMaterial({ color: col });
      const mesh = new THREE.Mesh(this.unitCubeGeo, mat);
      const s = isSmoke ? 0.34 : 0.28;
      mesh.scale.set(s, s, s);
      mesh.position.set(
        wx + (Math.random() - 0.5) * el.spanX * 1.8,
        topY * 0.55 + Math.random() * 0.8,
        wz + (Math.random() - 0.5) * el.spanZ * 1.8,
      );
      this.fxGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 1.1,
        vy: 2.6 + Math.random() * 2.2,
        vz: (Math.random() - 0.5) * 1.1,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.4,
        gravity: -1.2, // rises upward!
      });
    }
  }

  private selectionDeck(el: PlacedElement) {
    const span = this.gameState.infrastructure?.spans[tileKey(el.gx, el.gz)];
    if (span && !span.run.startsWith("junction-")) return deckPose(span);
  }

  private rebuildSelectionAndRadiusOverlays(): void {
    for (const line of this.selectionOutlines) {
      line.removeFromParent();
    }
    this.selectionOutlines = [];

    this.selectedIds.forEach((id) => {
      const el = this.sceneSites.get(id);
      if (!el) return;
      const entry = this.placedEntries.get(id);
      const material = this.bulkSelectMode || this.selectedIds.length > 1 ? this.bulkOutlineMaterial : this.selectionOutlineMaterial;
      const seg = new THREE.LineSegments(this.flatCursorEdges, material);
      seg.raycast = () => {};
      if (entry?.modelBounds) {
        entry.modelBounds.getCenter(seg.position);
        entry.modelBounds.getSize(seg.scale).addScalar(.06);
        if (this.gameState.mobility?.voyages[id]) {
          entry.group.add(seg);
        } else {
          seg.position.applyMatrix4(entry.group.matrix);
          seg.quaternion.copy(entry.group.quaternion);
          seg.scale.multiply(entry.group.scale);
          this.overlayGroup.add(seg);
        }
      } else {
        const [wx, wz] = gridToWorldCenter(el.gx, el.gz, el.spanX, el.spanZ);
        const deck = this.selectionDeck(el);
        const lot = roadBounds(el);
        const width = deck?.width ?? (lot.maxX - lot.minX) * TILE_SIZE;
        const depth = deck?.depth ?? (lot.maxZ - lot.minZ) * TILE_SIZE;
        seg.position.set(wx, (deck?.y ?? entry?.baseY ?? 0) + .06, wz);
        seg.scale.set(width + .06, .12, depth + .06);
        if (deck) seg.rotation.set(deck.rotationX, 0, deck.rotationZ);
        this.overlayGroup.add(seg);
      }
      this.selectionOutlines.push(seg);
    });

    if (this.quickBuildTile) {
      const { gx, gz } = this.quickBuildTile;
      const [wx, wz] = gridToWorldCenter(gx, gz, 1, 1);
      const seg = new THREE.LineSegments(this.flatCursorEdges, this.quickOutlineMaterial);
      seg.position.set(wx, 0.24, wz);
      seg.scale.set(TILE_SIZE + .14, .36, TILE_SIZE + .14);
      this.overlayGroup.add(seg);
      this.selectionOutlines.push(seg);
    }

    this.updateRadiusRing();
  }

  private updateRadiusRing(): void {
    // Show radius ring either for active placement brush OR primary selected building
    let radTiles = 0;
    let ringHex = 0x4c82d4;
    let wx = 0;
    let wz = 0;

    if (this.brush.kind === "place" && this.brush.defId && this.hoverGrid) {
      const def = ELEMENT_BY_ID[this.brush.defId];
      if (def && (def.policeRadius || def.fireRadius || def.nuisanceRadius)) {
        const { spanX, spanZ } = planConstruction(this.gameState, def, this.hoverGrid[0], this.hoverGrid[1], this.brush.level, this.brush.rotation,
          this.brush.faceManually, undefined, this.renderLayout.occupancy);
        [wx, wz] = gridToWorldCenter(this.hoverGrid[0], this.hoverGrid[1], spanX, spanZ);
        if (def.policeRadius) {
          radTiles = def.policeRadius * (1 + (this.brush.level - 1) * 0.18);
          ringHex = 0x3b82f6;
        } else if (def.fireRadius) {
          radTiles = def.fireRadius * (1 + (this.brush.level - 1) * 0.18);
          ringHex = 0xf59e0b;
        } else if (def.nuisanceRadius) {
          radTiles = def.nuisanceRadius;
          ringHex = 0xef4444;
        }
      }
    } else if (this.selectedIds.length >= 1) {
      const el = this.sceneSites.get(this.selectedIds[0]);
      if (el) {
        const def = ELEMENT_BY_ID[el.defId];
        [wx, wz] = gridToWorldCenter(el.gx, el.gz, el.spanX, el.spanZ);
        if (def?.policeRadius) {
          radTiles = def.policeRadius * (el.disrepair ? 0.45 : 1 + (el.level - 1) * 0.18);
          ringHex = 0x3b82f6;
        } else if (def?.fireRadius) {
          radTiles = def.fireRadius * (el.disrepair ? 0.5 : 1 + (el.level - 1) * 0.18);
          ringHex = 0xf59e0b;
        } else if (def?.nuisanceRadius) {
          radTiles = def.nuisanceRadius;
          ringHex = 0xef4444;
        }
      }
    }

    if (radTiles <= 0) {
      if (this.radiusRingMesh) this.radiusRingMesh.visible = false;
      return;
    }
    const geometryKey = `${radTiles}|${ringHex}`;
    if (this.radiusRingMesh && this.radiusGeometryKey !== geometryKey) {
      this.radiusRingMesh.removeFromParent();
      this.radiusRingMesh.geometry.dispose();
      (this.radiusRingMesh.material as THREE.Material).dispose();
      this.radiusRingMesh = null;
    }
    if (!this.radiusRingMesh) {
      const outerR = radTiles * TILE_SIZE;
      const ringGeo = new THREE.RingGeometry(Math.max(0.5, outerR - 0.35), outerR, 56);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: ringHex,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.radiusRingMesh = new THREE.Mesh(ringGeo, ringMat);
      this.overlayGroup.add(this.radiusRingMesh);
      this.radiusGeometryKey = geometryKey;
    }
    this.radiusRingMesh.visible = true;
    this.radiusRingMesh.position.set(wx, 0.09, wz);
  }

  private previewAsset(id: string, key: string, args: Parameters<typeof peekElementAsset>,
    apply: (asset: BuiltVoxelAsset) => void): void {
    if (this.previewAssets.get(id)?.key === key) return;
    this.discardPreviewAsset(id);
    const cached = peekElementAsset(...args);
    if (cached) {
      apply(cached);
      return;
    }
    const controller = new AbortController();
    const request: PreparedPreview = { key, controller, apply };
    this.previewAssets.set(id, request);
    void requestElementAsset(...args as Required<typeof args>, { signal: controller.signal, priority: "interactive" })
      .then(asset => {
        if (this.disposed || this.previewAssets.get(id) !== request) return;
        if (!asset) this.previewAssets.delete(id);
        else request.ready = { asset, release: retainElementAsset(asset) };
        this.scheduleInteractionFrame();
      }, () => {
        if (this.previewAssets.get(id) === request) this.previewAssets.delete(id);
      });
  }

  private discardPreviewAsset(id: string): void {
    const request = this.previewAssets.get(id);
    if (!request) return;
    this.previewAssets.delete(id);
    request.controller.abort();
    request.ready?.release();
  }

  private installReadyPreviews(): void {
    const until = performance.now() + 2;
    for (const [id, request] of this.previewAssets) {
      if (!request.ready) continue;
      this.previewAssets.delete(id);
      try {
        request.apply(request.ready.asset);
      } finally {
        request.ready.release();
      }
      if (performance.now() >= until) {
        this.scheduleInteractionFrame();
        break;
      }
    }
  }

  private updateCurbPreviews(roads: {site:PlacedElement; mask:number}[] = []): void {
    const keep = new Set<string>();
    for (const { site, mask } of roads) {
      const entry = this.placedEntries.get(site.id);
      if (!entry) continue;
      keep.add(site.id);
      const key = entry.key + "|preview" + mask;
      const prior = this.curbPreviews.get(site.id);
      if (prior?.key === key && prior.original === entry.group) continue;
      if (this.previewAssets.get("curb/" + site.id)?.key === key) continue;
      this.removeCurbPreview(site.id);
      const soils = getParcelSoils(this.gameState, site);
      const parcel = this.renderLayout.parcels.get(site.id);
      this.previewAsset("curb/" + site.id, key, [site.defId, site.level, site.variant, site.spanX, site.spanZ, mask, {
        soils, corridor: parcel?.corridor, worldSculpted: parcel?.worldSculpted, era: this.appearanceEra,
        ...roadGradeAppearance(this.gameState, entry.wx, entry.wz, parcel?.roadGrade),
      }], (asset) => {
        if (this.placedEntries.get(site.id) !== entry) return;
        const ghost = buildPlacedGroupFromAsset(asset, true, true);
        ghost.position.copy(entry.group.position);
        this.curbPreviews.set(site.id, { key, original: entry.group, ghost, wasVisible: entry.group.visible });
        this.overlayGroup.add(ghost);
        entry.group.visible = false;
        this.placedGroup.refreshParcel(entry.group);
      });
    }
    for (const id of this.curbPreviews.keys()) if (!keep.has(id)) this.removeCurbPreview(id);
    for (const id of this.previewAssets.keys()) {
      if (id.startsWith("curb/") && !keep.has(id.slice(5))) this.discardPreviewAsset(id);
    }
  }

  private removeCurbPreview(id: string): void {
    this.discardPreviewAsset("curb/" + id);
    const previous = this.curbPreviews.get(id);
    if (!previous) return;
    previous.original.visible = previous.wasVisible;
    this.placedGroup.refreshParcel(previous.original);
    this.overlayGroup.remove(previous.ghost);
    releaseParcelGeometry(previous.ghost);
    this.curbPreviews.delete(id);
  }

  private updateSkippedRoadMarks(skipped: readonly GridPoint[]): void {
    this.skippedRoadMarks.visible = skipped.length > 0;
    if (!skipped.length) return;
    const infra = this.gameState.infrastructure;
    const key = [this.gameState.islandId, this.gameState.terrainVersion, infra?.stamp, infra?.revision,
      ...skipped.map(p => tileKey(p.gx, p.gz))].join("|");
    if (key === this.skippedRoadKey) return;
    const geometry = skippedRoadGeometry(skipped, (x, z) => {
      const sample = sampleTerrainAt(this.gameState, x, z);
      return sample.depth > 0 ? sample.waterLevel : sample.elevation;
    });
    this.skippedRoadMarks.geometry.dispose();
    this.skippedRoadMarks.geometry = geometry;
    this.skippedRoadKey = key;
  }

  private clearNetworkStrokePreview(): void {
    this.updateSkippedRoadMarks([]);
    for (const [id, tile] of this.networkPreviewTiles) this.removeNetworkPreviewTile(id, tile);
    this.networkPreviewTiles.clear();
  }

  private removeNetworkPreviewTile(id: string, tile: PreviewTile): void {
    this.discardPreviewAsset("stroke/" + id);
    if (tile.ghost) {
      tile.ghost.removeFromParent();
      releaseParcelGeometry(tile.ghost);
    }
    tile.outline.removeFromParent();
    if (tile.outline.geometry !== this.flatCursorEdges) tile.outline.geometry.dispose();
    (tile.outline.material as THREE.Material).dispose();
  }

  private planNetworkPreview(defId: string, points: readonly GridPoint[], level = this.brush.level,
    rotation = this.brush.rotation): NetworkStrokePlan {
    return planNetworkStroke(this.gameState, defId, points, level, rotation, this.brush.faceManually, {
      elementLimit: this.callbacks.networkElementLimit?.(),
      occupancy: this.renderLayout.occupancy,
    });
  }

  private rebuildNetworkStrokePreview(): void {
    this.liveNetworkDraft = null;
    this.networkPreviewDirty = true;
    this.scheduleInteractionFrame();
  }

  private drawNetworkStrokePreview(): void {
    const drawing = this.networkStroke.length > 0;
    const activeDefId = drawing ? this.brush.defId : this.pendingNetworkStroke?.defId;
    const points = drawing ? this.networkStroke : (this.pendingNetworkStroke?.points ?? []);
    if (!activeDefId || !points.length) {
      this.liveNetworkDraft = null;
      this.clearNetworkStrokePreview();
      return;
    }
    const plan = (drawing ? undefined : this.pendingNetworkStroke?.plan) ?? this.planNetworkPreview(activeDefId, points);
    this.liveNetworkDraft = drawing ? {defId:activeDefId, points:[...points], plan} : null;
    const occ = new PreviewOccupancy(this.renderLayout.occupancy);
    const hypothetical = plan.pieces.map(piece => {
      const key = tileKey(piece.gx, piece.gz);
      const variant = networkStrokeVariant(this.gameState.mode, piece, this.brush.variantMode, occ);
      const tile = networkStrokeSite("__preview_" + key, piece, variant, plan.grades[key]);
      occ.set(key, tile);
      return tile;
    });
    const gates = new Map<string,WallGate>();
    for (const site of hypothetical) {
      const points=site.wallSegment
        ? [[site.gx,site.gz-1],[site.gx+1,site.gz],[site.gx,site.gz+1],[site.gx-1,site.gz]]
        : [[site.gx,site.gz]];
      for (const [gx,gz] of points) {
        const gate = greatWallGateAt(occ,{gx,gz},this.gameState);
        if (gate) gates.set(tileKey(gx,gz),gate);
      }
    }
    this.updateSkippedRoadMarks(plan.skipped.filter(site=>!gates.has(tileKey(site.gx,site.gz))));
    const earthEdits = plan.valid && plan.gradeCritical
      ? planRoadEarthworks(this.gameState, hypothetical, plan.grades) : [];
    const earthworks = earthEdits.length ? roadPreviewGround(earthEdits) : undefined;
    const earthKeys = new Map<string, string>();
    for (const edit of earthEdits) earthKeys.set(edit.tileKey, (earthKeys.get(edit.tileKey) ?? "") + `${edit.idx}:${edit.col.y},`);
    const visible = new Set<string>();

    for (const road of hypothetical) {
      const { gx, gz, roadGrade } = road;
      const tile = tileKey(gx, gz);
      const def = ELEMENT_BY_ID[road.defId];
      const bounds = roadBounds(road);
      const mask = getNetworkConnMask(this.gameState.elements, road, occ, this.gameState);
      const corridor = corridorArt(road, occ);
      const roadAprons = plan.valid ? roadDrivewayAprons(this.gameState, road, roadGrade, occ,
        (def, x, z) => this.getGroundElevationForElement(def, x, z)) : undefined;
      const [wx, wz] = gridToWorldCenter(gx, gz, road.spanX, road.spanZ);
      const baseY = roadGrade ? roadGrade.center - VOXEL_SIZE : this.getGroundElevationForElement(def, wx, wz);
      const bed = [];
      if (roadGrade && earthworks) {
        for (let z = Math.floor(bounds.minZ); z <= bounds.maxZ; z++) for (let x = Math.floor(bounds.minX); x <= bounds.maxX; x++)
          bed.push(earthKeys.get(tileKey(x, z)) ?? "");
      }
      const beneathChannel = Boolean(roadGrade && roadBeneathConduit(this.gameState, road));
      const key = [road.defId, road.level, road.variant, road.spanX, road.spanZ, this.appearanceEra, mask, baseY,
        JSON.stringify(corridor), plan.valid, beneathChannel, roadGrade && roadGradeRenderKey(this.gameState, road, roadGrade),
        road.wallSegment ? this.coastalStamp : "", roadApronRenderKey(roadAprons), bed.join("/")].join("|");
      visible.add(tile);
      const previous = this.networkPreviewTiles.get(tile);
      if (previous?.key === key) continue;
      if (previous) this.removeNetworkPreviewTile(tile, previous);
      const outline = new THREE.LineSegments(this.flatCursorEdges, new THREE.LineBasicMaterial({
        color: plan.valid ? 0x64f5df : 0xff5a5f, transparent: true, opacity: .92, depthTest: !roadGrade || beneathChannel,
      }));
      outline.position.set(wx, baseY + VOXEL_SIZE + .08, wz);
      outline.scale.set((bounds.maxX - bounds.minX) * TILE_SIZE, .25, (bounds.maxZ - bounds.minZ) * TILE_SIZE);
      this.networkPreviewGroup.add(outline);
      const preview: PreviewTile = { key, mask, outline };
      this.networkPreviewTiles.set(tile, preview);
      this.previewAsset("stroke/" + tile, key, [def.id, road.level, road.variant, road.spanX, road.spanZ, mask, {
        corridor, era: this.appearanceEra,
        wallGround: road.wallSegment ? greatWallGround(this.gameState, wx, wz, baseY) : undefined,
        ...roadGradeAppearance(this.gameState, wx, wz, roadGrade, earthworks, roadAprons),
      }], asset => {
        if (this.networkPreviewTiles.get(tile) !== preview) return;
        const ghost = buildPlacedGroupFromAsset(asset, true, plan.valid);
        if (roadGrade && plan.valid && !beneathChannel) this.showRoadPreviewAboveGround(ghost);
        ghost.position.set(wx, baseY + .04, wz);
        this.networkPreviewGroup.add(ghost);
        preview.ghost = ghost;
        if (roadGrade) {
          outline.geometry = this.gradedRoadOutline(roadGrade, corridor, roadAprons, asset.roadRim);
          outline.renderOrder = 21;
          outline.position.y = 0;
          outline.scale.set(1, 1, 1);
        }
      });
    }
    for (const [tile,gate] of gates) {
      const id="gate/"+tile;
      visible.add(id);
      const key=[gate.axis, this.coastalStamp, ...gate.banks.flatMap(w=>[w.level,w.variant])].join("/");
      const previous=this.networkPreviewTiles.get(id);
      if (previous?.key===key) continue;
      if (previous) this.removeNetworkPreviewTile(id, previous);
      const {road}=gate;
      const [x,z]=gridToWorldCenter(road.gx,road.gz,1,1);
      const grade=road.roadGrade ?? this.renderLayout.parcels.get(road.id)?.roadGrade;
      const base=grade ? grade.center-VOXEL_SIZE : this.getGroundElevationForElement(ELEMENT_BY_ID[road.defId],x,z);
      const outline = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial());
      this.networkPreviewGroup.add(outline);
      const preview: PreviewTile = { key, mask: 0, outline };
      this.networkPreviewTiles.set(id, preview);
      this.previewAsset("stroke/" + id, key, this.wallGateArguments(gate, x, z, base, grade), asset => {
        if (this.networkPreviewTiles.get(id) !== preview) return;
        const ghost = buildPlacedGroupFromAsset(asset, true, true);
        ghost.position.set(x, base + .025, z);
        this.networkPreviewGroup.add(ghost);
        preview.ghost = ghost;
      });
    }
    for (const [tile, preview] of this.networkPreviewTiles) {
      if (visible.has(tile)) continue;
      this.removeNetworkPreviewTile(tile, preview);
      this.networkPreviewTiles.delete(tile);
    }
  }

  private wallGateArguments(gate: Pick<WallGate, "axis"> & { banks: readonly Pick<PlacedElement, "level" | "variant">[] },
    x: number, z: number, base: number, grade: RoadGrade | undefined): Required<Parameters<typeof peekElementAsset>> {
    const level = Math.min(...gate.banks.map(wall => wall.level));
    return ["great_wall", level, gate.banks[0].variant, 1, 1, gate.axis === "x" ? 10 : 5, {
      wallGround: greatWallGround(this.gameState, x, z, base),
      wallGate: { axis: gate.axis, roadHeight: grade ? Math.max(grade.center, ...grade.edges) - base : VOXEL_SIZE },
    }];
  }

  private showRoadPreviewAboveGround(ghost: THREE.Group): void {
    // Before Apply the existing hillside can still cover the proposed deck.
    // Only the deck gets this overlay. Terrain and the bank preview keep ordinary depth testing.
    const deck = ghost.children[0];
    if (!(deck instanceof THREE.Mesh) || Array.isArray(deck.material)) return;
    const material = this.roadPreviewMaterial ??= deck.material.clone();
    material.depthTest = false;
    deck.material = material;
    deck.renderOrder = 20;
  }

  private setGradedCursor(grade?: RoadGrade, corridor?: CorridorArt, aprons?: readonly DrivewayApron[], rim?: RoadRim, beneathChannel = false): void {
    if (this.cursorOutline.geometry !== this.flatCursorEdges) this.cursorOutline.geometry.dispose();
    this.cursorOutline.geometry = grade ? this.gradedRoadOutline(grade, corridor, aprons, rim) : this.flatCursorEdges!;
    (this.cursorOutline.material as THREE.LineBasicMaterial).depthTest = !grade || beneathChannel;
    this.cursorOutline.renderOrder = grade ? 21 : 0;
  }

  private gradedRoadOutline(grade: RoadGrade, corridor?: CorridorArt, aprons?: readonly DrivewayApron[], rim?: RoadRim): THREE.BufferGeometry {
    if (grade.terrain && rim) return gradedLaneOutline(rim, grade, corridor, aprons);
    const half = TILE_SIZE / 2;
    const perimeter = [[-half, -half], [half, -half], [half, half], [-half, half]];
    const points = perimeter.flatMap(([x0, z0], side) => {
      const [x1, z1] = perimeter[(side + 1) % perimeter.length];
      return [0, .25, .5, .75].map(t => {
        let x = THREE.MathUtils.lerp(x0, x1, t), z = THREE.MathUtils.lerp(z0, z1, t);
        if (corridor?.axis === "x") z = corridorTransform(corridor, x, z);
        else if (corridor) x = corridorTransform(corridor, z, x);
        return new THREE.Vector3(x, sampleGradedPavement(grade, x, z, corridor, aprons) + .09, z);
      });
    });
    return new THREE.BufferGeometry().setFromPoints(points.flatMap((point, i) => [point, points[(i + 1) % points.length]]));
  }

  private showGroupMovePreview(ids: readonly string[], gx: number, gz: number) {
    const plan = planGroupRelocation(this.gameState, ids, gx, gz, this.renderLayout.spatial);
    const vertices: number[] = [];
    for (const site of plan.targets) {
      const def = ELEMENT_BY_ID[site.defId];
      if (!def) continue;
      const [x, z] = gridToWorldCenter(site.gx, site.gz, site.spanX, site.spanZ);
      const y = this.getGroundElevationForElement(def, x, z) + VOXEL_SIZE + 0.12;
      const bounds = roadBounds(site);
      const left = bounds.minX * TILE_SIZE, right = bounds.maxX * TILE_SIZE;
      const top = bounds.minZ * TILE_SIZE, bottom = bounds.maxZ * TILE_SIZE;
      vertices.push(left,y,top, right,y,top, right,y,top, right,y,bottom,
        right,y,bottom, left,y,bottom, left,y,bottom, left,y,top);
    }
    const next = new THREE.BufferGeometry();
    next.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    this.groupOutline.geometry.dispose();
    this.groupOutline.geometry = next;
    this.groupOutline.material.color.setHex(plan.valid ? 0x64f5df : 0xff5a5f);
    this.groupOutline.visible = vertices.length > 0;
    this.callbacks.onHoverInfo?.({ gx, gz, valid: plan.valid, reason: plan.reason });
  }

  private updateHoverOverlay(): void {
    this.hoverPreviewDirty = true;
    this.scheduleInteractionFrame();
  }

  private drawHoverOverlay(): void {
    this.groupOutline.visible = false;
    if (this.pendingNetworkStroke || this.networkStroke.length > 0 || this.bulkSelectMode) {
      this.updateCurbPreviews();
      this.cursorOutline.visible = false;
      if (this.ghostGroup) this.ghostGroup.visible = false;
      this.updateRadiusRing();
      if (this.bulkSelectMode) {
        if (this.highlightKeys.length) this.engineering.showAqueductSelection(this.gameState, this.highlightKeys, true);
        else this.engineering.showPreview(this.gameState, null);
      }
      this.callbacks.onHoverInfo?.(null);
      return;
    }
    if (this.pendingBridgeStroke && this.pendingBridgeStroke.points.length >= 2) {
      this.updateCurbPreviews();
      this.cursorOutline.visible = false;
      if (this.ghostGroup) this.ghostGroup.visible = false;
      const plan = planInfrastructureStroke(this.gameState, this.pendingBridgeStroke.tool, this.pendingBridgeStroke.points);
      this.engineering.showPreview(this.gameState, plan, this.pendingBridgeStroke.tool);
      return;
    }
    if (this.pendingAqueductDraft) {
      this.updateCurbPreviews();
      this.cursorOutline.visible = false;
      if (this.ghostGroup) this.ghostGroup.visible = false;
      const draft = this.pendingAqueductDraft;
      if (this.shownAqueductDraft !== draft) {
        this.engineering.showPreview(this.gameState, draft.plan, draft.tool);
        this.shownAqueductDraft = draft;
      }
      return;
    }
    this.shownAqueductDraft = null;
    this.updateBrushRing();
    if (this.worksTool?.live) {
      this.updateCurbPreviews();
      this.cursorOutline.visible = false; if (this.ghostGroup) this.ghostGroup.visible = false;
      this.engineering.showPreview(this.gameState, null);
      this.callbacks.onHoverInfo?.(null);
      return;
    }
    if(this.worksTool && this.hoverGrid){
      this.updateCurbPreviews();
      this.cursorOutline.visible=false;if(this.ghostGroup)this.ghostGroup.visible=false;
      const [gx,gz]=this.hoverGrid;
      const voxelTool = isVoxelSculptTool(this.worksTool);
      const p: GridPoint = voxelTool && this.hoverVoxel
        ? { gx, gz, vx: this.hoverVoxel[0], vz: this.hoverVoxel[1] }
        : { gx, gz };
      const anchor = this.worksTool.kind === "aqueduct" ? this.aqueductAnchor : this.worksAnchor;
      const start = this.worksStroke.length ? this.worksStroke : anchor ? [anchor] : [];
      const points = this.worksTool.kind === "aqueduct" && sameTile(start.at(-1), p) ? start : [...start, p];
      const plan=planInfrastructureStroke(this.gameState,this.worksTool,points);
      this.engineering.showPreview(this.gameState,plan,this.worksTool,points);
      if (this.worksTool.kind === "aqueduct") this.liveAqueductDraft = { tool: this.worksTool, points, plan };
      const vr = voxelTool ? effectiveVoxelRadius(this.worksTool) : 0;
      const sizeSummary = voxelTool
        ? (vr === 0 ? "1 vox (0.25m)" : `${vr * 2 + 1} vox (${((vr * 2 + 1) * VOXEL_PITCH).toFixed(2)}m)`)
        : plan.points.length + " span";
      const costSummary = plan.cost > 0 ? " · $" + plan.cost : " · Free";
      const message = this.worksTool.kind === "aqueduct" && this.aqueductAnchor && points.length === 1
        ? "Intake set. Tap the destination or drag a route."
        : plan.reason || sizeSummary + costSummary + (plan.affected.length ? " · " + plan.affected.length + " affected" : "");
      this.callbacks.onHoverInfo?.({ gx, gz, valid: plan.valid, reason: message });return;
    }
    if (this.highlightKeys.length) this.engineering.showAqueductSelection(this.gameState, this.highlightKeys);
    else this.engineering.showPreview(this.gameState,null);
    if (this.brush.kind === "move" && this.brush.movingGroupIds?.length) {
      this.updateCurbPreviews();
      this.cursorOutline.visible = false;
      if (this.ghostGroup) this.ghostGroup.visible = false;
      const destination = this.brush.groupDestination ?? this.hoverGrid;
      if (destination) this.showGroupMovePreview(this.brush.movingGroupIds, ...destination);
      else this.callbacks.onHoverInfo?.(null);
      return;
    }
    if (!this.hoverGrid || this.brush.kind === "none") {
      this.updateCurbPreviews();
      this.cursorOutline.visible = false;
      if (this.ghostGroup) {
        this.ghostGroup.visible = false;
      }
      this.updateRadiusRing();
      this.callbacks.onHoverInfo?.(null);
      return;
    }

    const [gx, gz] = this.hoverGrid;
    let def: CivElementDef | undefined;
    let spanX = 1;
    let spanZ = 1;
    let level = this.brush.level;
    let variant = this.brush.variantMode >= 0 ? this.brush.variantMode : 0;
    let rotation = this.brush.rotation;
    let relocation: ReturnType<typeof planRelocation> | undefined;
    let placement: ReturnType<typeof planConstruction> | undefined;
    let singleNetworkPlan: NetworkStrokePlan | undefined;
    const moving = this.brush.kind === "move" ? this.renderLayout.byId(this.brush.movingElementId ?? "") : undefined;

    if (moving) {
      def = ELEMENT_BY_ID[moving.defId];
      spanX = moving.spanX;
      spanZ = moving.spanZ;
      level = moving.level;
      variant = moving.variant;
      rotation = moving.rotation;
      relocation = planRelocation(this.gameState, moving, gx, gz, this.renderLayout.spatial);
    } else if (this.brush.kind === "place" && this.brush.defId) {
      def = ELEMENT_BY_ID[this.brush.defId];
      if (def) {
        singleNetworkPlan = linearBuild(def) ? this.planNetworkPreview(def.id, [{gx, gz}], level, rotation) : undefined;
        if (singleNetworkPlan && !singleNetworkPlan.valid) {
          this.updateCurbPreviews();
          this.cursorOutline.visible = false;
          if (this.ghostGroup) this.ghostGroup.visible = false;
          this.updateRadiusRing();
          // Keep the shared cursor visible without showing placement errors.
          this.callbacks.onHoverInfo?.({gx, gz, valid:false});
          return;
        }
        placement = singleNetworkPlan?.pieces[0] ??
          planConstruction(this.gameState, def, gx, gz, level, rotation, this.brush.faceManually, undefined, this.renderLayout.occupancy);
        ({ def, level, spanX, spanZ, rotation } = placement);
        const profile = getTerrainInteractionProfile(def.id);
        if (profile?.orientToWater && !this.brush.faceManually) {
          rotation = detectCoastRotation(this.gameState, gx, gz, spanX, spanZ, rotation).rotation;
        }
      }
    }

    if (!def) {
      this.updateCurbPreviews();
      this.cursorOutline.visible = false;
      if (this.ghostGroup) this.ghostGroup.visible = false;
      return;
    }

    const chk = placement ?? relocation ?? { valid: false, reason: "Select an element" };
    const occupancy = new PreviewOccupancy(moving ? this.renderLayout.spatial.occupancy(new Set([moving.id])) : this.renderLayout.occupancy);
    const moveGrade = relocation?.roadGrade;
    const roadGrade = singleNetworkPlan?.grades[tileKey(gx, gz)] ?? moveGrade;
    const networkPiece = singleNetworkPlan?.pieces[0];
    const roadAxis = placement?.roadAxis ?? moving?.roadAxis;
    const pose = { ...moving, defId: def.id, gx, gz, spanX, spanZ, roadAxis, rotation: def.isNetwork ? 0 : rotation };
    // Use the same prospective orientation on the first local street as the committed edit.
    if (placement?.valid && def.isRoadNetwork) {
      for (const {site,rotation:newFacing,autoDrive} of planFirstStreetFacing(pose,occupancy,this.gameState)) {
        const turned={...site,rotation:newFacing,autoDrive:autoDrive??site.autoDrive};
        for(let x=site.gx;x<site.gx+site.spanX;x++)for(let z=site.gz;z<site.gz+site.spanZ;z++){
          occupancy.set(tileKey(x,z),turned);
        }
      }
    }
    const previewSite = networkPiece ? networkStrokeSite("__preview", networkPiece,
      networkStrokeVariant(this.gameState.mode, networkPiece, this.brush.variantMode, occupancy), roadGrade) : undefined;
    if (previewSite) {
      variant = previewSite.variant;
      occupancy.set(tileKey(gx, gz), previewSite);
    }
    const edges = getParcelEdges(pose, occupancy, this.gameState).filter(e => !["road","rail","channel"].includes(e.kind));
    const changedRoads:{site:PlacedElement;mask:number}[]=[];
    if(chk.valid && !def.isNetwork) {
      for (const edge of edges) {
        if (edge.kind!=="drive" && edge.kind!=="bus" && edge.kind!=="freight") continue;
        const [x,z]=cellBeyondEdge(pose,edge.side,edge.slot), road=occupancy.get(tileKey(x,z));
        if(!road || !ELEMENT_BY_ID[road.defId]?.isRoadNetwork)continue;
        const dir=x<gx?1:x>=gx+spanX?3:z<gz?2:0;
        const mask=getNetworkConnMask(this.gameState.elements,road,occupancy,this.gameState);
        changedRoads.push({site:road,mask:mask|encodeRoadSitePort(dir,edge.kind)});
      }
    }
    this.updateCurbPreviews(changedRoads);
    const soils = def.domain === "land" ? getParcelSoils(this.gameState, pose) : undefined;
    const lighting = moving?.exteriorLighting ?? "auto";
    const mask = def.isNetwork ? getNetworkConnMask(this.gameState.elements, {
      defId: def.id, gx, gz, edgeOverrides: moving?.edgeOverrides, crossingAxis: moving?.crossingAxis, overWater: placement?.overWater || Boolean(relocation?.underlay),
    }, occupancy,this.gameState) : 0;
    const [wx, wz] = gridToWorldCenter(gx, gz, spanX, spanZ);
    const baseY = roadGrade ? roadGrade.center - VOXEL_SIZE : this.getGroundElevationForElement(def, wx, wz);
    const corridor = corridorArt(pose, occupancy);
    const roadAprons = chk.valid ? roadDrivewayAprons(this.gameState, pose, roadGrade, occupancy,
      (def, x, z) => this.getGroundElevationForElement(def, x, z)) : undefined;
    const geometryKey = roadGrade ? roadGradeRenderKey(this.gameState, pose, roadGrade) + "|" + roadApronRenderKey(roadAprons) : "";
    const beneathChannel = Boolean(roadGrade && roadBeneathConduit(this.gameState, pose));
    this.cursorOutline.visible = true;
    if (roadGrade) {
      this.cursorOutline.scale.set(1, 1, 1);
      this.cursorOutline.position.set(wx, 0, wz);
    } else {
      this.cursorOutline.scale.set(spanX * TILE_SIZE, .25, spanZ * TILE_SIZE);
      this.cursorOutline.position.set(wx, baseY + VOXEL_SIZE + .06, wz);
      if (corridor) {
        const x = corridor.axis === "x";
        this.cursorOutline.scale.set((x ? 1 : corridor.width) * TILE_SIZE, .25, (x ? corridor.width : 1) * TILE_SIZE);
      }
    }
    (this.cursorOutline.material as THREE.LineBasicMaterial).color.setHex(
      chk.valid ? 0x64f5df : 0xff5a5f,
    );

    const oddRot = rotation % 2 === 1;
    const localSpanX = def.isNetwork || !oddRot ? spanX : spanZ;
    const localSpanZ = def.isNetwork || !oddRot ? spanZ : spanX;
    const beachPreview = def.id === "beaches" || (isBeachParcel(def.id) && Boolean(moving?.beachGrade));
    const nativeNature = beachPreview || def.category === "nature_terrain" && (!isLandformElement(def.id) || Boolean(moving?.sculptsTerrain));
    const contact = outdoorContact(def, nativeNature);
    const ghostGround = contact ? outdoorGroundKey(this.gameState, pose, baseY) : "";
    const footbridge = footbridgeGrade(this.gameState, { ...pose, variant }, baseY);
    const wantedGhostKey = `${geometryKey}|${beneathChannel}|${footbridge ?? ""}|${ghostGround}|${beachPreview ? gx + "," + gz + "," + rotation + "," + this.coastalStamp : ""}|${JSON.stringify(corridor)??""}|${def.id}|L${level}|V${variant}|${localSpanX}x${localSpanZ}|C${mask}|${getParcelEdgeKey(edges)}|${soils ?? ""}|${lighting}|${chk.valid ? "ok" : "bad"}`;
    this.ghostPose = { x: wx, y: baseY, z: wz, rotation: def.isNetwork ? 0 : (rotation * Math.PI) / 2 };
    if (this.ghostKey !== wantedGhostKey || !this.ghostGroup && !this.previewAssets.has("hover")) {
      this.ghostKey = wantedGhostKey;
      if (this.ghostGroup) this.ghostGroup.visible = false;
      this.setGradedCursor();
      this.cursorOutline.position.y = baseY + VOXEL_SIZE + .06;
      this.cursorOutline.scale.set(spanX * TILE_SIZE, .25, spanZ * TILE_SIZE);
      const previewRoads = previewSite ? [previewSite] : moving && moveGrade ? [{ ...moving, gx, gz, roadGrade: moveGrade }] : [];
      const earthworks = roadGrade && chk.valid && previewRoads.length
        ? roadPreviewGround(planRoadEarthworks(this.gameState, previewRoads, { [tileKey(gx, gz)]: roadGrade }))
        : undefined;
      this.previewAsset("hover", wantedGhostKey, [def.id, level, variant, localSpanX, localSpanZ, mask, {
        edges, soils, lighting, corridor, footbridge, era: this.appearanceEra, worldSculpted: nativeNature,
        outdoorGround: contact ? sampleOutdoorGround(this.gameState, wx, wz, rotation, baseY, contact) : undefined,
        ...roadGradeAppearance(this.gameState, wx, wz, roadGrade, earthworks, roadAprons),
        shoreSeaLevel: SEA - baseY,
        shoreHeight: beachPreview ? this.shorePropSurface(wx, wz, rotation, baseY) : undefined,
      }], asset => {
        if (this.ghostKey !== wantedGhostKey) return;
        if (this.ghostGroup) {
          this.ghostGroup.removeFromParent();
          releaseParcelGeometry(this.ghostGroup);
        }
        this.ghostGroup = buildPlacedGroupFromAsset(asset, true, chk.valid);
        if (roadGrade && chk.valid && !beneathChannel) this.showRoadPreviewAboveGround(this.ghostGroup);
        this.setGradedCursor(roadGrade, corridor, roadAprons, asset.roadRim, beneathChannel);
        if (roadGrade) {
          this.cursorOutline.scale.set(1, 1, 1);
          this.cursorOutline.position.y = 0;
        }
        this.moveGhost();
        this.overlayGroup.add(this.ghostGroup);
      });
    } else if (!this.previewAssets.has("hover")) this.moveGhost();

    this.updateRadiusRing();
    this.callbacks.onHoverInfo?.({ gx, gz, valid: chk.valid, reason: chk.reason });
  }

  private moveGhost(): void {
    if (!this.ghostGroup || !this.ghostPose) return;
    const { x, y, z, rotation } = this.ghostPose;
    this.ghostGroup.visible = this.cursorOutline.visible;
    this.ghostGroup.position.set(x, y, z);
    this.ghostGroup.rotation.y = rotation;
  }

  // ===================== AUTONOMOUS CARS, TRAINS & PIXEL VILLAGERS =====================

  private refreshNetworkCache(signature?: string): void {
    const trips = getRoadTripNetwork(this.gameState, signature);
    if (trips === this.roadTrips) return;
    if (!this.roadTrips?.routes.length || !trips.routes.length) {
      this.departureTimer = 0;
      this.availableAfter = [];
    }
    this.roadTrips = trips;
    const stillReachable = new Set(trips.routes.map(trip => trip.key));
    this.trafficAgents = this.trafficAgents.filter(car => {
      if (stillReachable.has(car.trip.key)) return true;
      this.trafficGroup.remove(car.mesh);
      return false;
    });
    this.cachedRoadSet = getConnectedRoadCoordSet(this.gameState.elements, this.gameState);
    this.streets.clear();
    const occ = this.renderLayout.occupancy;
    const profiles = new Map<string, ReturnType<typeof networkRoadProfile>>();
    for (const e of this.gameState.elements) {
      const d = ELEMENT_BY_ID[e.defId];
      if (!d?.isRoadNetwork) continue;
      const key = `${e.gx},${e.gz}`;
      const mask = getNetworkConnMask(this.gameState.elements, e, occ,this.gameState);
      const profileKey = d.id + ":" + mask;
      if (!profiles.has(profileKey)) profiles.set(profileKey, networkRoadProfile(d.id, mask));
      const [wx, wz] = gridToWorldCenter(e.gx, e.gz);
      const parcel = this.renderLayout.parcels.get(e.id);
      this.streets.set(key, {
        profile: profiles.get(profileKey), base: this.getGroundElevationForElement(d, wx, wz),
        grade: parcel?.roadGrade, corridor: parcel?.corridor, roadAprons: parcel?.roadAprons,
      });
    }
  }

  private streetHeight(wx: number, wz: number, eastWest: boolean): number {
    const [gx, gz] = worldToGrid(wx, wz);
    const street = this.streets.get(`${gx},${gz}`);
    const s=this.gameState.infrastructure?.spans[tileKey(gx,gz)];
    if(s){
      const fraction=eastWest?wx/TILE_SIZE-gx:wz/TILE_SIZE-gz;
      return surfaceTravelHeight(this.gameState,gx,gz,eastWest?"x":"z",fraction)-VOXEL_SIZE;
    }
    if (!street) return getTerrainCell(this.gameState,gx,gz).elevation;
    if (street.grade) return sampleGradedPavement(street.grade,
      wx - (gx + .5) * TILE_SIZE, wz - (gz + .5) * TILE_SIZE, street.corridor, street.roadAprons) - VOXEL_SIZE;
    const profile = street.profile;
    let height = 0;
    if (profile && (profile.elevatedAxis < 0 || (profile.elevatedAxis === 1) === eastWest)) {
      const x = Math.min(15, Math.floor((wx - gx * TILE_SIZE) / VOXEL_SIZE));
      const z = Math.min(15, Math.floor((wz - gz * TILE_SIZE) / VOXEL_SIZE));
      height = profile.heights[x * 16 + z] * VOXEL_SIZE;
    }
    return street.base + height;
  }

  private canTurn(gx: number, gz: number, incomingX: number, outgoingX: number): boolean {
    const axis = this.streets.get(`${gx},${gz}`)?.profile?.elevatedAxis ?? -1;
    return axis < 0 || (incomingX === 0) === (outgoingX === 0);
  }

  private syncAutonomousTrafficAndVillagers(): void {
    const connectedRoadSet = this.cachedRoadSet;
    const roadTiles = this.gameState.elements.filter(el =>
      ELEMENT_BY_ID[el.defId]?.isRoadNetwork && connectedRoadSet.has(tileKey(el.gx, el.gz))
    );
    this.villagerAgents = this.villagerAgents.filter((v) => {
      if (!connectedRoadSet.has(`${v.gx},${v.gz}`)) {
        this.villagerGroup.remove(v.root);
        return false;
      }
      return true;
    });

    const hasPop = this.gameState.population > 0;
    // Spawn / prune autonomous walking pixel villagers along roads when population > 0!
    const maxVillagers = this.phoneGraphics ? 14 : this.isSoftwareGl ? 20 : 48;
    const targetVillagers =
      roadTiles.length >= 1 && hasPop
        ? Math.min(maxVillagers, Math.max(3, Math.floor(roadTiles.length / 2) + Math.floor(Math.sqrt(this.gameState.population + 10) / 3)))
        : 0;

    while (this.villagerAgents.length > targetVillagers) {
      const v = this.villagerAgents.pop()!;
      this.villagerGroup.remove(v.root);
    }

    while (this.villagerAgents.length < targetVillagers) {
      const tile = roadTiles[Math.floor(Math.random() * roadTiles.length)];
      const villager = this.createPixelVillager(tile.gx, tile.gz, this.villagerAgents.length);
      this.villagerGroup.add(villager.root);
      this.villagerAgents.push(villager);
    }
  }

  private villagerPaint(color: number): THREE.MeshLambertMaterial {
    let material = this.villagerMaterials.get(color);
    if (!material) this.villagerMaterials.set(color, material = new THREE.MeshLambertMaterial({ color }));
    return material;
  }

  private createPixelVillager(gx: number, gz: number, seed: number): VillagerAgent {
    const root = new THREE.Group();
    const shirtColors = [0xdf5246, 0x4c82d4, 0x47b0a3, 0xf5b82e, 0x9370cf, 0xec8438, 0x58ad52];
    const hairColors = [0x3b2818, 0xd9a74a, 0x181a20, 0xa8342b, 0x8f5e36];
    const skinColors = [0xf5cfa8, 0xe0ac7e, 0x8d5524, 0xfce0c5];

    const shirtMat = this.villagerPaint(shirtColors[seed % shirtColors.length]);
    const pantsMat = this.villagerPaint(0x2f5696);
    const skinMat = this.villagerPaint(skinColors[seed % skinColors.length]);
    const hairMat = this.villagerPaint(hairColors[(seed * 3) % hairColors.length]);

    const torso = new THREE.Mesh(this.unitCubeGeo, shirtMat);
    torso.scale.set(0.26, 0.32, 0.16);
    torso.position.y = 0.44;
    root.add(torso);

    const head = new THREE.Mesh(this.unitCubeGeo, skinMat);
    head.scale.set(0.24, 0.24, 0.24);
    head.position.y = 0.74;
    root.add(head);

    const hair = new THREE.Mesh(this.unitCubeGeo, hairMat);
    hair.scale.set(0.26, 0.1, 0.26);
    hair.position.y = 0.88;
    root.add(hair);

    const leftLeg = new THREE.Mesh(this.unitCubeGeo, pantsMat);
    leftLeg.scale.set(0.1, 0.26, 0.12);
    leftLeg.position.set(-0.07, 0.15, 0);
    root.add(leftLeg);

    const rightLeg = new THREE.Mesh(this.unitCubeGeo, pantsMat);
    rightLeg.scale.set(0.1, 0.26, 0.12);
    rightLeg.position.set(0.07, 0.15, 0);
    root.add(rightLeg);

    const leftArm = new THREE.Mesh(this.unitCubeGeo, skinMat);
    leftArm.scale.set(0.08, 0.26, 0.1);
    leftArm.position.set(-0.19, 0.44, 0);
    root.add(leftArm);

    const rightArm = new THREE.Mesh(this.unitCubeGeo, skinMat);
    rightArm.scale.set(0.08, 0.26, 0.1);
    rightArm.position.set(0.19, 0.44, 0);
    root.add(rightArm);

    return {
      root,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      gx,
      gz,
      nextGx: gx,
      nextGz: gz,
      dirX: 1,
      dirZ: 0,
      facingAngle: Math.atan2(1, 0),
      progress: 1,
      speed: 0.52 + (seed % 5) * 0.07,
      sidewalkOffset: seed % 2 === 0 ? 0.88 : -0.88,
      phase: seed * 1.3,
    };
  }

  /** Vehicle inspection reads the same paths/positions used by the scene. Positions are world metres. */
  public ambientCarTrips() {
    return this.trafficAgents.map((car) => ({
      id: car.id,
      kind: car.kind,
      origin: car.trip.origin,
      destination: car.trip.destination,
      path: car.trip.path,
      cursor: car.segment,
      progress: car.progress,
      speed: car.velocity,
      position: [car.mesh.position.x, car.mesh.position.z],
      arrived: car.segment === car.points.length - 1,
    }));
  }

  private dispatchAmbientCar(dt: number) {
    const network = this.roadTrips;
    this.carClock += dt;
    if (!network?.routes.length) return;
    if (this.availableAfter.length)
      this.availableAfter = this.availableAfter.filter((time) => time > this.carClock);
    this.departureTimer -= dt;
    const state = this.gameState;
    const demand = state.metrics.trafficTrips;
    const target = trafficFleetTarget(
      network,
      state.population,
      demand,
      this.isSoftwareGl ? 22 : 60,
      state.timeOfDay,
    );
    if (this.departureTimer > 0 || this.trafficAgents.length + this.availableAfter.length >= target) return;
    for (let i = 0; i < network.routes.length; i++) {
      const trip = network.routes[this.routeCursor++ % network.routes.length];
      const gate = trip.origin;
      const x = (gate.gx + 0.5 + gate.dx * 0.495) * TILE_SIZE;
      const z = (gate.gz + 0.5 + gate.dz * 0.495) * TILE_SIZE;
      if (
        this.trafficAgents.some(
          (c) => Math.hypot(c.mesh.position.x - x, c.mesh.position.z - z) < TILE_SIZE * 0.55,
        )
      )
        continue;
      const points = roadTripPoints(trip,this.renderLayout.occupancy);
      const id = this.carSequence++;
      const kinds: RoadVehicleKind[] = ["sedan", "mini_cooper", "truck", "sports_car", "sedan", "cybertruck"];
      const military = state.elements.some(
        (e) => (e.id === gate.siteId || e.id === trip.destination.siteId) && ELEMENT_BY_ID[e.defId].military,
      );
      const kind = military && id % 3 === 0 ? "military_truck" : kinds[id % kinds.length];
      const mesh = new THREE.Mesh(getVehicleGeometry(kind, id % 8, this.appearanceEra), getPixelVoxelMaterial());
      mesh.castShadow = !this.isSoftwareGl && !this.phoneGraphics;
      if (this.phoneGraphics) mesh.visible = this.trafficAgents.filter(car => car.mesh.visible).length < 18;
      mesh.rotation.order = "YXZ";
      mesh.rotation.y = Math.atan2(points[1].x - points[0].x, points[1].z - points[0].z);
      const ride = this.gradedRide(x, z, mesh.rotation.y);
      mesh.position.set(x, (ride?.height ?? this.streetHeight(x, z, !!gate.dx) + VOXEL_SIZE) + 0.02, z);
      mesh.rotation.x = ride?.pitch ?? 0;
      this.trafficGroup.add(mesh);
      this.trafficAgents.push({
        id,
        kind,
        trip,
        points,
        mesh,
        segment: 0,
        progress: 0,
        velocity: 0,
        speed: kind === "sports_car" ? 2 : kind === "truck" || kind === "military_truck" ? 1.35 : 1.65,
        dwell: 0.25,
      });
      this.departureTimer = departureInterval(target, demand, state.timeOfDay);
      return;
    }
    this.departureTimer = 0.3;
  }

  private stepAmbientCars(dt: number) {
    this.dispatchAmbientCar(dt);
    const state = this.gameState;
    const loads = getTrafficLoadMap(this.gameState);
    const grip = state.weather === "storm" ? 0.65 : state.weather === "rain" ? 0.82 : 1;
    for (let i = this.trafficAgents.length - 1; i >= 0; i--) {
      const car = this.trafficAgents[i];
      const a = car.points[car.segment],
        b = car.points[car.segment + 1];
      if (!b) {
        car.dwell -= dt;
        if (car.dwell <= 0) {
          this.trafficGroup.remove(car.mesh);
          this.trafficAgents.splice(i, 1);
          const fleet = trafficFleetTarget(
            this.roadTrips!,
            state.population,
            state.metrics.trafficTrips,
            this.isSoftwareGl ? 22 : 60,
            state.timeOfDay,
          );
          // A completed journey frees its fleet slot after the driver has spent time at the destination.
          this.availableAfter.push(
            this.carClock + departureInterval(fleet, state.metrics.trafficTrips, state.timeOfDay),
          );
        }
        continue;
      }
      const dx = b.x - a.x,
        dz = b.z - a.z,
        length = Math.hypot(dx, dz);
      const tx = b.tile[0] - a.tile[0],
        tz = b.tile[1] - a.tile[1];
      let room = Infinity;
      if (tx || tz) {
        registerRoadDemand(state, b.tile[0], b.tile[1], tx, tz, dt);
        if (car.progress <= 0.4 && !roadTravelOpen(state, b.tile[0], b.tile[1], tx, tz))
          room = Math.max(0, 0.36 - car.progress) * length;
      }
      // Leave space behind vehicles advancing along the same carriageway, including at a stop line.
      for (const other of this.trafficAgents) {
        if (other === car) continue;
        const aheadX = (other.mesh.position.x - car.mesh.position.x) / TILE_SIZE;
        const aheadZ = (other.mesh.position.z - car.mesh.position.z) / TILE_SIZE;
        const along = (aheadX * dx + aheadZ * dz) / length,
          sideways = Math.abs(aheadX * dz - aheadZ * dx) / length;
        if (along <= 0.002 || along > 0.72 || sideways > 0.13) continue;
        const start = other.points[other.segment],
          end = other.points[other.segment + 1];
        if (end && (end.x - start.x) * dx + (end.z - start.z) * dz > 0)
          room = Math.min(room, Math.max(0, along - 0.34 / grip));
      }
      const load = loads.get(tileKey(...a.tile)) ?? 0;
      const flow = Math.max(0.3, 1 / (1 + Math.max(0, load - 0.85) * 2.2));
      const cruise = car.speed * grip * flow;
      if (car.segment === car.points.length - 2) room = Math.min(room, (1 - car.progress) * length);
      const movement = advanceCarSegment(car.progress, car.velocity, length, cruise, room, dt, grip);
      car.progress = movement.progress;
      car.velocity = movement.velocity;
      const wx = (a.x + dx * car.progress) * TILE_SIZE,
        wz = (a.z + dz * car.progress) * TILE_SIZE;
      const angle = Math.atan2(dx, dz) - car.mesh.rotation.y;
      const turn = Math.min(1, dt * 12);
      car.mesh.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * turn;
      const ride = this.gradedRide(wx, wz, car.mesh.rotation.y);
      const deck = ride?.height ?? this.streetHeight(wx, wz, Math.abs(dx) > Math.abs(dz)) + VOXEL_SIZE;
      car.mesh.position.set(wx, deck + 0.02, wz);
      car.mesh.rotation.x = ride?.pitch ?? 0;
      if (car.progress >= 1 - 0.00001) {
        car.segment++;
        car.progress = 0;
      }
    }
  }

  private gradedRide(wx: number, wz: number, heading: number, reach = .32) {
    const [gx, gz] = worldToGrid(wx, wz);
    const street = this.streets.get(tileKey(gx, gz));
    const alongX = wx - (gx + .5) * TILE_SIZE, alongZ = wz - (gz + .5) * TILE_SIZE;
    if (!street?.grade && Math.max(Math.abs(alongX), Math.abs(alongZ)) < TILE_SIZE / 2 - reach) return;
    const dx = Math.sin(heading), dz = Math.cos(heading), eastWest = Math.abs(dx) > Math.abs(dz);
    const axleTile = (offset: number) => tileKey(...worldToGrid(wx + dx * offset, wz + dz * offset));
    if (!street?.grade && !this.streets.get(axleTile(reach))?.grade && !this.streets.get(axleTile(-reach))?.grade) return;
    return roadVehicleContact(reach, offset => {
      const key = axleTile(offset);
      if (!this.streets.has(key)) {
        const lot = this.renderLayout.occupancy.get(key);
        const parcel = lot && this.renderLayout.parcels.get(lot.id);
        if (parcel) return parcel.baseY + VOXEL_SIZE;
      }
      return this.streetHeight(wx + dx * offset, wz + dz * offset, eastWest) + VOXEL_SIZE;
    });
  }

  public advanceStreetTraffic(seconds: number): void {
    this.farmActivity.update(this.gameState,seconds);
    // Keep lane following and braking stable when the simulation runs faster or steps a whole second.
    for (let left = seconds; left > 0; left -= .08) {
      const delta = Math.min(left, .08);
      this.stepTrafficAndVillagers(delta, this.carClock + delta);
    }
  }

  private stepTrafficAndVillagers(dt: number, elapsed: number): void {
    this.stepAmbientCars(dt);
    const roadSet = this.cachedRoadSet;
    const dirs: [number, number][] = [[1,0],[-1,0],[0,1],[0,-1]];

    for (const v of this.villagerAgents) {
      if (roadSet.size === 0) continue;
      const mayWalk = roadTravelOpen(this.gameState,v.nextGx,v.nextGz,v.dirX,v.dirZ);
      if (mayWalk || v.progress>.4) v.progress += dt * v.speed;
      else v.progress=Math.max(v.progress,Math.min(.36,v.progress+dt*v.speed));
      if (v.progress >= 1) {
        v.gx = v.nextGx;
        v.gz = v.nextGz;
        v.progress = 0;

        if (!roadSet.has(`${v.gx},${v.gz}`)) {
          const first = roadSet.values().next().value as string;
          const [fx, fz] = first.split(",").map(Number);
          v.gx = fx;
          v.gz = fz;
        }

        const validDirs = dirs.filter(([dx, dz]) => roadSet.has(`${v.gx + dx},${v.gz + dz}`) && roadConnectionOpen(this.gameState, v.gx, v.gz, dx, dz, this.renderLayout.occupancy) && this.canTurn(v.gx, v.gz, v.dirX, dx));
        const nonReverse = validDirs.filter(([dx, dz]) => !(dx === -v.dirX && dz === -v.dirZ));
        const choices = nonReverse.length > 0 ? nonReverse : validDirs;
        if (choices.length > 0) {
          const [nx, nz] = choices[Math.floor(Math.random() * choices.length)];
          v.dirX = nx;
          v.dirZ = nz;
          v.nextGx = v.gx + nx;
          v.nextGz = v.gz + nz;
        } else {
          v.nextGx = v.gx;
          v.nextGz = v.gz;
        }
      }

      const [x0, z0] = gridToWorldCenter(v.gx, v.gz, 1, 1);
      const [x1, z1] = gridToWorldCenter(v.nextGx, v.nextGz, 1, 1);
      const wx = THREE.MathUtils.lerp(x0, x1, v.progress);
      const wz = THREE.MathUtils.lerp(z0, z1, v.progress);
      const perpX = -v.dirZ * v.sidewalkOffset;
      const perpZ = v.dirX * v.sidewalkOffset;
      const [vx, vz] = this.resolveBuildingCollision(wx + perpX, wz + perpZ, 0.36);

      const stride = Math.sin(elapsed * 8.5 + v.phase);
      const vDeck = this.streetHeight(vx, vz, v.dirX !== 0);
      v.root.position.set(vx, VOXEL_SIZE + vDeck + Math.abs(stride) * 0.04, vz);
      const targetVAngle = Math.atan2(v.dirX, v.dirZ);
      const vDiff = Math.atan2(
        Math.sin(targetVAngle - v.facingAngle),
        Math.cos(targetVAngle - v.facingAngle),
      );
      v.facingAngle += vDiff * Math.min(1, dt * 11);
      v.root.rotation.y = v.facingAngle;
      v.leftLeg.rotation.x = stride * 0.55;
      v.rightLeg.rotation.x = -stride * 0.55;
      v.leftArm.rotation.x = -stride * 0.45;
      v.rightArm.rotation.x = stride * 0.45;
    }
  }

  private resolveBuildingCollision(wx: number, wz: number, margin = 0.45): [number, number] {
    return this.renderLayout.blockers.resolve(wx, wz, margin);
  }

  // ===================== ANIMATION & RENDER LOOP =====================

  private get graphicsPaused(): boolean {
    return this.disposed || this.graphicsFailed || this.contextLost;
  }

  private stopRenderLoop(): void {
    window.cancelAnimationFrame(this.frameId);
    this.frameId = 0;
    window.cancelAnimationFrame(this.interactionFrameId);
    this.interactionFrameId = 0;
    this.pointerMoves.length = 0;
    this.idlePointerMove = undefined;
    if (this.frameFence) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (!gl.isContextLost()) gl.deleteSync(this.frameFence);
      this.frameFence = null;
    }
  }

  private cancelGraphicsInput(): void {
    this.activePointers.clear();
    this.isPointerDown = this.isDraggingCamera = this.hadMultiTouch = false;
    this.lastPinchDist = this.lastPinchAngle = this.lastPinchMid = null;
    this.cancelPendingOnTap = false;
    this.bulkHasDragged = false;
    this.bulkLastGrid = null;
    this.bulkStrokeIds.clear();
    this.worksStroke = [];
    this.worksAnchor = null;
    this.networkStroke = [];
    this.liveAqueductDraft = null;
    this.hoverGrid = null;
    this.onWindowBlur();
  }

  private pauseForContextLoss(statusMessage?: string): void {
    if (this.graphicsPaused) return;
    this.contextLost = true;
    if (this.phoneGraphics) {
      this.phoneReduced = true;
      this.parcelGpu?.lowerBudget(36 * 1024 * 1024);
      this.parcelGpu?.reset();
    }
    this.firstFrameAnnounced = false;
    this.stopRenderLoop();
    this.cancelGraphicsInput();
    this.callbacks.onGraphicsContextLost?.(statusMessage);
  }

  private handleGraphicsError(phase: string, error: unknown): void {
    if (this.disposed || this.graphicsFailed) return;
    if (this.renderer.getContext().isContextLost()) {
      this.pauseForContextLoss();
      return;
    }
    this.graphicsFailed = true;
    this.stopRenderLoop();
    this.cancelSculptGesture();
    this.callbacks.onGraphicsFailure?.(new Error(`Island 3D failed while ${phase}.`, { cause: error }));
  }

  private readonly onContextLost = (event: Event) => {
    event.preventDefault();
    this.pauseForContextLoss((event as WebGLContextEvent).statusMessage || undefined);
  };

  private readonly onContextRestored = () => {
    if (this.disposed || this.graphicsFailed || !this.contextLost) return;
    this.contextLost = false;
    try {
      // Three has reinitialized the GL bindings. Render targets have no CPU pixels
      // to upload, so regenerate the environment and shadow atlas before revealing 3D.
      this.buildEnvironment();
      this.renderer.shadowMap.needsUpdate = true;
      this.nextShadowAt = 0;
      this.shadowDirty = true;
      if (this.phoneReduced) {
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
        this.sunLight.shadow.mapSize.set(768, 768);
      }
      this.frameWindowSeconds = this.frameWindowCount = 0;
      this.onResize();
      const pending = this.pendingSceneState;
      this.pendingSceneState = undefined;
      if (pending) this.syncScene(pending.state, pending.selectedIds);
      this.clearNetworkStrokePreview();
      this.updateHoverOverlay();
      this.prepareInteractionShaders();
      this.frameAt = performance.now();
      this.scheduleNextFrame();
    } catch (error) {
      this.handleGraphicsError("restoring WebGL", error);
    }
  };

  private readonly renderFrame = () => {
    this.frameId = 0;
    if (this.graphicsPaused || document.hidden) return;
    try {
      if (this.renderer.getContext().isContextLost()) this.pauseForContextLoss();
      else {
        this.flushInteractionFrame();
        if (this.graphicsPaused) return;
        const now = performance.now();
        const interval = this.frameInterval(now);
        if (interval && this.firstFrameAnnounced && now - this.frameAt < interval - .9) {
          this.frameId = window.requestAnimationFrame(this.renderFrame);
        } else this.tick();
      }
    } catch (error) {
      this.handleGraphicsError("drawing a frame", error);
    }
  };

  private scheduleNextFrame(): void {
    if (this.graphicsPaused || document.hidden || this.frameId) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl.isContextLost()) {
      this.pauseForContextLoss();
      return;
    }
    if (!this.isSoftwareGl && !this.phoneGraphics) {
      this.frameId = window.requestAnimationFrame(this.renderFrame);
      return;
    }
    // Keep one submitted frame in flight on phones and software GL. The next
    // pointer sample can still update the camera while this fence is pending.
    const fence = this.frameFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (fence) gl.flush();
    const next = () => {
      if (this.graphicsPaused) return;
      try {
        if (gl.isContextLost()) {
          this.pauseForContextLoss();
          return;
        }
        if (fence && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
          this.frameId = window.requestAnimationFrame(next);
          return;
        }
        if (fence) gl.deleteSync(fence);
        this.frameFence = null;
        this.renderFrame();
      } catch (error) {
        this.handleGraphicsError("waiting for a rendered frame", error);
      }
    };
    this.frameId = window.requestAnimationFrame(next);
  }

  private pixelRatioLimit(): number {
    const max = this.isSoftwareGl || this.recovery ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    if (this.phoneGraphics) return phonePixelRatio(window.innerWidth, window.innerHeight, max, this.phoneReduced || this.recovery);
    return isWindowsDesktop() && desktopPreferences().graphics === "low" ? Math.min(max, .8) : max;
  }

  private notePhoneInput(): void {
    if (this.phoneGraphics) this.inputUntil = performance.now() + 320;
  }

  private frameInterval(now: number): number {
    if (this.phoneGraphics) return phoneFrameInterval(this.activePointers.size > 0 || this.keysDown.size > 0 || now < this.inputUntil);
    return isWindowsDesktop() ? 1000 / desktopPreferences().frameCap : 0;
  }

  private tuneResolution(dt: number): void {
    if (!dt || document.hidden) return;
    const targetMs = Math.max(1000 / 60, this.frameInterval(performance.now()));
    if (this.frameWindowTarget !== targetMs) {
      this.frameWindowTarget = targetMs;
      this.frameWindowSeconds = this.frameWindowCount = 0;
    }
    // Measure wall-clock frame time. Clamped animation time made slow scenes wait for 15 frames
    // before applying the resolution budget, which can take tens of seconds on software graphics.
    this.frameWindowSeconds += Math.min(1, dt);
    this.frameWindowCount++;
    if (this.frameWindowSeconds < 1.5 || this.frameWindowCount < 4) return;
    const frameMs = 1000 * this.frameWindowSeconds / this.frameWindowCount;
    this.frameWindowSeconds = 0;
    this.frameWindowCount = 0;
    const w = window.innerWidth, h = window.innerHeight;
    const native = this.pixelRatioLimit();
    const floor = Math.min(native, this.isSoftwareGl ? .68 : Math.max(.6, Math.min(.85, Math.sqrt(950_000 / (w * h)))));
    const current = this.renderer.getPixelRatio();
    let next = current;
    if (current > native) next = native;
    else if (frameMs > Math.max(22, targetMs * 1.26)) next = Math.max(floor, current * .85);
    else if (frameMs < targetMs * 1.09 && this.elapsed - this.resolutionChangeAt > 30) next = Math.min(native, current / .85);
    if (Math.abs(current - next) < .01) return;
    // Only the 3D buffer changes. The DOM, pointer coordinates and camera retain their CSS size.
    this.renderer.setDrawingBufferSize(w, h, next);
    this.resolutionChangeAt = this.elapsed;
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    if (this.editMarker?.visible && now > this.editMarkerUntil && this.renderer.info.render.frame > this.editMarkerFrame) {
      this.editMarker.visible = false;
    }
    const frameSeconds = document.hidden ? 0 : (now - this.frameAt) / 1000;
    const dt = Math.min(0.25, frameSeconds);
    this.frameAt = now;
    const elapsed = this.elapsed += dt;
    this.serviceClock += dt * (this.gameState.playSpeed ?? 1);
    this.tuneResolution(frameSeconds);
    if (isWindowsDesktop() && !this.isSoftwareGl && !this.recovery) {
      const enabled=desktopPreferences().shadows;
      if(this.renderer.shadowMap.enabled!==enabled) {
        this.renderer.shadowMap.enabled=enabled;
        this.renderer.shadowMap.needsUpdate=enabled;
        this.nextShadowAt=0;
        this.shadowDirty=true;
      }
    }
    this.updateBuildingPulse(performance.now());
    this.stepLiveGesture();

    const reducedMotion = this.reduceMotion?.matches ?? false;
    const waterTime = reducedMotion ? 0 : elapsed;
    this.engineering.animate(this.gameState, waterTime);
    this.templeLights.update(this.gameState, this.placedEntries, elapsed);
    this.handleKeyboardNavigation(dt);
    if (this.constructionTarget && !this.activePointers.size && !this.keysDown.size && !this.following && this.cameraMode !== "walk") {
      this.target.lerp(this.constructionTarget, 1 - Math.exp(-dt * 4.2));
      this.spherical.radius += (Math.min(64, Math.max(28, this.spherical.radius)) - this.spherical.radius) * dt * 2;
      if (this.target.distanceToSquared(this.constructionTarget) < .065) this.stopWatchingConstruction();
      this.updateCameraTransform();
    }

    const displayTime = this.defenseClock.sample(elapsed, this.gameState.gameOver ? 0 : this.gameState.playSpeed ?? 1);

    // Animate rotors, boats bobbing, merge/place squash-stretch, and badges
    for (const {el, entry} of this.placedGroup.animated.values()) {
      const grp = entry.group;
      const display: DefenseDisplay | undefined = grp.userData.defenseDisplay;
      const parts = grp.userData.rotorList as MovingPart[] | undefined;
      const distanceSquared = this.camera.position.distanceToSquared(grp.position);
      const pixelsPerWorldUnit = this.camera.projectionMatrix.elements[5] * this.canvas.height * .5 /
        Math.sqrt(Math.max(1, distanceSquared));
      const projectedHeight = Math.max(entry.topY, 1) * pixelsPerWorldUnit;
      // Far decorative parts are evaluated less often while their full mesh stays visible.
      entry.smallOnScreen = projectedHeight < (entry.smallOnScreen ? 24 : 16);
      const cosmeticDt = elapsed - (entry.cosmeticAt ?? elapsed - dt);
      const updateCosmetics = !entry.smallOnScreen || cosmeticDt >= .12;
      if (updateCosmetics) entry.cosmeticAt = elapsed;
      if (display && entry.displaySeed !== undefined && updateCosmetics) {
        const reduced = this.reduceMotion?.matches ?? false;
        if (el.onFire || el.disrepair || !el.connected) {
          poseDefenseDisplay(display, "idle", 0, reduced);
        } else if (displayTime.alert !== undefined) {
          const second = el.defId === "drone_swarm_base"
            ? alertFormationSecond(displayTime.play, displayTime.alert, entry.displaySeed) : displayTime.alert;
          poseDefenseDisplay(display, "alert", second, reduced);
        } else if (displayTime.returnAmount > 0) {
          const second = el.defId === "drone_swarm_base"
            ? alertFormationSecond(displayTime.play, displayTime.lastAlert, entry.displaySeed) : displayTime.lastAlert;
          poseDefenseDisplay(display, "alert", second, reduced, displayTime.returnAmount);
        } else {
          const exercise = el.defId === "drone_swarm_base"
            ? nextExerciseSecond(displayTime.play, displayTime.sinceReturn, entry.displaySeed) : -1;
          poseDefenseDisplay(display, exercise < 0 ? "idle" : "training", exercise, reduced);
        }
      }

      const animateEraDetail = this.appearanceEra === "original" ||
        (!this.reduceMotion?.matches && distanceSquared < 120 * 120);
      if (parts && updateCosmetics && animateEraDetail) {
        const windMul = 0.45 + (this.gameState.windSpeed ?? 1.0) * 0.75;
        const powered = el.connected && !el.disrepair && !el.onFire ? 1 : 0.15;
        // Keyframed parts run on the world clock, offset per parcel so neighbors don't move in lockstep.
        stepParts(parts, cosmeticDt, elapsed + ((el.gx * 7 + el.gz * 13) % 20), { windMul, power: powered, reduced: this.reduceMotion?.matches });
      }

      const previousY=grp.position.y, wasScaling=grp.scale.y!==1 || grp.scale.x!==1;
      const baseY = ((grp.userData.baseY as number) || 0) + (this.sculptNatureOffsets.get(el.id) ?? 0);
      const steadyWaterArt = reducedMotion && islandExpansionIds.has(el.defId);
      if (grp.userData.bobOnWater && !steadyWaterArt) {
        grp.position.y = baseY + Math.sin(elapsed * 1.9 + el.gx * 0.7 + el.gz * 0.5) * 0.09;
      } else {
        grp.position.y = baseY;
      }

      // Interpolate between simulation snapshots so construction rises smoothly on each rendered frame.
      const progress = el.animProgress > 0
        ? Math.max(0, el.animProgress - (elapsed - (entry.progressAt ?? elapsed)) * (this.gameState.playSpeed ?? 1) * 1.9)
        : 0;
      if (progress > 0.001 && el.animKind === "place" && entry.isBuilding) {
        const t = 1 - progress; // 0 -> 1
        const c1 = 1.70158;
        const c3 = c1 + 1;
        const ease = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        grp.scale.set(1, Math.max(0.03, ease), 1);
      } else if (progress > 0.001) {
        const t = 1 - progress; // 0 -> 1
        const bounce = Math.sin(t * Math.PI * 2.2) * Math.exp(-t * 3.2);
        const amp = el.animKind === "merge" ? 0.38 : 0.22;
        const sy = Math.max(0.2, 1 + bounce * amp);
        const sxz = Math.max(0.4, 1 - bounce * amp * 0.42);
        grp.scale.set(sxz, sy, sxz);
      } else if (wasScaling) {
        grp.scale.set(1, 1, 1);
      }

      const voyage = this.gameState.mobility?.voyages[el.id];
      if (voyage) {
        const p = voyagePlacement(this.gameState, voyage.position, voyage.status === "Submerged", this.activeTravel);
        const blend = 1 - Math.exp(-dt*14);
        grp.position.x += (p.x - grp.position.x) * blend;
        grp.position.z += (p.z - grp.position.z) * blend;
        grp.position.y = p.y + (steadyWaterArt ? 0 : Math.sin(elapsed * 1.5) * .06);
        const turn=voyage.heading-grp.rotation.y;
        grp.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
      }
      if (voyage || previousY!==grp.position.y || el.animProgress>0.001 || wasScaling) grp.updateMatrix();
      if (entry.disrepairBadge?.visible) {
        entry.disrepairBadge.rotation.y = elapsed * 2.4;
        entry.disrepairBadge.rotation.x = Math.sin(elapsed * 3.2) * 0.35;
        entry.disrepairBadge.updateMatrix();
      }
      if (entry.disconnectBadge?.visible) {
        entry.disconnectBadge.rotation.y = -elapsed * 1.8;
        entry.disconnectBadge.updateMatrix();
      }
    }

    this.mobilityVisuals.update(this.gameState, dt, this.activeTravel, this.serviceClock);
    if (this.following && this.cameraMode !== "walk") {
      const p = this.mobilityVisuals.position(this.following) ?? this.placedEntries.get(this.following)?.group.position;
      if (p) {
        this.target.lerp(p, 1-Math.exp(-dt*8));
        this.updateCameraTransform();
      } else {
        this.followService();
      }
    }
    // Traffic & Villagers
    this.trafficSyncAccum += dt;
    if (this.trafficSyncAccum >= 1.25) {
      this.trafficSyncAccum = 0;
      this.syncAutonomousTrafficAndVillagers();
    }
    this.advanceStreetTraffic(dt * (this.gameState.playSpeed ?? 1));

    // Day/Night Atmosphere + Weather Clouds, Rain & Lightning
    this.updateDayNightAndWeather(dt, elapsed);

    // Active Crime Robberies & Dispatched Police Cars
    this.stepCrimeAnimations(dt, elapsed);

    // Active Invasion Units (Ships, Tanks, Soldiers) & Island Defenders
    this.stepAttackAnimations(dt, elapsed);

    // Optional 360-degree continuous spin
    if (this.autoSpin360 && this.cameraMode !== "walk") {
      this.spherical.theta += dt * 0.42;
      this.updateCameraTransform();
    }

    // Smoke plumes, steam & blinking beacons
    this.plumes.update(elapsed, (this.gameState.windSpeed ?? 1) * 0.9, this.isSoftwareGl || this.phoneGraphics);
    this.stepBeacons(elapsed, reducedMotion);
    this.farmActivity.animateHerds(elapsed);
    this.patrolCraft.update(this.gameState, dt, elapsed, this.renderLayout.occupancy);

    // Fire voxels, destruction rubble & celebration particles
    this.emitFireVoxels(dt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.fxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 5.5;
      p.mesh.rotation.y += dt * 4.2;
      if (p.mesh.position.y < 0.1 && p.gravity > 0) {
        p.mesh.position.y = 0.1;
        p.vy = Math.abs(p.vy) * 0.42;
        p.vx *= 0.72;
        p.vz *= 0.72;
      }
      const fade = 1 - p.life / p.maxLife;
      p.mesh.scale.multiplyScalar(Math.pow(fade > 0.3 ? 0.995 : 0.92, dt * 60));
    }

    // Expanding ground shockwave crater rings from destroyed buildings
    for (let i = this.shockwaveRings.length - 1; i >= 0; i--) {
      const sw = this.shockwaveRings[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.fxGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaveRings.splice(i, 1);
        continue;
      }
      const prog = sw.life / sw.maxLife;
      const sc = THREE.MathUtils.lerp(0.6, sw.maxScale, 1 - Math.pow(1 - prog, 2));
      sw.mesh.scale.set(sc, sc, 1);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.85;
    }

    // This light is anchored to the island. Moving the camera does not change its shadow map.
    const shadowMotion = !this.phoneGraphics && (this.placedGroup.animated.size || this.trafficAgents.length);
    if (this.renderer.shadowMap.enabled && elapsed >= this.nextShadowAt &&
        (this.shadowDirty || shadowMotion || this.sunLight.position.distanceToSquared(this.lastShadowLight) > (this.phoneGraphics ? 7 : .25))) {
      this.renderer.shadowMap.needsUpdate = true;
      this.lastShadowLight.copy(this.sunLight.position);
      this.shadowRefreshes++;
      this.shadowDirty = false;
      this.nextShadowAt = elapsed + (this.phoneGraphics ? .8 : this.gameState.elements.length >= 350 ? .24 : .12);
    }
    const shadows = this.renderer.shadowMap;
    this.placedGroup.prepareFrame(this.camera, shadows.enabled && (shadows.autoUpdate || shadows.needsUpdate));
    this.parcelGpu?.beginFrame(now);
    this.renderer.render(this.scene, this.camera);
    this.parcelGpu?.trim();
    this.graphicsFrameBytes = this.pendingUploadBytes;
    this.pendingUploadBytes = 0;
    if (this.renderer.getContext().isContextLost()) {
      this.pauseForContextLoss();
      return;
    }
    this.projectSelectionRing();
    if (this.interactionShadersPending) {
      this.scheduleNextFrame();
      return;
    }
    if (!this.firstFrameAnnounced) {
      this.firstFrameAnnounced = true;
      this.callbacks.onFirstFrame?.();
    }
    if (!this.openingFrameAnnounced) {
      this.openingFrameAnnounced = true;
      const first = new IslandFirstFrame();
      window.dispatchEvent(first);
      // Another expensive 3D draw competes with the reveal on phones and software GPUs.
      // Keep this real frame visible and resume from the current state when the overlay leaves.
      if (first.reveal) {
        const resume = () => {
          this.frameAt = performance.now();
          this.scheduleNextFrame();
        };
        void first.reveal.then(resume, resume);
        return;
      }
    }
    this.scheduleNextFrame();
  }

  // ===================== WEATHER, DAY/NIGHT, HEATMAPS, CRIME & INVASION VISUALS =====================

  private buildWeatherVisuals(): void {
    const count = this.isSoftwareGl || this.phoneGraphics ? 6 : 12;
    for (let i = 0; i < count; i++) {
      const cg = new THREE.Group();
      const blocks = 3 + (i % 3);
      for (let b = 0; b < blocks; b++) {
        const m = new THREE.Mesh(this.unitCubeGeo, this.cloudMaterial);
        m.scale.set(7 + (b % 2) * 4, 2.4 + (b === 1 ? 1.4 : 0), 5 + ((b + i) % 3) * 2);
        m.position.set((b - 1) * 4.5, b === 1 ? 1.1 : 0, (b % 2) * 2.1);
        cg.add(m);
      }
      cg.position.set(-140 + i * 26, 46 + (i % 4) * 5, -90 + ((i * 37) % 180));
      cg.userData.speed = 2.4 + (i % 4) * 0.75;
      this.weatherGroup.add(cg);
      this.cloudMeshes.push(cg);
    }

    const rainMat = new THREE.MeshBasicMaterial({ color: 0x9cd8ff, transparent: true, opacity: 0.65 });
    const rainCount = this.isSoftwareGl || this.phoneGraphics ? 70 : 170;
    for (let i = 0; i < rainCount; i++) {
      this.rainDrops.push(new THREE.Vector3((Math.random() - .5) * 190, Math.random() * 44, (Math.random() - .5) * 190));
    }
    const rain = this.rain = new THREE.InstancedMesh(this.unitCubeGeo, rainMat, rainCount);
    rain.count = 0;
    rain.visible = false;
    rain.frustumCulled = false; // Drops wrap around the moving camera target.
    rain.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.weatherGroup.add(rain);
  }

  private updateDayNightAndWeather(dt: number, elapsed: number): void {
    const tod = this.gameState.timeOfDay ?? 10.5;
    const weather = this.gameState.weather ?? "clear";
    const intensity = THREE.MathUtils.clamp(this.gameState.weatherIntensity ?? 1.0, 0.25, 1.5);
    const wind = THREE.MathUtils.clamp(this.gameState.windSpeed ?? 1.0, 0.1, 2.6);

    // Sun angle across 24h (6:00 = sunrise, 12:00 = zenith, 18:00 = sunset, 0:00 = midnight)
    const sunRad = ((tod - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunRad); // -1 midnight .. +1 noon
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.25) / 0.65, 0, 1);
    const duskFactor = Math.exp(-Math.pow(sunElev / 0.22, 2)); // peaks around sunrise & sunset

    // Night window glow factor
    voxelNightUniform.value = THREE.MathUtils.clamp(1 - dayFactor * 1.15, 0, 1);

    // Move directional sun/moon light
    if (sunElev >= -0.08) {
      this.sunLight.position.set(Math.cos(sunRad) * 125, Math.max(18, sunElev * 135), 72);
    } else {
      this.sunLight.position.set(-Math.cos(sunRad) * 105, Math.max(25, -sunElev * 110), -68);
    }

    const baseDim = weather === "storm" ? 0.52 : weather === "rain" ? 0.66 : weather === "cloudy" ? 0.84 : 1.0;
    const weatherDim = THREE.MathUtils.lerp(1.0, baseDim, Math.min(1.25, intensity));

    // Sky & Fog Colors
    const daySky = new THREE.Color(weather === "storm" ? 0x5c7288 : weather === "rain" ? 0x7f9bb3 : weather === "cloudy" ? 0xa3cbe6 : 0xc2e9ff);
    const duskSky = new THREE.Color(0xf2a36e);
    const nightSky = new THREE.Color(weather === "storm" ? 0x0b1220 : 0x101c36);

    this.skyBgColor.copy(nightSky).lerp(daySky, dayFactor).lerp(duskSky, duskFactor * 0.65);

    if (weather === "storm") {
      this.lightningCooldown -= dt * intensity;
      if (this.lightningCooldown <= 0) {
        this.triggerLightningStrike();
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 6.5);
      this.skyBgColor.lerp(new THREE.Color(0xeef6ff), this.lightningFlash * 0.78);
    }

    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.055, 0.28, dayFactor) * weatherDim;
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.90, 0.97, dayFactor);
    this.engineering.waterUniforms.uDaylight.value = dayFactor;
    this.scene.background = this.skyBgColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.fogColor.copy(this.skyBgColor);
      this.scene.fog.color.copy(this.fogColor);
      const baseFog = weather === "storm" ? 0.0044 : weather === "rain" ? 0.0034 : weather === "cloudy" ? 0.0026 : 0.0021;
      this.scene.fog.density = THREE.MathUtils.lerp(0.0021, baseFog, Math.min(1.3, intensity));
    }

    const sunDayCol = new THREE.Color(0xfff3db);
    const sunDuskCol = new THREE.Color(0xff9a52);
    const moonCol = new THREE.Color(0x6d93d6);
    this.sunLight.color.copy(moonCol).lerp(sunDayCol, dayFactor).lerp(sunDuskCol, duskFactor * 0.7);
    this.sunLight.intensity =
      (THREE.MathUtils.lerp(0.58, 2.25, dayFactor) + this.lightningFlash * 2.8) * weatherDim;
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.32, 0.88, dayFactor) * weatherDim;
    this.hemiLight.color.setHex(0x748cba).lerp(new THREE.Color(0xf0f8ff), dayFactor);
    this.bounceLight.intensity = THREE.MathUtils.lerp(0.18, 0.42, dayFactor);

    // Clouds modulated by intensity & windSpeed
    const showClouds = weather !== "clear" || dayFactor > 0.2;
    const cloudCol =
      weather === "storm"
        ? 0x4b5563
        : weather === "rain"
          ? 0x6b7280
          : weather === "cloudy"
            ? 0xdce4ee
            : 0xffffff;
    const cloudOpacity = Math.min(0.98, (weather === "clear" ? 0.45 : weather === "cloudy" ? 0.85 : 0.94) * (0.65 + intensity * 0.35));
    const cloudMode = isWindowsDesktop() ? desktopPreferences().clouds : "full";
    const maxVisibleClouds = cloudMode === "off" ? 0 : Math.max(2, Math.round(this.cloudMeshes.length *
      Math.min(1, 0.4 + intensity * 0.55) * (cloudMode === "simplified" ? .42 : 1)));
    this.cloudMaterial.color.setHex(cloudCol);
    this.cloudMaterial.opacity = cloudOpacity;

    for (let i = 0; i < this.cloudMeshes.length; i++) {
      const cg = this.cloudMeshes[i];
      cg.visible = showClouds && i < maxVisibleClouds && (weather !== "clear" || i % 2 === 0);
      if (!cg.visible) continue;
      cg.position.x += ((cg.userData.speed as number) || 2.5) * wind * (weather === "storm" ? 1.85 : 1) * dt;
      if (cg.position.x > 165) cg.position.x = -165;
    }

    // Raindrops modulated by intensity & windSpeed
    const isRaining = weather === "rain" || weather === "storm";
    const fallSpd = (weather === "storm" ? 54 : 38) * (0.75 + intensity * 0.3);
    const rain = this.rain;
    if (rain) {
      rain.count = isRaining ? Math.round(this.rainDrops.length * Math.min(1, intensity * .8)) : 0;
      rain.visible = rain.count > 0;
      for (let i = 0; i < rain.count; i++) {
        const drop = this.rainDrops[i];
        drop.y -= fallSpd * dt;
        drop.x += (weather === "storm" ? 8 : 2.5) * wind * dt;
        if (drop.y < 0) {
          drop.set(this.target.x + (Math.random() - .5) * 140, 42 + Math.random() * 8, this.target.z + (Math.random() - .5) * 140);
        }
        rain.setMatrixAt(i, this.rainMatrix.setPosition(drop));
      }
      if (rain.visible) rain.instanceMatrix.needsUpdate = true;
    }

    void elapsed;
  }

  private rebuildHeatmapOverlay(signature?: string): void {
    const state=this.gameState,kind=this.activeHeatmap;
    // Channel dimensions, entrances and lanes do not change between city edits.
    // Live services refresh once a second even when the player holds the camera still.
    const staticLayer=kind==="clearance"||kind==="neighbors"||kind==="lanes";
    const trafficClock = kind === "traffic" ? "|" + Math.round(state.timeOfDay * 12) + "|" + state.metrics.trafficTrips : "";
    const key=kind==="none"?"none":kind+"|"+(signature ?? this.travelKey)+(staticLayer?"":"|"+Math.floor(state.activePlaySec))+trafficClock;
    if(this.heatmapKey===key)return;
    this.heatmapKey=key;
    for (const ch of [...this.heatmapGroup.children]) {
      this.heatmapGroup.remove(ch);
      if (ch instanceof THREE.Mesh) {
        (ch.material as THREE.Material).dispose();
        ch.geometry.dispose();
        if (ch instanceof THREE.InstancedMesh) ch.dispose();
      }
    }
    if (this.activeHeatmap === "none") return;

    const samples = computeHeatmapCells(this.gameState, this.activeHeatmap);
    if (samples.length === 0) return;
    const tileGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.94, TILE_SIZE * 0.94);
    tileGeo.rotateX(-Math.PI / 2);

    const goodCol = new THREE.Color(0x22c55e);
    const midCol = new THREE.Color(0xf59e0b);
    const badCol = new THREE.Color(0xef4444);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false });
    const inst = new THREE.InstancedMesh(tileGeo, mat, samples.length);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    samples.forEach((s, i) => {
      if (s.score >= 0) col.copy(midCol).lerp(goodCol, s.score);
      else col.copy(midCol).lerp(badCol, Math.min(1, Math.abs(s.score)));
      const [wx, wz] = gridToWorldCenter(s.gx, s.gz, 1, 1);
      const cell=getTerrainCell(this.gameState,s.gx,s.gz),k=tileKey(s.gx,s.gz);
      const y=this.activeHeatmap==="flow"?this.gameState.infrastructure?.conduits[k]?.height:this.activeHeatmap==="lanes"?this.gameState.infrastructure?.spans[k]?.deck:undefined;
      m4.makeTranslation(wx, (y??(cell.depth?cell.waterLevel:cell.elevation))+.12, wz);
      inst.setMatrixAt(i, m4);
      inst.setColorAt(i, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.renderOrder = 2;
    this.heatmapGroup.add(inst);
  }

  // ===================== SMOKE PLUMES & BLINKING BEACONS =====================

  private rebuildSmokeOutlets(): void {
    const outlets: ChimneyOutlet[] = [];
    for (const [id, entry] of this.smokeEntries) {
      if (!entry.smokeActive) continue;
      const points = entry.group.userData.smokePoints as [number, number, number, ChimneyOutlet["kind"]][];
      points.forEach(([x, y, z, kind], index) => {
        outlets.push({ id: id + ":" + index, group: entry.group, local: new THREE.Vector3(x, y, z), kind });
      });
    }
    this.plumes.setOutlets(outlets);
  }

  private rebuildBeacons(): void {
    const beacons: { pos: THREE.Vector3; col: string; steadyWhenReduced: boolean }[] = [];
    for (const [id, entry] of this.beaconEntries) {
      const el = this.sceneSites.get(id);
      if (!el) continue;
      const bl = (entry.group.userData.blinkers as [number, number, number, string][]) ?? [];
      if (bl.length) {
        const steadyWhenReduced = islandExpansionIds.has(el.defId);
        for (const [x, y, z, c] of bl) {
          beacons.push({ pos: entry.group.localToWorld(new THREE.Vector3(x, y, z)), col: c, steadyWhenReduced });
        }
      }
    }
    const bKey = beacons.map((b) => `${b.pos.x.toFixed(1)},${b.pos.y.toFixed(1)},${b.pos.z.toFixed(1)}${b.col}${Number(b.steadyWhenReduced)}`).join("|");
    if (bKey === this.blinkKey) return;
    this.blinkKey = bKey;
    if (this.blinkMesh) {
      this.fxGroup.remove(this.blinkMesh);
      this.blinkMesh.dispose();
      (this.blinkMesh.material as THREE.Material).dispose();
      this.blinkMesh = null;
    }
    if (beacons.length === 0) return;
    const mesh = new THREE.InstancedMesh(this.unitCubeGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), beacons.length);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    const reducedMotion = this.reduceMotion?.matches ?? false;
    this.blinkStates = new Uint8Array(beacons.length).fill(2);
    beacons.forEach((b, i) => {
      const steady = reducedMotion && b.steadyWhenReduced;
      const scale = steady ? 0.26 : 0.22;
      if (steady) this.blinkStates[i] = 1;
      m4.makeScale(scale, scale, scale).setPosition(b.pos);
      mesh.setMatrixAt(i, m4);
      col.set(PALETTE[b.col] ?? b.col);
      col.multiplyScalar(1.6);
      mesh.setColorAt(i, col);
    });
    mesh.frustumCulled = false;
    mesh.userData.positions = beacons.map((b) => b.pos);
    mesh.userData.steadyWhenReduced = beacons.map((b) => b.steadyWhenReduced);
    this.blinkPhases = beacons.map(() => Math.random());
    this.fxGroup.add(mesh);
    this.blinkMesh = mesh;
  }

  private stepBeacons(elapsed: number, reducedMotion: boolean): void {
    // Beacons: crisp on/off blink, a little desynchronised
    if (this.blinkMesh) {
      const positions = this.blinkMesh.userData.positions as THREE.Vector3[];
      const steadyWhenReduced = this.blinkMesh.userData.steadyWhenReduced as boolean[];
      const m4 = new THREE.Matrix4();
      let changed = false;
      for (let i = 0; i < positions.length; i++) {
        const on = (reducedMotion && steadyWhenReduced[i]) || (elapsed * 0.9 + this.blinkPhases[i]) % 1 < 0.42;
        if (this.blinkStates[i] === Number(on)) continue;
        this.blinkStates[i] = Number(on);
        changed = true;
        const sc = on ? 0.26 : 0.001;
        m4.makeScale(sc, sc, sc).setPosition(positions[i]);
        this.blinkMesh.setMatrixAt(i, m4);
      }
      if (changed) this.blinkMesh.instanceMatrix.needsUpdate = true;
    }

  }

  private createCriminalGroup() {
    const root = new THREE.Group();

    const leftLeg = new THREE.Mesh(this.unitCubeGeo, this.crimeDarkMat);
    leftLeg.scale.set(0.1, 0.28, 0.12);
    leftLeg.position.set(-0.07, 0.14, 0);
    root.add(leftLeg);

    const rightLeg = new THREE.Mesh(this.unitCubeGeo, this.crimeDarkMat);
    rightLeg.scale.set(0.1, 0.28, 0.12);
    rightLeg.position.set(0.07, 0.14, 0);
    root.add(rightLeg);

    const torso = new THREE.Mesh(this.unitCubeGeo, this.crimeStripeMat);
    torso.scale.set(0.28, 0.34, 0.18);
    torso.position.y = 0.45;
    root.add(torso);

    const stripeBand = new THREE.Mesh(this.unitCubeGeo, this.crimeDarkMat);
    stripeBand.scale.set(0.29, 0.09, 0.19);
    stripeBand.position.y = 0.44;
    root.add(stripeBand);

    const head = new THREE.Mesh(this.unitCubeGeo, this.crimeSkinMat);
    head.scale.set(0.24, 0.24, 0.24);
    head.position.y = 0.74;
    root.add(head);

    // Black burglar beanie & eye mask!
    const mask = new THREE.Mesh(this.unitCubeGeo, this.crimeDarkMat);
    mask.scale.set(0.26, 0.12, 0.26);
    mask.position.y = 0.84;
    root.add(mask);

    const eyeBand = new THREE.Mesh(this.unitCubeGeo, this.crimeDarkMat);
    eyeBand.scale.set(0.26, 0.08, 0.06);
    eyeBand.position.set(0, 0.75, 0.12);
    root.add(eyeBand);

    const leftArm = new THREE.Mesh(this.unitCubeGeo, this.crimeStripeMat);
    leftArm.scale.set(0.09, 0.26, 0.1);
    leftArm.position.set(-0.19, 0.46, 0);
    root.add(leftArm);

    const rightArm = new THREE.Mesh(this.unitCubeGeo, this.crimeStripeMat);
    rightArm.scale.set(0.09, 0.26, 0.1);
    rightArm.position.set(0.19, 0.46, 0);
    root.add(rightArm);

    const crowbar = new THREE.Mesh(this.unitCubeGeo, this.crimeCrowbarMat);
    crowbar.scale.set(0.06, 0.06, 0.32);
    crowbar.position.set(0.19, 0.36, 0.16);
    root.add(crowbar);

    // Loot sack slung over shoulder
    const lootBag = new THREE.Mesh(this.unitCubeGeo, this.crimeLootMat);
    lootBag.scale.set(0.24, 0.28, 0.24);
    lootBag.position.set(-0.18, 0.56, -0.14);
    root.add(lootBag);

    // Floating alert cube
    const alertMesh = new THREE.Mesh(this.unitCubeGeo, this.crimeAlertMat);
    alertMesh.scale.set(0.26, 0.26, 0.26);
    alertMesh.position.y = 1.45;
    root.add(alertMesh);

    return { root, leftLeg, rightLeg, leftArm, rightArm, lootBag, alertMesh, crowbar };
  }

  private createCopOfficerGroup() {
    const root = new THREE.Group();

    const leftLeg = new THREE.Mesh(this.unitCubeGeo, this.copBlackMat);
    leftLeg.scale.set(0.1, 0.28, 0.12);
    leftLeg.position.set(-0.07, 0.14, 0);
    root.add(leftLeg);

    const rightLeg = new THREE.Mesh(this.unitCubeGeo, this.copBlackMat);
    rightLeg.scale.set(0.1, 0.28, 0.12);
    rightLeg.position.set(0.07, 0.14, 0);
    root.add(rightLeg);

    const torso = new THREE.Mesh(this.unitCubeGeo, this.copNavyMat);
    torso.scale.set(0.28, 0.34, 0.18);
    torso.position.y = 0.45;
    root.add(torso);

    const badge = new THREE.Mesh(this.unitCubeGeo, this.copGoldMat);
    badge.scale.set(0.09, 0.09, 0.05);
    badge.position.set(0.06, 0.5, 0.1);
    root.add(badge);

    const head = new THREE.Mesh(this.unitCubeGeo, this.crimeSkinMat);
    head.scale.set(0.24, 0.22, 0.24);
    head.position.y = 0.73;
    root.add(head);

    const cap = new THREE.Mesh(this.unitCubeGeo, this.copCapMat);
    cap.scale.set(0.28, 0.12, 0.28);
    cap.position.y = 0.85;
    root.add(cap);

    const leftArm = new THREE.Mesh(this.unitCubeGeo, this.copNavyMat);
    leftArm.scale.set(0.09, 0.26, 0.1);
    leftArm.position.set(-0.19, 0.46, 0);
    root.add(leftArm);

    const rightArm = new THREE.Mesh(this.unitCubeGeo, this.copNavyMat);
    rightArm.scale.set(0.09, 0.26, 0.1);
    rightArm.position.set(0.19, 0.46, 0);
    root.add(rightArm);

    return { root, leftLeg, rightLeg, leftArm, rightArm };
  }

  private createPoliceCarGroup(): {
    car: THREE.Group;
    sirenRed: THREE.Mesh;
    sirenBlue: THREE.Mesh;
    headlightL: THREE.Mesh;
    headlightR: THREE.Mesh;
  } {
    const car = new THREE.Group();
    const sirenRed = new THREE.Mesh(this.unitCubeGeo, this.sirenRedMat);
    const sirenBlue = new THREE.Mesh(this.unitCubeGeo, this.sirenBlueMat);
    const headlightL = new THREE.Mesh(this.unitCubeGeo, this.copHeadlightMat);
    const headlightR = new THREE.Mesh(this.unitCubeGeo, this.copHeadlightMat);

    const body = new THREE.Mesh(this.unitCubeGeo, this.copBlackMat);
    body.scale.set(0.68, 0.34, 1.25);
    body.position.y = 0.24;
    car.add(body);

    const doors = new THREE.Mesh(this.unitCubeGeo, this.copWhiteMat);
    doors.scale.set(0.7, 0.32, 0.56);
    doors.position.y = 0.25;
    car.add(doors);

    const cabin = new THREE.Mesh(this.unitCubeGeo, this.copWhiteMat);
    cabin.scale.set(0.58, 0.24, 0.62);
    cabin.position.y = 0.52;
    car.add(cabin);

    sirenRed.scale.set(0.22, 0.12, 0.16);
    sirenRed.position.set(-0.14, 0.7, 0);
    car.add(sirenRed);

    sirenBlue.scale.set(0.22, 0.12, 0.16);
    sirenBlue.position.set(0.14, 0.7, 0);
    car.add(sirenBlue);

    headlightL.scale.set(0.12, 0.1, 0.08);
    headlightL.position.set(-0.22, 0.26, 0.63);
    car.add(headlightL);

    headlightR.scale.set(0.12, 0.1, 0.08);
    headlightR.position.set(0.22, 0.26, 0.63);
    car.add(headlightR);

    return { car, sirenRed, sirenBlue, headlightL, headlightR };
  }

  private syncCrimeVisuals(): void {
    const incidents = this.gameState.metrics?.crimeUnlocked
      ? (this.gameState.crimeIncidents ?? [])
      : [];
    const activeIds = new Set(incidents.map((c) => c.id));

    for (const [id, vis] of this.crimeVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.crimeGroup.remove(vis.burglar.root);
        if (vis.copCar) this.crimeGroup.remove(vis.copCar);
        if (vis.copOfficer) this.crimeGroup.remove(vis.copOfficer.root);
        this.crimeVisuals.delete(id);
      }
    }

    for (const inc of incidents) {
      const prior=this.crimeVisuals.get(inc.id);
      const pose=patrolPosition(this.gameState,inc,this.activeTravel);
      if (prior && Boolean(prior.copCar)===Boolean(pose)) continue;
      if(prior){
        this.crimeGroup.remove(prior.burglar.root);
        if(prior.copCar)this.crimeGroup.remove(prior.copCar);
        if(prior.copOfficer)this.crimeGroup.remove(prior.copOfficer.root);
      }
      const burglar = this.createCriminalGroup();
      burglar.root.visible=false;
      this.crimeGroup.add(burglar.root);

      let copCar: THREE.Group | null = null;
      let sirenRed: THREE.Mesh | null = null;
      let sirenBlue: THREE.Mesh | null = null;
      let headlightL: THREE.Mesh | null = null;
      let headlightR: THREE.Mesh | null = null;
      let copOfficer: ReturnType<PixelWorldRenderer["createCopOfficerGroup"]> | null = null;

      if (pose) {
        const created = this.createPoliceCarGroup();
        copCar = created.car;
        sirenRed = created.sirenRed;
        sirenBlue = created.sirenBlue;
        headlightL = created.headlightL;
        headlightR = created.headlightR;
        copCar.position.set(pose.gx*TILE_SIZE,pose.height+.025,pose.gz*TILE_SIZE);
        copCar.rotation.y=Math.atan2(pose.dx,pose.dz);
        this.crimeGroup.add(copCar);

        copOfficer = this.createCopOfficerGroup();
        copOfficer.root.visible = false;
        this.crimeGroup.add(copOfficer.root);

      }

      this.crimeVisuals.set(inc.id, {
        burglar,
        copCar,
        sirenRed,
        sirenBlue,
        headlightL,
        headlightR,
        copOfficer,
        copAngle: pose ? Math.atan2(pose.dx,pose.dz):0,
        officerAngle: 0,
        sparkAccum: 0,
        captureBurstDone: false,
      });
    }
  }

  private stepCrimeAnimations(dt: number, elapsed: number): void {
    const incidents = this.gameState.crimeIncidents ?? [];
    for (const inc of incidents) {
      const vis = this.crimeVisuals.get(inc.id);
      if (!vis) continue;

      const targetEl = this.gameState.elements.find((e) => e.id === inc.targetElementId);
      const spanX = targetEl?.spanX ?? 1;
      const spanZ = targetEl?.spanZ ?? 1;
      const gx = targetEl?.gx ?? inc.targetGx;
      const gz = targetEl?.gz ?? inc.targetGz;
      const [tx, tz] = gridToWorldCenter(gx, gz, spanX, spanZ);

      // Prowl cleanly along the exterior perimeter outside the building walls, never phasing inside!
      const rx = spanX * TILE_SIZE * 0.5 + 0.58;
      const rz = spanZ * TILE_SIZE * 0.5 + 0.58;
      const isFleeing = inc.policeArrived;
      const cycle = (elapsed * 0.9) % 3.2;
      const isLootingPause = !isFleeing && cycle > 1.8;

      const orbitAng = isLootingPause
        ? Math.floor((elapsed * 0.9) / 3.2) * 1.9 + 1.62
        : elapsed * (isFleeing ? 2.85 : 1.75);

      const rawBx = tx + Math.cos(orbitAng) * rx;
      const rawBz = tz + Math.sin(orbitAng) * rz;
      const [bx, bz] = this.resolveBuildingCollision(rawBx, rawBz, 0.45);
      const stride = Math.sin(elapsed * (isFleeing ? 15 : 9));

      vis.burglar.root.position.set(
        bx,
        VOXEL_SIZE + (isLootingPause ? 0.02 : Math.abs(stride) * 0.11),
        bz,
      );
      if (isLootingPause) {
        // Face inward toward wall while prying / looting
        vis.burglar.root.rotation.y = Math.atan2(tx - bx, tz - bz);
        const pry = Math.sin(elapsed * 18);
        vis.burglar.leftLeg.rotation.x = 0.22;
        vis.burglar.rightLeg.rotation.x = -0.22;
        vis.burglar.leftArm.rotation.x = -0.6 + pry * 0.45;
        vis.burglar.rightArm.rotation.x = -0.9 + pry * 0.6;
        vis.burglar.crowbar.rotation.x = pry * 0.55;
        const bagPulse = 1 + Math.abs(pry) * 0.16;
        vis.burglar.lootBag.scale.set(0.24 * bagPulse, 0.28 * bagPulse, 0.24 * bagPulse);
        vis.sparkAccum += dt;
        if (vis.sparkAccum >= 0.45) {
          vis.sparkAccum = 0;
          this.spawnCelebrationBurst(bx, VOXEL_SIZE + 0.75, bz, 3, 0xfbbf24);
        }
      } else {
        vis.burglar.root.rotation.y = -orbitAng;
        vis.burglar.leftLeg.rotation.x = stride * 0.68;
        vis.burglar.rightLeg.rotation.x = -stride * 0.68;
        vis.burglar.leftArm.rotation.x = -stride * 0.55;
        vis.burglar.rightArm.rotation.x = stride * 0.55;
        vis.burglar.crowbar.rotation.x = 0;
        vis.burglar.lootBag.scale.set(0.24, 0.28, 0.24);
      }

      vis.burglar.alertMesh.position.y = 1.45 + Math.sin(elapsed * 6) * 0.12;
      vis.burglar.alertMesh.rotation.y = elapsed * 3.2;
      vis.burglar.root.visible = true;

      const pose=patrolPosition(this.gameState,inc,this.activeTravel);
      if(vis.copCar)vis.copCar.visible=Boolean(pose);
      if(!pose && vis.copOfficer)vis.copOfficer.root.visible=false;
      if (vis.copCar && pose) {
        const cx=pose.gx*TILE_SIZE,cz=pose.gz*TILE_SIZE, {dx,dz}=pose;
        if (Math.hypot(dx, dz) > 0.01) {
          const targetCopAngle = Math.atan2(dx, dz);
          const diff = Math.atan2(
            Math.sin(targetCopAngle - vis.copAngle),
            Math.cos(targetCopAngle - vis.copAngle),
          );
          vis.copAngle += diff * Math.min(1, dt * 12);
          vis.copCar.rotation.order = "YXZ";
          vis.copCar.rotation.y = vis.copAngle;
        }
        const ride = this.gradedRide(cx, cz, vis.copAngle);
        vis.copCar.position.set(cx, (ride?.height ?? pose.height) + .025, cz);
        vis.copCar.rotation.x = ride?.pitch ?? 0;

        // Flash red & blue police sirens and activate headlights!
        const flash = Math.floor(elapsed * 10) % 2 === 0;
        if (vis.sirenRed) vis.sirenRed.visible = flash;
        if (vis.sirenBlue) vis.sirenBlue.visible = !flash;
        const lightsOn = this.gameState.timeOfDay < 6.5 || this.gameState.timeOfDay > 17.5 || !inc.policeArrived;
        if (vis.headlightL) vis.headlightL.visible = lightsOn;
        if (vis.headlightR) vis.headlightR.visible = lightsOn;

        // Articulated Police Officer hops out once the cruiser arrives and chases the fleeing burglar!
        if (vis.copOfficer) {
          vis.copOfficer.root.visible = inc.policeArrived;
          if (inc.policeArrived) {
            const copAng = orbitAng - 0.85;
            const rawOx = tx + Math.cos(copAng) * (rx + 0.15);
            const rawOz = tz + Math.sin(copAng) * (rz + 0.15);
            const [ox, oz] = this.resolveBuildingCollision(rawOx, rawOz, 0.45);
            const copStride = Math.sin(elapsed * 16 + 0.7);
            vis.copOfficer.root.position.set(
              ox,
              this.streetHeight(ox,oz,false)+VOXEL_SIZE + Math.abs(copStride) * 0.12,
              oz,
            );
            const chaseAngle = Math.atan2(bx - ox, bz - oz);
            const cDiff = Math.atan2(
              Math.sin(chaseAngle - vis.officerAngle),
              Math.cos(chaseAngle - vis.officerAngle),
            );
            vis.officerAngle += cDiff * Math.min(1, dt * 14);
            vis.copOfficer.root.rotation.y = vis.officerAngle;
            vis.copOfficer.leftLeg.rotation.x = copStride * 0.75;
            vis.copOfficer.rightLeg.rotation.x = -copStride * 0.75;
            vis.copOfficer.leftArm.rotation.x = -copStride * 0.65;
            vis.copOfficer.rightArm.rotation.x = copStride * 0.65;

            if (!vis.captureBurstDone && inc.progressSec >= inc.maxSec - 0.8) {
              vis.captureBurstDone = true;
              this.spawnCelebrationBurst(bx, VOXEL_SIZE + 0.9, bz, 10, 0x38bdf8);
            }
          }
        }
      }
    }
  }

  private createAttackUnitGroup(kind: "ship" | "tank" | "soldier"): THREE.Group {
    const grp = new THREE.Group();
    const hullMat = new THREE.MeshLambertMaterial({ color: 0x3b4048 });
    const crimsonMat = new THREE.MeshLambertMaterial({ color: 0xc83434 });
    const armorMat = new THREE.MeshLambertMaterial({ color: 0x4b5340 });

    if (kind === "ship") {
      const hull = new THREE.Mesh(this.unitCubeGeo, hullMat);
      hull.scale.set(2.4, 0.9, 6.2);
      hull.position.y = 0.25;
      grp.add(hull);
      const bridge = new THREE.Mesh(this.unitCubeGeo, crimsonMat);
      bridge.scale.set(1.4, 1.1, 1.8);
      bridge.position.set(0, 1.1, -0.6);
      grp.add(bridge);
      const turret = new THREE.Mesh(this.unitCubeGeo, hullMat);
      turret.scale.set(0.45, 0.45, 1.6);
      turret.position.set(0, 0.95, 1.8);
      grp.add(turret);
    } else if (kind === "tank") {
      const body = new THREE.Mesh(this.unitCubeGeo, armorMat);
      body.scale.set(1.25, 0.6, 1.8);
      body.position.y = 0.35;
      grp.add(body);
      const turret = new THREE.Mesh(this.unitCubeGeo, crimsonMat);
      turret.scale.set(0.8, 0.45, 0.9);
      turret.position.y = 0.85;
      grp.add(turret);
      const barrel = new THREE.Mesh(this.unitCubeGeo, hullMat);
      barrel.scale.set(0.18, 0.18, 1.35);
      barrel.position.set(0, 0.85, 0.9);
      grp.add(barrel);
    } else {
      const body = new THREE.Mesh(this.unitCubeGeo, crimsonMat);
      body.scale.set(0.32, 0.55, 0.24);
      body.position.y = 0.35;
      grp.add(body);
      const helmet = new THREE.Mesh(this.unitCubeGeo, hullMat);
      helmet.scale.set(0.28, 0.22, 0.28);
      helmet.position.y = 0.72;
      grp.add(helmet);
    }
    return grp;
  }

  private createDefenderUnitGroup(kind: string): {
    grp: THREE.Group;
    sirenA?: THREE.Mesh;
    sirenB?: THREE.Mesh;
  } {
    const grp = new THREE.Group();
    const oliveMat = new THREE.MeshLambertMaterial({ color: 0x4b7f3e });
    const darkGreenMat = new THREE.MeshLambertMaterial({ color: 0x2f5327 });
    const steelMat = new THREE.MeshLambertMaterial({ color: 0x4b5563 });
    const navyMat = new THREE.MeshLambertMaterial({ color: 0x2563eb });
    const swatMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const badgeGoldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    if (kind === "boat") {
      const hull = new THREE.Mesh(this.unitCubeGeo, steelMat);
      hull.scale.set(1.9, 0.75, 4.8);
      hull.position.y = 0.2;
      grp.add(hull);
      const cabin = new THREE.Mesh(this.unitCubeGeo, navyMat);
      cabin.scale.set(1.15, 0.9, 1.45);
      cabin.position.set(0, 0.9, -0.4);
      grp.add(cabin);
      const turret = new THREE.Mesh(this.unitCubeGeo, oliveMat);
      turret.scale.set(0.35, 0.35, 1.35);
      turret.position.set(0, 0.78, 1.4);
      grp.add(turret);
      return { grp };
    }

    if (kind === "tank") {
      const body = new THREE.Mesh(this.unitCubeGeo, oliveMat);
      body.scale.set(1.25, 0.58, 1.75);
      body.position.y = 0.32;
      grp.add(body);
      const turret = new THREE.Mesh(this.unitCubeGeo, darkGreenMat);
      turret.scale.set(0.78, 0.45, 0.88);
      turret.position.y = 0.82;
      grp.add(turret);
      const barrel = new THREE.Mesh(this.unitCubeGeo, steelMat);
      barrel.scale.set(0.16, 0.16, 1.35);
      barrel.position.set(0, 0.82, 0.9);
      grp.add(barrel);
      return { grp };
    }

    if (kind === "cop_car") {
      const built = this.createPoliceCarGroup();
      return { grp: built.car, sirenA: built.sirenRed, sirenB: built.sirenBlue };
    }

    if (kind === "swat_car") {
      const van = new THREE.Mesh(this.unitCubeGeo, swatMat);
      van.scale.set(0.92, 0.62, 1.65);
      van.position.y = 0.38;
      grp.add(van);
      const cab = new THREE.Mesh(this.unitCubeGeo, steelMat);
      cab.scale.set(0.76, 0.25, 0.72);
      cab.position.y = 0.78;
      grp.add(cab);
      const sirenA = new THREE.Mesh(
        this.unitCubeGeo,
        new THREE.MeshBasicMaterial({ color: 0x3b82f6 }),
      );
      sirenA.scale.set(0.24, 0.14, 0.18);
      sirenA.position.set(-0.16, 0.95, 0);
      grp.add(sirenA);
      const sirenB = new THREE.Mesh(
        this.unitCubeGeo,
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      );
      sirenB.scale.set(0.24, 0.14, 0.18);
      sirenB.position.set(0.16, 0.95, 0);
      grp.add(sirenB);
      return { grp, sirenA, sirenB };
    }

    if (kind === "cop") {
      const body = new THREE.Mesh(this.unitCubeGeo, navyMat);
      body.scale.set(0.3, 0.52, 0.22);
      body.position.y = 0.34;
      grp.add(body);
      const cap = new THREE.Mesh(this.unitCubeGeo, new THREE.MeshLambertMaterial({ color: 0x1e3a8a }));
      cap.scale.set(0.28, 0.18, 0.28);
      cap.position.y = 0.72;
      grp.add(cap);
      const badge = new THREE.Mesh(this.unitCubeGeo, badgeGoldMat);
      badge.scale.set(0.1, 0.1, 0.1);
      badge.position.set(0, 0.5, 0.14);
      grp.add(badge);
      return { grp };
    }

    if (kind === "swat") {
      const body = new THREE.Mesh(this.unitCubeGeo, swatMat);
      body.scale.set(0.36, 0.56, 0.28);
      body.position.y = 0.35;
      grp.add(body);
      const helmet = new THREE.Mesh(this.unitCubeGeo, steelMat);
      helmet.scale.set(0.3, 0.24, 0.3);
      helmet.position.y = 0.74;
      grp.add(helmet);
      const visor = new THREE.Mesh(this.unitCubeGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      visor.scale.set(0.24, 0.08, 0.06);
      visor.position.set(0, 0.72, 0.16);
      grp.add(visor);
      return { grp };
    }

    // Default: Defending Military Soldier
    const body = new THREE.Mesh(this.unitCubeGeo, oliveMat);
    body.scale.set(0.32, 0.55, 0.24);
    body.position.y = 0.35;
    grp.add(body);
    const helmet = new THREE.Mesh(this.unitCubeGeo, darkGreenMat);
    helmet.scale.set(0.28, 0.22, 0.28);
    helmet.position.y = 0.72;
    grp.add(helmet);
    return { grp };
  }

  private syncAttackVisuals(): void {
    const units = this.gameState.activeAttack?.units ?? [];
    const activeIds = new Set(units.map((u) => u.id));

    for (const [id, grp] of this.attackVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.spawnCelebrationBurst(grp.position.x, grp.position.y + 0.8, grp.position.z, 10, 0xff7426);
        this.attackGroup.remove(grp);
        this.attackVisuals.delete(id);
      }
    }

    for (const u of units) {
      if (!this.attackVisuals.has(u.id)) {
        const grp = this.createAttackUnitGroup(u.kind);
        grp.position.set(u.x, u.kind === "ship" ? -0.45 : 0.15, u.z);
        this.attackGroup.add(grp);
        this.attackVisuals.set(u.id, grp);
      }
    }

    // Sync defending Soldiers, Tanks, Naval Boats, Police & SWAT
    const defenders = this.gameState.activeAttack?.defenders ?? [];
    const activeDefIds = new Set(defenders.map((d) => d.id));

    for (const [id, vis] of this.defenderVisuals.entries()) {
      if (!activeDefIds.has(id)) {
        this.spawnCelebrationBurst(vis.grp.position.x, vis.grp.position.y + 0.7, vis.grp.position.z, 6, 0x38bdf8);
        this.attackGroup.remove(vis.grp);
        this.defenderVisuals.delete(id);
      }
    }

    for (const d of defenders) {
      if (!this.defenderVisuals.has(d.id)) {
        const built = this.createDefenderUnitGroup(d.kind);
        built.grp.position.set(d.x, d.kind === "boat" ? -0.42 : 0.15, d.z);
        this.attackGroup.add(built.grp);
        this.defenderVisuals.set(d.id, { ...built, kind: d.kind });
      }
    }
  }

  private stepAttackAnimations(dt: number, elapsed: number): void {
    const atk = this.gameState.activeAttack;
    if (!atk) return;

    this.attackBoltAccum += dt;
    const emitBolt = this.attackBoltAccum >= 0.45;
    if (emitBolt) this.attackBoltAccum = 0;

    this.defenderBoltAccum += dt;
    const emitDefBolt = this.defenderBoltAccum >= 0.42;
    if (emitDefBolt) this.defenderBoltAccum = 0;

    for (const u of atk.units) {
      const grp = this.attackVisuals.get(u.id);
      if (!grp) continue;

      const bob = u.kind === "ship" ? Math.sin(elapsed * 2.2 + u.x) * 0.12 - 0.45 : u.kind === "soldier" ? Math.abs(Math.sin(elapsed * 9 + u.x)) * 0.14 : 0.05;
      const dx = u.x - grp.position.x;
      const dz = u.z - grp.position.z;
      grp.position.x = THREE.MathUtils.lerp(grp.position.x, u.x, Math.min(1, dt * 6));
      grp.position.z = THREE.MathUtils.lerp(grp.position.z, u.z, Math.min(1, dt * 6));
      grp.position.y = bob;

      if (Math.hypot(dx, dz) > 0.02) {
        grp.rotation.y = Math.atan2(dx, dz);
      }

      if (emitBolt && u.targetElementId && this.particles.length < this.particleLimit) {
        const targ = this.sceneSites.get(u.targetElementId);
        if (targ) {
          const [tx, tz] = gridToWorldCenter(targ.gx, targ.gz, targ.spanX, targ.spanZ);
          const bMat = new THREE.MeshBasicMaterial({ color: u.kind === "ship" ? 0xffbe3b : 0xff4b2b });
          const bolt = new THREE.Mesh(this.unitCubeGeo, bMat);
          bolt.scale.set(0.24, 0.24, 0.24);
          bolt.position.set(grp.position.x, grp.position.y + 0.9, grp.position.z);
          this.fxGroup.add(bolt);
          const d = Math.max(1, Math.hypot(tx - grp.position.x, tz - grp.position.z));
          const spd = 34;
          this.particles.push({
            mesh: bolt,
            vx: ((tx - grp.position.x) / d) * spd,
            vy: 3.8,
            vz: ((tz - grp.position.z) / d) * spd,
            life: 0,
            maxLife: Math.min(1.4, d / spd),
            gravity: 6.5,
          });
        }
      }
    }

    // Step island defenders (Soldiers, Tanks, Patrol Boats, Policemen, Police Cars, SWAT & SWAT Cars)
    const sirenFlash = Math.floor(elapsed * 10) % 2 === 0;
    for (const defU of atk.defenders ?? []) {
      const vis = this.defenderVisuals.get(defU.id);
      if (!vis) continue;
      const { grp, sirenA, sirenB } = vis;

      const isFoot = defU.kind === "soldier" || defU.kind === "cop" || defU.kind === "swat";
      const bob =
        defU.kind === "boat"
          ? Math.sin(elapsed * 2.4 + defU.x) * 0.11 - 0.42
          : isFoot
            ? Math.abs(Math.sin(elapsed * 10 + defU.x)) * 0.14
            : 0.05;

      const dx = defU.x - grp.position.x;
      const dz = defU.z - grp.position.z;
      grp.position.x = THREE.MathUtils.lerp(grp.position.x, defU.x, Math.min(1, dt * 6));
      grp.position.z = THREE.MathUtils.lerp(grp.position.z, defU.z, Math.min(1, dt * 6));
      grp.position.y = bob;

      if (Math.hypot(dx, dz) > 0.02) {
        grp.rotation.y = Math.atan2(dx, dz);
      }

      if (sirenA) sirenA.visible = sirenFlash;
      if (sirenB) sirenB.visible = !sirenFlash;

      if (emitDefBolt && defU.targetUnitId && this.particles.length < this.particleLimit) {
        const enemy = atk.units.find((e) => e.id === defU.targetUnitId);
        if (enemy) {
          const col =
            defU.kind === "cop" || defU.kind === "cop_car" || defU.kind === "swat" || defU.kind === "swat_car"
              ? 0x38bdf8
              : 0x4ade80;
          const bMat = new THREE.MeshBasicMaterial({ color: col });
          const bolt = new THREE.Mesh(this.unitCubeGeo, bMat);
          bolt.scale.set(0.22, 0.22, 0.22);
          bolt.position.set(grp.position.x, grp.position.y + 0.85, grp.position.z);
          this.fxGroup.add(bolt);
          const dist = Math.max(1, Math.hypot(enemy.x - grp.position.x, enemy.z - grp.position.z));
          const spd = 38;
          this.particles.push({
            mesh: bolt,
            vx: ((enemy.x - grp.position.x) / dist) * spd,
            vy: 2.6,
            vz: ((enemy.z - grp.position.z) / dist) * spd,
            life: 0,
            maxLife: Math.min(1.2, dist / spd),
            gravity: 4.5,
          });
        }
      }
    }
  }

  // ===================== CAMERA & INPUT EVENTS =====================

  private updateCameraTransform(): void {
    if (this.cameraMode === "walk") {
      this.camera.position.copy(this.walkPos);
      const lookDir = new THREE.Vector3(
        Math.sin(this.walkYaw) * Math.cos(this.walkPitch),
        Math.sin(this.walkPitch),
        Math.cos(this.walkYaw) * Math.cos(this.walkPitch),
      );
      this.camera.lookAt(this.walkPos.clone().add(lookDir));
      if (this.sculptPointer) this.refreshSculptPointer();
      return;
    }

    this.spherical.radius = THREE.MathUtils.clamp(this.spherical.radius, 5.5, GRID_SIZE*TILE_SIZE*1.7);
    this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi, 0.06, 1.44);
    this.target.x = THREE.MathUtils.clamp(this.target.x,-GRID_HALF*TILE_SIZE,GRID_HALF*TILE_SIZE);
    // An orbit can center on the occupied floors of a supertall tower.
    this.target.y = THREE.MathUtils.clamp(this.target.y, 0, 512 * VOXEL_SIZE);
    this.target.z = THREE.MathUtils.clamp(this.target.z,-GRID_HALF*TILE_SIZE,GRID_HALF*TILE_SIZE);

    const sinPhi = Math.sin(this.spherical.phi);
    this.camera.position.set(
      this.target.x + this.spherical.radius * sinPhi * Math.sin(this.spherical.theta),
      this.target.y + this.spherical.radius * Math.cos(this.spherical.phi),
      this.target.z + this.spherical.radius * sinPhi * Math.cos(this.spherical.theta),
    );
    this.camera.lookAt(this.target);
    if (this.sculptPointer) this.refreshSculptPointer();
  }

  private handleKeyboardNavigation(dt: number): void {
    if (this.keysDown.size === 0) return;

    const zoomIn = this.keysDown.has("Equal") || this.keysDown.has("NumpadAdd");
    const zoomOut = this.keysDown.has("Minus") || this.keysDown.has("NumpadSubtract");
    if (zoomIn || zoomOut) {
      const factor = zoomIn ? Math.pow(0.45, dt) : Math.pow(2.1, dt);
      this.zoomBy(factor);
    }

    const spinLeft = this.keysDown.has("KeyQ");
    const spinRight = this.keysDown.has("KeyE");
    if (spinLeft || spinRight) {
      this.rotateCameraBy((spinLeft ? -1 : 1) * dt * 1.45);
    }

    const forwardInput =
      (this.keysDown.has("KeyW") || this.keysDown.has("ArrowUp") ? 1 : 0) -
      (this.keysDown.has("KeyS") || this.keysDown.has("ArrowDown") ? 1 : 0);
    const rightInput =
      (this.keysDown.has("KeyD") || this.keysDown.has("ArrowRight") ? 1 : 0) -
      (this.keysDown.has("KeyA") || this.keysDown.has("ArrowLeft") ? 1 : 0);

    if (forwardInput === 0 && rightInput === 0) return;

    if (this.cameraMode === "walk") {
      const spd = 18 * dt;
      const fwd = new THREE.Vector3(Math.sin(this.walkYaw), 0, Math.cos(this.walkYaw));
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      const step = fwd.multiplyScalar(forwardInput).addScaledVector(right, rightInput).normalize().multiplyScalar(spd);
      const [x, z] = this.resolveBuildingCollision(this.walkPos.x + step.x, this.walkPos.z + step.z, 0.27);
      this.walkPos.x = THREE.MathUtils.clamp(x,-GRID_HALF*TILE_SIZE+1,GRID_HALF*TILE_SIZE-1);
      this.walkPos.z = THREE.MathUtils.clamp(z,-GRID_HALF*TILE_SIZE+1,GRID_HALF*TILE_SIZE-1);
      const deck = this.streetHeight(this.walkPos.x, this.walkPos.z, Math.abs(step.x) > Math.abs(step.z));
      this.walkPos.y = THREE.MathUtils.lerp(this.walkPos.y, 2.3 + deck, Math.min(1, dt * 14));
      this.updateCameraTransform();
    } else {
      const spd = this.spherical.radius * 0.65 * dt;
      const fwd = new THREE.Vector3(-Math.sin(this.spherical.theta), 0, -Math.cos(this.spherical.theta));
      const right = new THREE.Vector3(Math.cos(this.spherical.theta), 0, -Math.sin(this.spherical.theta));
      this.target.addScaledVector(fwd, forwardInput * spd);
      this.target.addScaledVector(right, rightInput * spd);
      this.target.y = THREE.MathUtils.lerp(this.target.y, 0, Math.min(1, dt * 4));
      this.updateCameraTransform();
    }
  }

  /** The first actual channel or arch in front of the terrain, including narrow or elevated bays. */
  private raycastAqueduct(clientX: number, clientY: number): [number, number] | null {
    const infra = this.gameState.infrastructure;
    const ducts = infra?.conduits;
    if (!ducts) return null;
    const stamp = `${this.gameState.islandId}/${infra.stamp ?? infra.revision}/${this.appearanceEra}`;
    if (stamp !== this.aqueductPickStamp) {
      this.aqueductPickStamp = stamp;
      this.aqueductPickGeometry.clear();
      this.aqueductHasBays = Object.keys(ducts).length > 0;
    }
    if (!this.aqueductHasBays) return null;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const ray = this.raycaster.ray, { origin, direction } = ray;
    const surface = pickSculptPointer(origin, direction, this.readSculptPointerColumn);
    let nearest = surface ? Math.hypot(surface.x - origin.x, surface.y - origin.y, surface.z - origin.z) + .12 : this.camera.far;
    let picked: [number, number] | null = null;
    let previousX: number | undefined, previousZ: number | undefined;
    const visited = new Set<string>(), hit = new THREE.Vector3();
    for (let t = 0; t < nearest + 1; t += TILE_SIZE * .4) {
      const x = origin.x + direction.x * t, y = origin.y + direction.y * t, z = origin.z + direction.z * t;
      if (y < -13) break;
      const [gx, gz] = worldToGrid(x, z);
      if (gx === previousX && gz === previousZ) continue;
      previousX = gx;
      previousZ = gz;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const tx = gx + dx, tz = gz + dz, key = tileKey(tx, tz);
        if (!ducts[key] || visited.has(key)) continue;
        visited.add(key);
        let boxes = this.aqueductPickGeometry.get(key);
        if (!boxes) {
          boxes = [];
          const bay = aqueductBayAt(this.gameState, tx, tz, this.appearanceEra);
          if (bay) buildAqueductBay({
            box(x, y, z, width, height, depth) {
              const box = new THREE.Box3(new THREE.Vector3(x, y, z), new THREE.Vector3(x + width, y + height, z + depth));
              boxes!.push(box.expandByScalar(.09));
            },
          }, bay);
          this.aqueductPickGeometry.set(key, boxes);
        }
        for (const box of boxes) {
          if (!ray.intersectBox(box, hit)) continue;
          const distance = hit.distanceTo(origin);
          if (distance < nearest) { nearest = distance; picked = [tx, tz]; }
        }
      }
    }
    return picked;
  }

  private aqueductTileAt(x: number, y: number): [number, number] | null {
    return this.raycastAqueduct(x, y) ?? this.computePointerGrid(x, y);
  }

  private updateAqueductStroke(x: number, y: number): void {
    const grid = this.aqueductTileAt(x, y);
    if (!grid) return;
    const point = { gx: grid[0], gz: grid[1] };
    if (sameTile(this.worksStroke.at(-1), point)) return;
    this.worksStroke.push(point);
    this.hoverGrid = grid;
    this.updateHoverOverlay();
  }

  private updateBrushRing(): void {
    const tool = this.worksTool;
    const hit = this.sculptHit;
    if (!tool?.live || !hit) { if (this.brushRing) this.brushRing.visible = false; return; }
    if (!this.brushRing) {
      this.brushRing = new THREE.Group();
      const circle = (r: number, color: number, opacity: number) => {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthTest: false }));
        line.renderOrder = 999;
        return line;
      };
      this.brushRing.add(circle(1, 0xffffff, 0.95), circle(1.03, 0x235944, 0.6), circle(0.5, 0xffffff, 0.5));
      this.overlayGroup.add(this.brushRing);
    }
    const r = ((tool.voxelRadius ?? 8) + 0.5) * VOXEL_PITCH;
    this.brushRing.position.set(hit.x, hit.y, hit.z);
    this.brushRing.scale.set(r, 1, r);
    this.brushRing.visible = true;
  }

  // ---------- Live sculpting gesture ----------
  private dropPendingSculpt(): void {
    if (!this.pendingSculpt) return;
    window.clearTimeout(this.pendingSculpt.timer);
    this.pendingSculpt = null;
  }
  private readonly readSculptPointerColumn = (vx: number, vz: number, out: SculptPointerColumn): void => {
    if (!this.sculptSession?.readPointerColumn(vx, vz, out)) {
      const column = sampleVoxelColumn(this.gameState, vx, vz);
      out[0] = column.depth ? Math.max(column.elevation, column.waterLevel) : column.elevation;
      out[1] = column.overhang?.[0] ?? 0;
      out[2] = column.overhang?.[1] ?? 0;
    }
    if (this.worksTool?.kind !== "lower") out[1] = out[2] = 0;
  };

  private readonly readRoadPointerColumn = (vx: number, vz: number, out: SculptPointerColumn): void => {
    const column = sampleVoxelColumn(this.gameState, vx, vz);
    const ground = column.depth ? Math.max(column.elevation, column.waterLevel) : column.elevation;
    const gx = Math.floor(vx / VOXELS_PER_TILE), gz = Math.floor(vz / VOXELS_PER_TILE);
    const street = this.streets.get(tileKey(gx, gz));
    if (street?.grade) {
      const x = (vx + 0.5) * VOXEL_PITCH - (gx + 0.5) * TILE_SIZE;
      const z = (vz + 0.5) * VOXEL_PITCH - (gz + 0.5) * TILE_SIZE;
      out[0] = Math.max(ground, sampleGradedPavement(street.grade, x, z, street.corridor, street.roadAprons));
    } else out[0] = ground;
    // Route through the opening of a natural arch. The planner checks its clearance.
    out[1] = out[2] = 0;
  };

  private refreshSculptPointer(): void {
    const point = this.sculptPointer;
    if (point && this.worksTool?.live) this.hoverGrid = this.computePointerGrid(point.x, point.y);
    this.updateBrushRing();
  }

  private clearSculptPointer(): void {
    this.sculptPointer = this.sculptHit = null;
    this.updateBrushRing();
  }

  private trackSculptPointer(x: number, y: number): void {
    if (x === this.sculptPointer?.x && y === this.sculptPointer.y) return;
    this.hoverGrid = this.computePointerGrid(x, y);
    const shot = this.sculptHit, gesture = this.liveGesture, pending = this.pendingSculpt;
    const path = gesture?.pending ?? pending?.path;
    if (shot && path) {
      const last = path.at(-1) ?? gesture?.last ?? pending?.vox;
      if (shot.vx !== last?.vx || shot.vz !== last.vz) path.push({ vx: shot.vx, vz: shot.vz });
    }
    this.updateBrushRing();
  }
  /** Begin sculpting at a column. Returns false when the app refuses (tool locked, game over). */
  private startLiveGesture(vox: VoxelCoord): boolean {
    const path = this.pendingSculpt?.path ?? [];
    this.dropPendingSculpt();
    if (!this.worksTool?.live || !this.callbacks.onSculptStart?.(vox.vx, vox.vz)) return false;
    const now = performance.now();
    this.liveGesture = { pending: path, last: vox, initial: true, lastDab: now, nextDabAt: 0 };
    return true;
  }
  /** Once a frame while the finger is down: brush along whatever it has moved over since the last frame. */
  private stepLiveGesture(flush = false): void {
    const g = this.liveGesture, tool = this.worksTool;
    if (!g || !tool) return;
    const now = performance.now();
    if (!g.initial && !g.pending.length && (flush || now < g.nextDabAt)) return;
    // Raise, Lower, Smooth and Flatten keep working while the finger rests; the others follow it.
    if (!g.initial && !g.pending.length && !isFlowTool(tool.kind)) { g.lastDab = now; return; }
    const path = g.pending.length ? [g.last, ...g.pending] : [g.last];
    // A tap deposits the same initial amount regardless of when the first frame arrives.
    const dt = Math.min(0.6, (now - g.lastDab) / 1000 + (g.initial ? 0.1 : 0));
    this.callbacks.onSculptDab?.(path, dt);
    g.last = path[path.length - 1];
    g.pending = [];
    g.initial = false;
    g.lastDab = now;
    // Leave space for rendering after a heavy stationary dab. Moving dabs are always consumed every frame.
    g.nextDabAt = now + Math.max(0, (performance.now() - now) * 1.5 - 10);
  }
  private endLiveGesture(cancelled: boolean): void {
    const g = this.liveGesture;
    if (!g) return;
    if (!cancelled) this.stepLiveGesture(true);
    this.liveGesture = null;
    this.callbacks.onSculptEnd?.(cancelled);
  }

  public cancelSculptGesture(): void {
    this.clearSculptPointer();
    if (!this.pendingSculpt && !this.liveGesture) return;
    this.dropPendingSculpt();
    this.endLiveGesture(true);
    this.isPointerDown = false;
  }

  private computePointerGrid(clientX: number, clientY: number): [number, number] | null {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    if (this.worksTool?.live) {
      this.sculptPointer = { x: clientX, y: clientY };
      this.camera.updateMatrixWorld();
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const ray = this.raycaster.ray;
      const hit = this.sculptHit = pickSculptPointer(ray.origin, ray.direction, this.readSculptPointerColumn);
      this.hoverVoxel = hit ? [hit.vx, hit.vz] : null;
      return hit ? [Math.floor(hit.vx / VOXELS_PER_TILE), Math.floor(hit.vz / VOXELS_PER_TILE)] : null;
    }
    if (!this.worksTool && this.brush.kind === "place" && this.brush.defId &&
        linearBuild(ELEMENT_BY_ID[this.brush.defId]) && this.gameState.infrastructure?.revision) {
      this.camera.updateMatrixWorld();
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const ray = this.raycaster.ray;
      const hit = pickSculptPointer(ray.origin, ray.direction, this.readRoadPointerColumn);
      this.hoverVoxel = hit ? [hit.vx, hit.vz] : null;
      return hit ? [Math.floor(hit.vx / VOXELS_PER_TILE), Math.floor(hit.vz / VOXELS_PER_TILE)] : null;
    }
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      this.hoverVoxel = null;
      return null;
    }
    const fineVoxelAim = Boolean(this.worksTool && isVoxelSculptTool(this.worksTool));
    const targetOverhang = fineVoxelAim && this.worksTool?.kind === "lower";
    if(this.gameState.infrastructure?.revision || fineVoxelAim){
      // Raymarch the 0.25m voxel surface (including natural stepped coastlines, raised hills, and submerged beds).
      const ray=this.raycaster.ray;const topHit=new THREE.Vector3();
      const ceilingY = this.gameState.infrastructure?.revision ? 28 : 4;
      if(ray.direction.y<-.01){
        ray.at(Math.max(0, (ceilingY - ray.origin.y) / ray.direction.y), topHit);
        const step = fineVoxelAim ? 0.25 : 0.55;
        for(let d=0;d<Math.min(550,(topHit.y+12)/-ray.direction.y);d+=step){
          const x=topHit.x+ray.direction.x*d,z=topHit.z+ray.direction.z*d;
          const ground=sampleTerrainAt(this.gameState,x,z);
          const y = topHit.y + ray.direction.y * d;
          const span = targetOverhang ? ground.overhang : undefined;
          if (span && y >= span[0] && y <= span[1]) { hit.set(x, span[1], z); break; }
          if (y <= Math.max(ground.elevation, ground.depth ? ground.waterLevel : -Infinity)) { hit.set(x, ground.elevation, z); break; }
        }
      }
    }
    const [gx, gz] = worldToGrid(hit.x, hit.z);
    if (gx < GRID_MIN || gx > GRID_MAX || gz < GRID_MIN || gz > GRID_MAX) {
      this.hoverVoxel = null;
      return null;
    }
    this.hoverVoxel = worldToVoxel(hit.x, hit.z);
    return [gx, gz];
  }

  private matchesBulkFilter(el: PlacedElement): boolean {
    const def = ELEMENT_BY_ID[el.defId];
    if (!def) return false;
    if (this.bulkSelectFilter === "roads") return Boolean(def.isRoadNetwork || def.isRailNetwork);
    if (this.bulkSelectFilter === "buildings") return !def.isNetwork;
    if (this.bulkSelectFilter === "aqueducts") return false;
    return true;
  }

  private collectBulkAtGrid(gx: number, gz: number): string[] {
    const added: string[] = [];
    for (const el of this.renderLayout.sitesCovering(gx, gz)) {
      if (!this.matchesBulkFilter(el) || this.bulkStrokeIds.has(el.id)) continue;
      this.bulkStrokeIds.add(el.id);
      added.push(el.id);
    }
    return added;
  }

  private sweepBulkAqueduct(from: { x: number; y: number }, to: { x: number; y: number }, includeStart: boolean): void {
    // Trace the visible channel at screen height, including the space between coalesced touch events.
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 4));
    const keys: string[] = [];
    for (let step = includeStart ? 0 : 1; step <= steps; step++) {
      const hit = this.raycastAqueduct(THREE.MathUtils.lerp(from.x,to.x,step/steps), THREE.MathUtils.lerp(from.y,to.y,step/steps));
      if (!hit) continue;
      const key = tileKey(...hit);
      if (this.bulkStrokeIds.has(key)) continue;
      this.bulkStrokeIds.add(key);
      keys.push(key);
    }
    if (keys.length) this.callbacks.onBulkSelectAqueducts?.(keys, "add");
  }

  private raycastPlacedElement(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    // Prioritize placed roads and buildings FIRST so buses/taxis/transit trails riding over a road
    // NEVER hijack a road tap into opening the full-screen Transit sheet!
    const placedHits = this.placedGroup.intersectParcels(this.raycaster);
    for (const h of placedHits) {
      let cur: THREE.Object3D | null = h.object;
      while (cur) {
        if (!cur.visible && !cur.userData.crossingDeckPick) break;
        if (cur.userData?.elementId) {
          const elId = cur.userData.elementId as string;
          if (this.selectionFilter !== "all") {
            const el = this.sceneSites.get(elId);
            const def = el ? ELEMENT_BY_ID[el.defId] : undefined;
            if (def && !matchesSelectionFilter(def, this.selectionFilter)) {
              break; // Skip dimmed layers so clicks hit underlying roads/pipes/utilities
            }
          }
          return elId;
        }
        cur = cur.parent;
      }
    }
    const grid = this.computePointerGrid(clientX, clientY);
    if (grid) {
      const [gx, gz] = grid;
      const pending = this.renderLayout.occupancy.get(tileKey(gx, gz));
      if (pending && this.pendingParcelOutlines.has(pending.id) &&
          matchesSelectionFilter(ELEMENT_BY_ID[pending.defId], this.selectionFilter)) return pending.id;
      const landform = this.renderLayout.sitesCovering(gx, gz).find(e =>
        isLandformElement(e.defId) &&
          (this.selectionFilter === "all" || matchesSelectionFilter(ELEMENT_BY_ID[e.defId], this.selectionFilter)));
      if (landform) return landform.id;
    }
    if (!this.bulkSelectMode) {
      const mobilityHits = this.raycaster.intersectObjects([this.mobilityVisuals.root], true);
      for (const h of mobilityHits) {
        let cur: THREE.Object3D | null = h.object;
        while (cur) {
          if (cur.userData?.serviceId) {
            return cur.userData.serviceId as string;
          }
          cur = cur.parent;
        }
      }
    }
    return null;
  }

  // HUD and sheet controls sit above the canvas. A second finger there still invalidates the stroke.
  private onOutsidePointerDown = (e: PointerEvent) => {
    if (this.graphicsPaused) return;
    if (e.pointerType === "touch" && e.target !== this.canvas && this.activePointers.size === 1) {
      this.cancelSculptGesture();
      if (this.worksTool?.kind === "aqueduct") {
        this.worksStroke = [];
        this.isPointerDown = false;
        this.updateHoverOverlay();
      }
    }
  };
  private onSculptPointerLeave = () => {
    if (this.isPointerDown) return;
    this.idlePointerMove = undefined;
    this.clearSculptPointer();
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.graphicsPaused) return;
    this.notePhoneInput();
    this.flushPointerMoves();
    // The primary touch may have started on the HUD, outside the canvas.
    if ((this.worksTool?.live || this.worksTool?.kind === "aqueduct") && e.pointerType === "touch" && !e.isPrimary && !this.activePointers.size) return;
    this.stopWatchingConstruction();
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size >= 2) {
      const pts = Array.from(this.activePointers.values());
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      this.lastPinchDist = Math.hypot(dx, dy);
      this.lastPinchAngle = Math.atan2(dy, dx);
      this.lastPinchMid = {
        x: (pts[0].x + pts[1].x) * 0.5,
        y: (pts[0].y + pts[1].y) * 0.5,
      };
      this.hadMultiTouch = true;
      this.pendingTouchStart = null;
      this.cancelSculptGesture();
      this.worksStroke = [];
      this.networkStroke = [];
      this.cancelPendingOnTap = false;
      this.bulkLastGrid = null;
      this.bulkHasDragged = false;
      this.isPointerDown = false;
      this.pointerPanOverride = false;
      this.isDraggingCamera = true;
      this.rebuildNetworkStrokePreview();
      this.updateHoverOverlay();
      return;
    }

    this.hadMultiTouch = false;
    this.isPointerDown = true;
    this.pointerButton = e.button;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerPos = { x: e.clientX, y: e.clientY };
    this.isDraggingCamera = false;
    this.pendingTouchStart = null;
    this.cancelPendingOnTap = false;

    const panOverride = e.button === 1 || (e.button === 0 && this.spaceDown) || (e.button === 2 && e.shiftKey);
    this.pointerPanOverride = panOverride;
    if (panOverride || e.button === 2) {
      return;
    }
    if (this.callbacks.isPickingAqueductConnection?.()) return;

    // If a 2+ road/bridge stretch checkmark is hovering, tapping anywhere else on the canvas cancels it!
    if (e.button === 0 && (this.pendingNetworkStroke || this.hasPendingBridgeConfirm)) {
      this.cancelPendingOnTap = true;
      return;
    }
    if (this.pendingAqueductDraft) return;

    const g = this.worksTool?.kind === "aqueduct"
      ? this.aqueductTileAt(e.clientX, e.clientY)
      : this.computePointerGrid(e.clientX, e.clientY);
    this.hoverGrid = g;
    this.updateHoverOverlay();

    // Bulk draw-to-select mode: prepare stroke across roads/buildings
    if (e.button === 0 && this.bulkSelectMode) {
      this.bulkStrokeIds.clear();
      this.bulkHasDragged = false;
      this.bulkAqueductStroke = this.bulkSelectFilter === "aqueducts" ||
        (this.bulkSelectFilter === "all" && !this.selectedIds.length &&
          (this.highlightKeys.length > 0 || Boolean(this.raycastAqueduct(e.clientX, e.clientY))));
      this.bulkLastGrid = g;
      return;
    }

    if (e.button === 0 && this.worksTool?.live) {
      if (!g || !this.hoverVoxel) return;
      const vox = { vx: this.hoverVoxel[0], vz: this.hoverVoxel[1] };
      if (e.pointerType === "touch") {
        // Wait a moment: if a second finger lands, this was the start of a pan or zoom, not a brush stroke.
        this.dropPendingSculpt();
        this.pendingSculpt = { vox, path: [], x: e.clientX, y: e.clientY, timer: window.setTimeout(() => { if (this.pendingSculpt) this.startLiveGesture(this.pendingSculpt.vox); }, TOUCH_SCULPT_DELAY_MS) };
      } else this.startLiveGesture(vox);
      return;
    }
    if (e.button === 0 && this.worksTool && g) {
      const pt: GridPoint =
        isVoxelSculptTool(this.worksTool) && this.hoverVoxel
          ? { gx: g[0], gz: g[1], vx: this.hoverVoxel[0], vz: this.hoverVoxel[1] }
          : { gx: g[0], gz: g[1] };
      const anchor = this.worksTool.kind === "aqueduct" ? this.aqueductAnchor : this.worksAnchor;
      this.worksStroke = anchor && !sameTile(anchor, pt) ? [anchor, pt] : [pt];
      this.updateHoverOverlay();
      return;
    }

    // Catalog networks share the same draft gesture. Taps place one tile on release.
    if (e.button === 0 && this.brush.kind === "place" && this.brush.defId && g && linearBuild(ELEMENT_BY_ID[this.brush.defId])) {
      if (e.pointerType === "touch") {
        this.pendingTouchStart = {gx:g[0], gz:g[1], clientX:e.clientX, clientY:e.clientY};
      } else {
        this.networkStroke = [{gx:g[0], gz:g[1]}];
        this.rebuildNetworkStrokePreview();
        this.updateHoverOverlay();
      }
    }
  };

  private extendNetworkStroke(gx: number, gz: number): boolean {
    const last = this.networkStroke.at(-1);
    if (!last) {
      this.networkStroke.push({gx,gz});
      return true;
    }
    if (last.gx === gx && last.gz === gz) return false;
    const def = this.brush.defId ? ELEMENT_BY_ID[this.brush.defId] : undefined;
    const step = roadPointerPath(last, {gx,gz}, point => {
      const site = this.renderLayout.occupancy.get(tileKey(point.gx, point.gz));
      const neighbor = site && ELEMENT_BY_ID[site.defId];
      return Boolean(site && !site.sculptsTerrain && neighbor?.id !== def?.id &&
        !(def?.isRoadNetwork && neighbor?.isRoadNetwork));
    });
    // Keep revisits for continuity. The planner charges each tile once.
    const added = step.slice(0, MAX_NETWORK_STROKE_POINTS - this.networkStroke.length);
    this.networkStroke.push(...added);
    return added.length > 0;
  }


  private hoverAt(x: number, y: number) {
    const prevVoxel = this.hoverVoxel;
    const g = this.worksTool?.kind === "aqueduct" ? this.aqueductTileAt(x, y) : this.computePointerGrid(x, y);
    const voxelChanged =
      Boolean(this.worksTool && isVoxelSculptTool(this.worksTool)) &&
      ((!prevVoxel && Boolean(this.hoverVoxel)) ||
        (Boolean(prevVoxel) && !this.hoverVoxel) ||
        (prevVoxel && this.hoverVoxel && (prevVoxel[0] !== this.hoverVoxel[0] || prevVoxel[1] !== this.hoverVoxel[1])));
    if (this.hoverGrid?.[0] !== g?.[0] || this.hoverGrid?.[1] !== g?.[1] || voxelChanged) {
      this.hoverGrid = g;
      this.updateHoverOverlay();
    }

    return g;
  }

  private onPointerMove = (e: PointerEvent) => {
    if (this.graphicsPaused) return;
    if (this.activePointers.has(e.pointerId)) this.pointerMoves.push(e);
    else if (!this.activePointers.size) this.idlePointerMove = e;
    this.scheduleInteractionFrame();
  };

  private scheduleInteractionFrame(): void {
    if (this.graphicsPaused || document.hidden || this.interactionFrameId) return;
    this.interactionFrameId = requestAnimationFrame(this.flushInteractionFrame);
  }

  private flushPointerMoves(): void {
    const moves = this.pointerMoves;
    const idle = this.idlePointerMove;
    this.pointerMoves = [];
    this.idlePointerMove = undefined;
    for (const move of moves) this.applyPointerMove(move);
    if (idle) this.applyPointerMove(idle);
  }

  private readonly flushInteractionFrame = () => {
    if (this.interactionFrameId) cancelAnimationFrame(this.interactionFrameId);
    this.interactionFrameId = 0;
    if (this.graphicsPaused) return;
    try {
      if (this.pointerMoves.length || this.idlePointerMove) this.flushPointerMoves();
      const pending = this.pendingSceneState;
      this.pendingSceneState = undefined;
      if (pending && (pending.state !== this.renderState || this.renderEra !== this.appearanceEra)) {
        const now = performance.now();
        this.syncScene(pending.state, pending.selectedIds);
        this.sceneSyncMs = performance.now() - now;
      } else if (pending) {
        this.setSelection(pending.selectedIds);
        if (this.heldSculptPreview) this.engineering.sync(pending.state, this.appearanceEra, true);
      }
      this.processTerrainPresentation();
      this.processParcelWork();
      if (this.outlinesDirty) {
        this.outlinesDirty = false;
        this.rebuildSelectionAndRadiusOverlays();
      }
      if (this.smokeDirty) {
        this.smokeDirty = false;
        this.rebuildSmokeOutlets();
      }
      if (this.beaconsDirty) {
        this.beaconsDirty = false;
        this.rebuildBeacons();
      }
      if (this.farmsDirty) {
        this.farmsDirty = false;
        const sites = this.gameState.elements.filter(site => this.farmSites.has(site.id));
        this.farmActivity.syncHerds(sites, this.placedEntries);
      }
      if (this.parcelRequests.size < 10 && (this.urgentParcelIds.size || this.dirtyParcelIds.size) ||
          [...this.parcelRequests.values()].some(request => request.ready)) this.scheduleInteractionFrame();
      if (this.networkPreviewDirty) {
        this.networkPreviewDirty = false;
        this.drawNetworkStrokePreview();
      }
      if (this.hoverPreviewDirty) {
        this.hoverPreviewDirty = false;
        this.drawHoverOverlay();
      }
      this.installReadyPreviews();
    } catch (error) {
      this.handleGraphicsError("updating the map cursor", error);
    }
  };

  private applyPointerMove(e: PointerEvent): void {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    } else if (this.activePointers.size) return;

    if (this.activePointers.size >= 2) {
      const pts = Array.from(this.activePointers.values());
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const mid = {
        x: (pts[0].x + pts[1].x) * 0.5,
        y: (pts[0].y + pts[1].y) * 0.5,
      };

      if (this.lastPinchDist && dist > 6 && Math.abs(dist - this.lastPinchDist) > 0.5) {
        const ratio = this.lastPinchDist / dist;
        this.zoomBy(THREE.MathUtils.clamp(ratio, 0.85, 1.18));
      }

      if (this.lastPinchAngle !== null) {
        const diff = Math.atan2(
          Math.sin(angle - this.lastPinchAngle),
          Math.cos(angle - this.lastPinchAngle),
        );
        if (Math.abs(diff) > 0.001) {
          this.rotateCameraBy(-diff);
        }
      }

      if (this.lastPinchMid !== null) {
        const midDx = mid.x - this.lastPinchMid.x;
        const midDy = mid.y - this.lastPinchMid.y;
        if (Math.abs(midDx) > 0.25 || Math.abs(midDy) > 0.25) {
          if (this.cameraMode === "walk") {
            this.walkYaw -= midDx * 0.0045;
            this.walkPitch = THREE.MathUtils.clamp(this.walkPitch - midDy * 0.0045, -1.1, 0.9);
          } else if (this.cameraMode === "orbit") {
            // In 1-finger orbit mode, 2-finger drag pans smoothly across the island
            const viewH = Math.max(200, this.canvas.clientHeight || window.innerHeight);
            const worldPerPx = (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * this.spherical.radius) / viewH;
            const fwdScale = worldPerPx / Math.max(0.35, Math.cos(this.spherical.phi));
            const right = new THREE.Vector3(Math.cos(this.spherical.theta), 0, -Math.sin(this.spherical.theta));
            const fwd = new THREE.Vector3(-Math.sin(this.spherical.theta), 0, -Math.cos(this.spherical.theta));
            this.target.addScaledVector(right, -midDx * worldPerPx);
            this.target.addScaledVector(fwd, midDy * fwdScale);
          } else {
            // In default pan mode: 2-finger vertical drag tilts viewing angle (straight overhead <-> low angle),
            // while horizontal slide glides smoothly sideways.
            if (Math.abs(midDy) > 0.25) {
              this.spherical.phi -= midDy * 0.0065;
            }
            if (Math.abs(midDx) > 0.25) {
              const viewH = Math.max(200, this.canvas.clientHeight || window.innerHeight);
              const worldPerPx = (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * this.spherical.radius) / viewH;
              const right = new THREE.Vector3(Math.cos(this.spherical.theta), 0, -Math.sin(this.spherical.theta));
              this.target.addScaledVector(right, -midDx * worldPerPx);
            }
          }
          this.updateCameraTransform();
        }
      }

      this.lastPinchDist = dist;
      this.lastPinchAngle = angle;
      this.lastPinchMid = mid;
      return;
    }

    const hasTool = this.brush.kind !== "none" || Boolean(this.worksTool) || this.bulkSelectMode;
    if (!this.isPointerDown) {
      if (e.target === this.canvas && this.worksTool?.live && !this.hadMultiTouch) {
        this.trackSculptPointer(e.clientX, e.clientY);
      } else if (hasTool && !this.worksTool?.live && e.target === this.canvas) this.hoverAt(e.clientX, e.clientY);
      return;
    }

    const previousPointer = this.lastPointerPos;
    const dx = e.clientX - previousPointer.x;
    const dy = e.clientY - previousPointer.y;
    this.lastPointerPos = { x: e.clientX, y: e.clientY };

    // PC camera pan/orbit overrides always take priority over placement strokes
    const panOverrideNow = this.pointerPanOverride || this.pointerButton === 1 || (this.pointerButton === 0 && this.spaceDown);
    if (panOverrideNow || this.pointerButton === 2) {
      const totalDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (totalDist > 2 || panOverrideNow) {
        this.isDraggingCamera = true;
      }
      if (this.cameraMode === "walk") {
        this.walkYaw -= dx * 0.0045;
        this.walkPitch = THREE.MathUtils.clamp(this.walkPitch - dy * 0.0035, -1.1, 0.9);
      } else if (this.pointerButton === 2 && !e.shiftKey && !panOverrideNow) {
        this.spherical.theta -= dx * 0.0065;
        this.spherical.phi -= dy * 0.0055;
      } else {
        const panScale = this.spherical.radius * 0.0016;
        const right = new THREE.Vector3(Math.cos(this.spherical.theta), 0, -Math.sin(this.spherical.theta));
        const fwd = new THREE.Vector3(-Math.sin(this.spherical.theta), 0, -Math.cos(this.spherical.theta));
        this.target.addScaledVector(right, -dx * panScale);
        this.target.addScaledVector(fwd, dy * panScale);
        this.target.y = THREE.MathUtils.lerp(this.target.y, 0, 0.15);
      }
      this.updateCameraTransform();
      return;
    }

    if (this.worksTool?.live && this.pointerButton === 0 && !this.hadMultiTouch) {
      for (const point of e.getCoalescedEvents?.() ?? []) this.trackSculptPointer(point.clientX, point.clientY);
      this.trackSculptPointer(e.clientX, e.clientY);
      if (this.pendingSculpt && Math.hypot(e.clientX - this.pendingSculpt.x, e.clientY - this.pendingSculpt.y) > 6)
        this.startLiveGesture(this.pendingSculpt.vox);
      return;
    }
    if (this.worksTool?.kind === "aqueduct" && this.worksStroke.length && this.pointerButton === 0) {
      this.updateAqueductStroke(e.clientX, e.clientY);
      return;
    }
    if (this.bulkSelectMode && this.bulkAqueductStroke && this.pointerButton === 0) {
      const started = this.bulkHasDragged;
      if (started || Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 5) {
        this.bulkHasDragged = true;
        this.sweepBulkAqueduct(started ? previousPointer : this.pointerDownPos, this.lastPointerPos, !started);
      }
      return;
    }

    const isStroke = this.bulkSelectMode || this.worksStroke.length > 0 ||
      (this.brush.kind === "place" && this.brush.defId && linearBuild(ELEMENT_BY_ID[this.brush.defId]));
    const g = isStroke ? this.hoverAt(e.clientX, e.clientY) : null;

    // Bulk draw-to-select brush sweep (Manhattan interpolated so fast drags never miss a road tile)
    if (this.bulkSelectMode && this.pointerButton === 0 && !this.cancelPendingOnTap && g) {
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved > 5) {
        const newlyAdded: string[] = [];
        if (!this.bulkHasDragged) {
          this.bulkHasDragged = true;
          if (this.bulkLastGrid) {
            newlyAdded.push(...this.collectBulkAtGrid(this.bulkLastGrid[0], this.bulkLastGrid[1]));
          }
        }
        const [tx, tz] = g;
        if (!this.bulkLastGrid) {
          this.bulkLastGrid = [tx, tz];
          newlyAdded.push(...this.collectBulkAtGrid(tx, tz));
        } else {
          let [cx, cz] = this.bulkLastGrid;
          let guard = 0;
          while ((cx !== tx || cz !== tz) && guard < 48) {
            guard += 1;
            if (cx !== tx) cx += Math.sign(tx - cx);
            else if (cz !== tz) cz += Math.sign(tz - cz);
            newlyAdded.push(...this.collectBulkAtGrid(cx, cz));
          }
          this.bulkLastGrid = [tx, tz];
        }
        if (newlyAdded.length > 0) {
          this.callbacks.onBulkSelectElements?.(newlyAdded, "add");
        }
        return;
      }
      return;
    }

    if (this.worksTool && this.worksStroke.length && this.pointerButton === 0) {
      const previous = this.worksStroke.at(-1)!;
      if (isVoxelSculptTool(this.worksTool) && g && this.hoverVoxel) {
        const [vx, vz] = this.hoverVoxel;
        if (vx !== previous.vx || vz !== previous.vz) {
          this.worksStroke.push({ gx: g[0], gz: g[1], vx, vz });
          this.updateHoverOverlay();
        }
      } else if (g && (g[0] !== previous.gx || g[1] !== previous.gz)) {
        this.worksStroke.push({ gx: g[0], gz: g[1] });
        this.updateHoverOverlay();
      }
      return;
    }

    if (!this.cancelPendingOnTap && this.pointerButton === 0 && this.brush.kind === "place" && this.brush.defId &&
        linearBuild(ELEMENT_BY_ID[this.brush.defId]) && g) {
      let strokeChanged = false;
      if (this.pendingTouchStart) {
        const start = this.pendingTouchStart;
        if (Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) <= 4) return;
        this.pendingTouchStart = null;
        strokeChanged = this.extendNetworkStroke(start.gx, start.gz);
      }
      const extended = this.extendNetworkStroke(g[0], g[1]);
      if (strokeChanged || extended) {
        this.rebuildNetworkStrokePreview();
        this.updateHoverOverlay();
      }
      return;
    }

    const totalDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (totalDist > 5) {
      this.isDraggingCamera = true;
    }

    if (!this.isDraggingCamera) return;

    if (this.cameraMode === "walk") {
      this.walkYaw -= dx * 0.0045;
      this.walkPitch = THREE.MathUtils.clamp(this.walkPitch - dy * 0.0035, -1.1, 0.9);
      this.updateCameraTransform();
      return;
    }

    const wantOrbit =
      this.pointerButton === 2 ||
      (this.pointerButton === 0 && (this.cameraMode === "orbit" || e.altKey));

    if (wantOrbit) {
      this.spherical.theta -= dx * 0.0072;
      this.spherical.phi -= dy * 0.0062;
    } else {
      const viewH = Math.max(200, this.canvas.clientHeight || window.innerHeight);
      const worldPerPx = (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * this.spherical.radius) / viewH;
      const fwdScale = worldPerPx / Math.max(0.35, Math.cos(this.spherical.phi));
      const right = new THREE.Vector3(Math.cos(this.spherical.theta), 0, -Math.sin(this.spherical.theta));
      const fwd = new THREE.Vector3(-Math.sin(this.spherical.theta), 0, -Math.cos(this.spherical.theta));
      this.target.addScaledVector(right, -dx * worldPerPx);
      this.target.addScaledVector(fwd, dy * fwdScale);
      this.target.y = THREE.MathUtils.lerp(this.target.y, 0, 0.15);
    }
    this.updateCameraTransform();
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.graphicsPaused) return;
    if (this.activePointers.has(e.pointerId)) this.flushPointerMoves();
    if (!this.activePointers.delete(e.pointerId)) return;
    this.notePhoneInput();
    if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
      this.lastPinchAngle = null;
      this.lastPinchMid = null;
    }

    if (this.hadMultiTouch) {
      if (this.activePointers.size === 1) {
        // Seamless 2-finger -> 1-finger handoff without needing to lift and retouch
        const remaining = Array.from(this.activePointers.values())[0];
        this.lastPointerPos = { x: remaining.x, y: remaining.y };
        this.pointerDownPos = { x: remaining.x, y: remaining.y };
        this.isPointerDown = true;
        this.isDraggingCamera = true;
        return;
      }
      this.hadMultiTouch = false;
      this.pendingTouchStart = null;
      this.isPointerDown = false;
      this.pointerPanOverride = false;
      this.isDraggingCamera = false;
        return;
    }

    if (!this.isPointerDown) return;
    this.isPointerDown = false;

    if (this.isDraggingCamera && e.pointerType !== "touch" && (this.brush.kind !== "none" || this.worksTool)) {
      this.camera.updateMatrixWorld();
      this.hoverAt(e.clientX, e.clientY);
    }
    if (this.pointerPanOverride) {
      this.pointerPanOverride = false;
      this.pendingTouchStart = null;
      return;
    }
    if (this.callbacks.isPickingAqueductConnection?.()) {
      if (!this.isDraggingCamera && e.button === 0) {
        const grid = this.computePointerGrid(e.clientX, e.clientY);
        if (grid) this.callbacks.onPickAqueductConnection?.(grid[0], grid[1], this.raycastPlacedElement(e.clientX, e.clientY) ?? undefined);
      }
      return;
    }

    if (this.cancelPendingOnTap) {
      this.cancelPendingOnTap = false;
      if (!this.isDraggingCamera && e.button === 0) {
        this.callbacks.onCancelPendingStroke?.();
      }
      return;
    }

    if (this.bulkSelectMode && e.button === 0) {
      if (this.bulkAqueductStroke && !this.isDraggingCamera) {
        const to = {x:e.clientX, y:e.clientY};
        if (this.bulkHasDragged || Math.hypot(to.x - this.pointerDownPos.x, to.y - this.pointerDownPos.y) > 5) {
          this.sweepBulkAqueduct(this.bulkHasDragged ? this.lastPointerPos : this.pointerDownPos, to, !this.bulkHasDragged);
        } else {
          const hit = this.raycastAqueduct(to.x, to.y);
          if (hit) this.callbacks.onBulkSelectAqueducts?.([tileKey(...hit)], "toggle");
        }
        this.bulkAqueductStroke = false;
        this.bulkHasDragged = false;
        this.bulkLastGrid = null;
        this.bulkStrokeIds.clear();
        return;
      }
      const wasDragged = this.bulkHasDragged;
      this.bulkAqueductStroke = false;
      this.bulkHasDragged = false;
      this.bulkLastGrid = null;
      this.bulkStrokeIds.clear();
      if (!wasDragged && !this.isDraggingCamera) {
        const hitId = this.raycastPlacedElement(e.clientX, e.clientY);
        if (hitId) {
          const hitEl = this.gameState.elements.find((item) => item.id === hitId);
          if (hitEl && this.matchesBulkFilter(hitEl)) {
            this.callbacks.onBulkSelectElements?.([hitId], "toggle");
          }
        }
      }
      return;
    }

    if ((this.networkStroke.length || this.pendingTouchStart) && e.button === 0 && this.brush.kind === "place" && this.brush.defId) {
      const start = this.pendingTouchStart;
      this.pendingTouchStart = null;
      if (start) this.extendNetworkStroke(start.gx, start.gz);
      const movedAtRelease = start
        ? Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 4
        : e.clientX !== this.lastPointerPos.x || e.clientY !== this.lastPointerPos.y;
      if (movedAtRelease) {
        const g = this.computePointerGrid(e.clientX, e.clientY);
        if (g && this.extendNetworkStroke(g[0], g[1])) this.liveNetworkDraft = null;
      }
      const points = this.networkStroke;
      const draft = this.liveNetworkDraft;
      this.networkStroke = [];
      this.liveNetworkDraft = null;
      if (points.length === 1) {
        this.rebuildNetworkStrokePreview();
        this.updateHoverOverlay();
        this.showEditMarker(points[0].gx, points[0].gz);
        this.callbacks.onTilePlace(points[0].gx, points[0].gz);
        return;
      }
      const pending = draft ?? {defId:this.brush.defId, points, plan:this.planNetworkPreview(this.brush.defId, points)};
      this.pendingNetworkStroke = pending.plan.valid ? pending : null;
      if (!draft || !this.pendingNetworkStroke) this.rebuildNetworkStrokePreview();
      this.updateHoverOverlay();
      if (this.pendingNetworkStroke) this.callbacks.onPendingNetworkStroke?.(this.pendingNetworkStroke);
      return;
    }

    // Include the release position, even when the browser combined the last movement with pointerup.
    if (this.pendingSculpt || this.liveGesture) this.trackSculptPointer(e.clientX, e.clientY);
    // A tap shorter than the touch delay still sculpts: start and finish in one go.
    if (this.pendingSculpt) this.startLiveGesture(this.pendingSculpt.vox);
    if (this.liveGesture) {
      this.endLiveGesture(false);
      if (e.pointerType === "touch") this.clearSculptPointer();
      return;
    }
    if (this.worksTool?.live) {
      if (e.pointerType === "touch") this.clearSculptPointer();
      return;
    }
    if (this.pendingAqueductDraft) return;
    if (this.worksTool && this.worksStroke.length && e.button === 0) {
      if (this.worksTool.kind === "aqueduct") {
        // Freeze the last rendered route. Touch release coordinates can round onto a different bay.
        const points = this.worksStroke;
        this.worksStroke = [];
        if (points.length === 1 && !this.aqueductAnchor) {
          this.aqueductAnchor = points[0];
          this.updateHoverOverlay();
        } else {
          this.aqueductAnchor = this.worksTool.aqueductAnchor ?? null;
          const live = this.liveAqueductDraft;
          const draft = live?.tool === this.worksTool && live.points === points
            ? live : { tool: this.worksTool, points, plan: planInfrastructureStroke(this.gameState, this.worksTool, points) };
          if (draft === live) this.shownAqueductDraft = draft;
          this.liveAqueductDraft = null;
          this.setPendingAqueductDraft(draft);
          this.callbacks.onInfrastructureStroke?.(draft.tool, draft.points, draft.plan, this.gameState);
        }
        return;
      }
      const points = this.worksStroke;
      this.worksStroke = [];
      if (this.worksTool.kind === "bridge" && points.length === 1 && !this.worksAnchor && !this.gameState.infrastructure?.spans[tileKey(points[0].gx, points[0].gz)]) this.worksAnchor = points[0];
      else {
        this.worksAnchor = null;
        this.callbacks.onInfrastructureStroke?.(this.worksTool, points);
      }
      this.updateHoverOverlay();
      return;
    }

    if (!this.isDraggingCamera && e.button === 0) {
      const g = this.computePointerGrid(e.clientX, e.clientY);
      if (this.brush.kind === "move" && this.brush.movingGroupIds?.length && g) {
        this.callbacks.onGroupMoveTarget?.(g[0], g[1]);
      } else if (this.brush.kind === "move" && this.brush.movingElementId && g) {
        this.showEditMarker(g[0], g[1]);
        this.callbacks.onTileMoveCommit(this.brush.movingElementId, g[0], g[1]);
      } else if (this.brush.kind === "place" && this.brush.defId && g) {
        const def = ELEMENT_BY_ID[this.brush.defId];
        if (!linearBuild(def)) {
          this.showEditMarker(g[0], g[1]);
          this.callbacks.onTilePlace(g[0], g[1]);
        }
      } else {
        if (this.callbacks.onMapTap?.() || (g && this.callbacks.onInspectTile?.(g[0], g[1]))) return;
        const duct = this.raycastAqueduct(e.clientX, e.clientY);
        if (duct && this.callbacks.onSelectAqueduct?.(duct[0], duct[1])) return;
        const hitId = this.raycastPlacedElement(e.clientX, e.clientY);
        if (hitId && this.gameState.mobility?.lines.some((l) => l.id === hitId)) this.callbacks.onSelectService?.(hitId);
        else if (hitId) {
          this.setSelection([hitId]);
          this.callbacks.onSelectElement(hitId, e.shiftKey);
        }
        else if (g && this.callbacks.onEmptyTileTap) this.callbacks.onEmptyTileTap(g[0], g[1]);
        else this.callbacks.onSelectElement(null, e.shiftKey);
      }
    }
  };

  private showEditMarker(gx: number, gz: number): void {
    if (!this.editMarker) return;
    const [x, z] = gridToWorldCenter(gx, gz);
    const surface = getTerrainCell(this.gameState, gx, gz);
    this.editMarker.position.set(x, Math.max(surface.elevation, surface.waterLevel) + .15, z);
    this.editMarker.scale.set(TILE_SIZE, .18, TILE_SIZE);
    this.editMarker.visible = true;
    this.editMarkerUntil = performance.now() + 450;
    this.editMarkerFrame = this.renderer.info.render.frame;
  }

  private onPointerCancel = (e: PointerEvent) => {
    if (!this.activePointers.delete(e.pointerId)) return;
    this.pointerMoves = this.pointerMoves.filter(move => move.pointerId !== e.pointerId);
    this.cancelSculptGesture();
    this.worksStroke = [];
    this.worksAnchor = null;
    this.networkStroke = [];
    this.cancelPendingOnTap = false;
    this.bulkHasDragged = false;
    this.bulkLastGrid = null;
    this.bulkStrokeIds.clear();
    this.pendingTouchStart = null;
    this.rebuildNetworkStrokePreview();
    this.updateHoverOverlay();
    if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
      this.lastPinchAngle = null;
      this.lastPinchMid = null;
    }
    if (this.activePointers.size === 0) {
      this.hadMultiTouch = false;
      this.isPointerDown = false;
      this.pointerPanOverride = false;
      this.isDraggingCamera = false;
      }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.graphicsPaused) return;
    this.notePhoneInput();
    e.preventDefault();
    this.flushPointerMoves();
    const rawDelta = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaMode === 2 ? e.deltaY * 120 : e.deltaY;
    const clamped = THREE.MathUtils.clamp(rawDelta, -180, 180);
    const factor = 1 + clamped * 0.0016;

    if (this.cameraMode === "walk") {
      this.zoomBy(factor);
      return;
    }

    // Gently pull target toward cursor ground intersection when zooming in on an element!
    if (clamped < 0) {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
        const pull = Math.min(0.22, Math.abs(clamped) * 0.0014);
        this.target.x = THREE.MathUtils.lerp(this.target.x, hit.x, pull);
        this.target.z = THREE.MathUtils.lerp(this.target.z, hit.z, pull);
      }
    } else {
      this.target.y = THREE.MathUtils.lerp(this.target.y, 0, 0.12);
    }

    this.zoomBy(factor);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.graphicsPaused) return;
    if (document.querySelector("dialog[open]") || (e.target instanceof Element && e.target.closest("input,textarea,select,button,summary,a,[contenteditable=true]"))) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.code === "Space") {
      this.cancelSculptGesture();
      this.spaceDown = true;
      e.preventDefault();
    }
    this.keysDown.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (e.code === "Space") {
      this.spaceDown = false;
    }
    this.keysDown.delete(e.code);
  };

  private onWindowBlur = () => {
    this.pointerMoves.length = 0;
    this.idlePointerMove = undefined;
    if (this.worksTool?.live) {
      this.activePointers.clear();
      this.hadMultiTouch = false;
      this.isPointerDown = false;
      this.isDraggingCamera = false;
      this.lastPinchDist = null;
      this.lastPinchAngle = null;
      this.lastPinchMid = null;
    }
    this.cancelSculptGesture();
    this.keysDown.clear();
    this.spaceDown = false;
    this.pointerPanOverride = false;
    this.pendingTouchStart = null;
  };

  private onResize = () => {
    if (this.graphicsPaused) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setDrawingBufferSize(w, h, Math.min(this.renderer.getPixelRatio(), this.pixelRatioLimit()));
  };

  private bindEvents(): void {
    this.canvas.addEventListener("webglcontextlost", this.onContextLost);
    this.canvas.addEventListener("webglcontextrestored", this.onContextRestored);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointerleave", this.onSculptPointerLeave);
    this.canvas.addEventListener("lostpointercapture", this.onPointerCancel);
    window.addEventListener("pointerdown", this.onOutsidePointerDown, true);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerCancel);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onWindowBlur);
    window.addEventListener("resize", this.onResize);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
  }

  public dispose(retireCanvas = false): void {
    if (this.disposed) return;
    this.disposed = true;
    this.pendingSceneState = undefined;
    this.stopRenderLoop();
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
    this.cancelSculptGesture();
    for (const id of this.curbPreviews.keys()) this.removeCurbPreview(id);
    this.clearNetworkStrokePreview();
    for (const id of this.previewAssets.keys()) this.discardPreviewAsset(id);
    if (this.ghostGroup) releaseParcelGeometry(this.ghostGroup);
    for (const id of this.parcelRequests.keys()) this.cancelParcelRequest(id);
    this.placedGroup.dispose();
    for (const entry of this.placedEntries.values()) releaseParcelGeometry(entry.group);
    this.parcelGpu?.reset();
    this.setHeatmap("none");
    this.clearGeography();
    this.engineering.dispose();
    this.outdoors.dispose();
    this.templeLights.dispose();
    this.plumes.dispose();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointerleave", this.onSculptPointerLeave);
    this.canvas.removeEventListener("lostpointercapture", this.onPointerCancel);
    window.removeEventListener("pointerdown", this.onOutsidePointerDown, true);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerCancel);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.unitCubeGeo.dispose();
    this.cloudMaterial.dispose();
    this.rain?.material.dispose();
    this.rain?.dispose();
    for (const material of this.villagerMaterials.values()) material.dispose();
    for (const particle of this.particles) (particle.mesh.material as THREE.Material).dispose();
    for (const ripple of this.shockwaveRings) {
      ripple.mesh.geometry.dispose();
      (ripple.mesh.material as THREE.Material).dispose();
    }
    this.wrenchMat.dispose();
    this.disconnectMat.dispose();
    this.crimeDarkMat.dispose();
    this.crimeStripeMat.dispose();
    this.crimeSkinMat.dispose();
    this.crimeLootMat.dispose();
    this.crimeCrowbarMat.dispose();
    this.crimeAlertMat.dispose();
    this.copBlackMat.dispose();
    this.copWhiteMat.dispose();
    this.copNavyMat.dispose();
    this.copCapMat.dispose();
    this.copGoldMat.dispose();
    this.copHeadlightMat.dispose();
    this.sirenRedMat.dispose();
    this.sirenBlueMat.dispose();
    this.farmActivity?.dispose();
    this.patrolCraft.dispose();
    this.mobilityVisuals?.dispose();
    if (this.cursorOutline) {
      if (this.cursorOutline.geometry !== this.flatCursorEdges) this.cursorOutline.geometry.dispose();
      (this.cursorOutline.material as THREE.Material).dispose();
    }
    this.flatCursorEdges?.dispose();
    this.editMarker?.material.dispose();
    this.selectionOutlineMaterial.dispose();
    this.bulkOutlineMaterial.dispose();
    this.quickOutlineMaterial.dispose();
    this.roadPreviewMaterial?.dispose();
    this.skippedRoadMarks.geometry.dispose();
    this.skippedRoadMarks.material.dispose();
    this.groupOutline.geometry.dispose();
    this.groupOutline.material.dispose();
    this.buildingPulse.geometry.dispose();
    this.buildingPulse.material.dispose();
    this.environmentTarget?.dispose();
    this.sunLight?.shadow.dispose();
    const gl = this.renderer.getContext();
    this.renderer.dispose();
    // React can reuse a connected canvas after an effect cleanup. Only retire a canvas
    // being replaced, and do it after the game's and Three's context listeners are gone.
    if ((retireCanvas || !this.canvas.isConnected) && !gl.isContextLost()) this.renderer.forceContextLoss();
  }
}
