import { DesktopControls } from "./components/DesktopControls";
import { isWindowsDesktop } from "./game/desktopPreferences";
import { passengerPorts } from "./game/ferryFleet";
import type { FerryDraft } from "./components/MobilityPanel";
import { isLandformElement } from "./game/terrainInteraction";
import { greatWallRun, linearBuild } from "./game/greatWall";
import { IslandAutosave } from "./game/islandAutosave";
import { canDecorateForChristmas, christmasActionLabel, toggleChristmasDecorations } from "./game/christmasDecorations";
import { applyRoadRegrade, convertLegacyWall, previewWallConversion, planNetworkStroke, planRoadRegrade } from "./game/roadConstruction";
import { isGradeRoad } from "./game/roadGrades";
import { downloadWorld, importWorldIntoSlot, readLinkedWorld, type TransferWorld } from "./game/worldTransfer";
import { creditIslandGift, giftIslandId, newIslandId } from "./game/islandGifts.mjs";
import { autosync, islandGiftFor, scheduleAccountSync, syncState, watchSync } from "./game/accountSync";
import { currentPlayer, slotKey, readPlayerItem, writePlayerItem, deviceIssue, onDeviceChange, flushDevice, type DeviceSaveStatus } from "./game/deviceSaves";
import { RailOperations } from "./components/RailOperations";
import { rememberBuildingEdit, undoBuildingEdit } from "./game/constructionHistory";
import { editIsland, islandSpatialLookup } from "./game/islandEdit";
import type { IslandPlayerCommand, IslandPlayerCommandResult } from "./game/islandPlayerCommand";
import { SimulationWorkerClient } from "./game/simulationWorkerClient";
import { runSimulationEdit, type SimulationStep } from "./game/simulationWorkerProtocol";
import { latestIslandEdit, rememberCityEdit, rememberIslandEdit, undoIslandEdit, type IslandUndoScope } from "./game/islandHistory";
import { catalogBridgeStyle, restyleCatalogBridge } from "./game/catalogBridge";
import { bridgeTier } from "./game/bridgeWorks";
import { dispatchFire } from "./game/projectOperations";
import { dispatchVessel, previewWaterPassage } from "./game/mobility";
import { buildingCharges, constructionCost, transfer } from "./game/cityEconomy";
import "./islandDesk.css";
import { Connections, GodControls } from "./components/IslandControls";
import { InfrastructurePanel, defaultSculptTool, worksToolLabel } from "./components/InfrastructurePanel";
import { CityEconomyPanel } from "./components/CityEconomyPanel";
import { AQUEDUCT_OUTLETS, applyAqueductEdit, applyInfrastructureStroke, applyLandformFit, applyLandformPlacement, planAqueductEdit, previewLandformFit, planInfrastructureStroke, undoInfrastructure, redoInfrastructure, canRedoInfrastructure, beginSculpt, affordableSculptTiles, dabSculpt, commitSculpt, sculptCost, aqueductConnectionKey, aqueductConnectionOptions, aqueductConnectionPoint, aqueductConnectionSideLabel, aqueductEndpoints, aqueductRunAt, aqueductRunInfo, aqueductSelectionFingerprint, ensureInfrastructure, getTerrainCell, hydraulics, setFacilityControl, toolStageAccess, validAqueductConnection, type AqueductConnectionRole, type AqueductConnectionSetting, type AqueductEdit, type AqueductScope, type Conduit, type GridPoint, type InfrastructureTool, SculptSession, type WorksPreview } from "./game/terrain";
import type { SculptReplay } from "./game/sculptEngine";
import { BRUSH_KEY, BRUSH_SIZES, isLandKind, landTool, landToolFor, loadBrush, worksToolFor, type BrushSettings, type LandKind } from "./game/sculptTools";
import { SculptBar, sculptLockStage } from "./components/SculptBar";
import { OutdoorBrushBar } from "./components/OutdoorBrushBar";
import { isOutdoorTool, OutdoorStroke, outdoorStage, type OutdoorBrushKind, type OutdoorBrushTool } from "./game/outdoorBrush";
import { AqueductCard, AqueductExtensionDialog } from "./components/AqueductCard";
import { aqueductQuickMenu, type AqueductEditControls, type AqueductView } from "./components/AqueductQuickMenu";
import { AqueductConnectionEditor, type AqueductConnectionChoice } from "./components/AqueductConnectionEditor";
import { AqueductConfirmation, AqueductPlacement, aqueductTiles, type AqueductOptions } from "./components/AqueductPlacement";
import { BulkBar } from "./components/BulkBar";
import { type StyleChoice } from "./game/bulkStyle";
import { VOXELS_PER_TILE, VOXEL_PITCH, effectiveVoxelRadius, isVoxelSculptTool } from "./game/voxelTerrain";
import { visitPracticeRailway } from "./game/practiceRailway";
import { ExampleIslands, WorldGuide } from "./components/ExampleIslands";
import { EXAMPLE_WORLDS, createExampleWorld, type ExampleMode, type ExampleWorldId } from "./game/exampleWorlds";
import { loadModeState, persistMode, readExampleRoute, resumeIsland, lastActiveSlot, islandSaveKey } from "./game/activeIsland";
import { createCanalDistrict } from "./game/canalDistrict";
import React, { startTransition, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AlertOctagon, ArrowDown, ArrowUp, Check, ChevronLeft, Layers, Minus, Move, Plus, RotateCcw, RotateCw, ShieldAlert, Trash2, Undo2, Users, Waves, X } from "lucide-react";
import { settleStreetFacing } from "./game/streetFacing";
import { GameDialog } from "./components/GameDialog";
import { SharedIslandSession, type SharedIslandNavigation } from "./components/SharedIslandSession";
import { SharedIslandsLobby } from "./components/SharedIslandsLobby";
import { SharedIslandCrew } from "./components/SharedIslandCrew";
import { SharedIslandMarkers } from "./components/SharedIslandMarkers";
import type { SharedIslandConnection, SharedMapMarker, SharedPoint } from "./game/useSharedIsland";
import { compactAqueductPoints, MAX_SHARED_ELEMENTS, MAX_SHARED_ROUTE_LENGTH, packNetworkStroke, type SharedAqueductCommand, type SharedAqueductTarget, type SharedCommand, type SharedSculptDab } from "./game/sharedIsland";
import { SaveSlotsModal } from "./components/SaveSlotsModal";
import { ViewEnvPanel, ViewEnvTabs, type ViewEnvTab } from "./components/ViewEnvPanel";
import { BottomNav, type NavSheet } from "./components/BottomNav";
import { AlertPill, Hud, type HudStat } from "./components/Hud";
import { BuildSheet, type BuildCategory } from "./components/BuildSheet";
import { WorksCatalog } from "./components/WorksCatalog";
import { TransitContent, type TransitTab } from "./components/TransitSheet";
import { PlacementBar } from "./components/PlacementBar";
import { QuickBuildRing } from "./components/QuickBuildRing";
import { SelectionRing, type PendingConfirmAction } from "./components/SelectionRing";
import { EraThumbnailContext } from "./components/ElementFavicon";
import { islandProductAvailable, resumeAccessibleIsland } from "./game/islandLicenses";
import { IslandShop, useStoreAccess } from "./components/IslandShop";
import { productForMode, productForEra } from "./game/storeCatalog.mjs";
import { EraPresentation, PeriodPicker } from "./components/PeriodPicker";
import { eraElementName, normalizeEra, type EraKey } from "./game/eraStyles";
import { isEraArtReady, loadEraArt } from "./game/eraArtLoader";
import { GuideModal, type GuideModalState } from "./components/GuideModal";
import { InspectorSheet } from "./components/InspectorSheet";
import { LayersContent, LAYERS } from "./components/LayersSheet";
import { CitySheet, type CityTab } from "./components/CitySheet";
import { SettingsSheet } from "./components/SettingsSheet";
import { MoreSheet, type CursorBehavior, type MorePage } from "./components/MoreSheet";
import { ManagerDecisionCard } from "./components/ManagerDecisionCard";
import { GraphicsRecovery, type GraphicsRecoveryPhase } from "./components/GraphicsRecovery";
import { PixBuilderModal, type PixTab } from "./components/PixBuilderModal";
import { TutorialOverlay } from "./components/TutorialOverlay";
import { AnimatedSheetHost, BottomSheet, Button, ConfirmDialog, IconButton, Toasts, type SheetHeight, type UiToast } from "./components/ui";
import { alertIssues, type IssueFix } from "./game/cityIssues";
import {
  analyzeTileContext,
  createEmptyBuildHabits,
  loadBuildHabits,
  recordBuildHabit,
  recommendInstantQuickElements,
  recommendQuickCategories,
  recommendQuickElements,
  saveBuildHabits,
  type PlayerBuildHabits,
  type QuickBuildCategoryId,
} from "./game/adaptiveQuickBuild";
import {
  getDecisionTreeLeafElements,
  loadQuickBuildMode,
  saveQuickBuildMode,
  type DecisionTreeParentId,
  type QuickBuildMode,
} from "./game/quickBuildTree";
import {
  loadQuickMenuPrefs,
  recordQuickEditClick,
  recordQuickSculptUse,
  saveQuickMenuPrefs,
  type QuickMenuPrefs,
  type QuickSculptToolId,
  type SmartBuildFocus,
} from "./game/quickMenuPrefs";
import {
  createEmptyQuickDrawerHabits,
  loadQuickDrawerHabits,
  loadQuickDrawerPrefs,
  recommendQuickDrawerActions,
  recordQuickDrawerAction,
  saveQuickDrawerHabits,
  saveQuickDrawerPrefs,
  type QuickDrawerActionId,
  type QuickDrawerHabits,
  type QuickDrawerItem,
  type QuickDrawerPrefs,
} from "./game/adaptiveQuickDrawer";
import {
  type AutoCivProfile,
  type AutoStepOutcome,
  type ManagerChoice,
  type ManagerDecision,
  applyManagerChoice,
  createAutoCivProfile,
  generateManagerDecision,
  runAutoCivStep,
} from "./game/autoCivilization";
import { hydrateCustomElements } from "./game/customElements";
import { applyPixWorldPlan, type PixWorldApplyResult, type PixWorldPlan } from "./game/pixWorldActions";
import { MODE_TUTORIAL_LABELS, TUTORIAL_FLOWS, placementEvents, type TutorialEventKind } from "./game/tutorialFlows";
import { loadTutorialProgress, saveTutorialProgress, shouldAutoStartTutorial } from "./game/tutorialProgress";
import {
  type CivElementDef,
  ELEMENT_BY_ID,
  type GameMode,
  getMaxElementLevel,
  getMaxPlacementLevel,
  getStandardFootprintForLevel,
} from "./game/catalog";
import {
  type CivilizationSaveSlot,
  addCivilizationSlot,
  cloneGameStateSnapshot,
  deleteCivilizationSlot,
  loadSaveSlots,
  renameCivilizationSlot,
  persistNamedIsland,
} from "./game/saveSlots";
import {
  type GameState,
  type HeatmapKind,
  type PlacedElement,
  type SelectionFilter,
  type WeatherKind,
  buildOccupancyMap,
  checkPlacementValid,
  planConstruction,
  removePlacedElements,
  planRelocation,
  createInitialGameState,
  isNightTime,
  isUnconnectedBuilding,
  launchIslandAttack,
  maintainAllElements,
  maintainElement,
  maintenanceStatus,
  makeElementId,
  pushToast,
  randomVariant,
  recomputeConnectivityAndMetrics,
  resizeCrossing,resizeElementForLevel,
  stepSimulation,
  triggerCrimeIncident,
  groupMoveRestriction,
  planGroupRelocation,
} from "./game/simulation";
import {
  type AqueductMapDraft,
  type BuildBrush,
  type BulkSelectFilter,
  type CameraMode,
  type PendingNetworkStroke,
  type SelectionRingProjection,
  PixelWorldRenderer,
} from "./game/worldRenderer";

/** Outside God mode the sky runs on its own, so a save made with a locked clock or weather is unlocked on load. */
function unlockSky(state: GameState) {
  if (state.mode !== "god") { state.timeLocked = false; state.weatherLocked = false; }
  return state;
}

function IslandCloudNotice({ saveKey }: { saveKey: string }) {
  const sync = useSyncExternalStore(watchSync, syncState);
  if (sync.conflicts.includes(saveKey))
    return <p className="storage-notice" role="status">Account and device saves differ. Review both in More → Account.</p>;
  if (sync.failures.some(failure => failure.key === saveKey))
    return <p className="storage-notice" role="status">Account sync paused for this island. See More → Account.</p>;
  return null;
}

const idleBrush = (b: BuildBrush): BuildBrush => ({...b, kind: "none", defId: undefined, movingElementId: undefined, movingGroupIds: undefined, groupDestination: undefined});

export const App: React.FC = () =>
  <SharedIslandSession>{(sharedNavigation, shared) =>
    <IslandGame key={shared?.room?.id ?? "private"} sharedNavigation={sharedNavigation} shared={shared} />
  }</SharedIslandSession>;

function IslandGame({ sharedNavigation, shared }: { sharedNavigation: SharedIslandNavigation; shared?: SharedIslandConnection }) {
  const sharedRef = useRef(shared);
  sharedRef.current = shared;
  const [sharedLobbyOpen, setSharedLobbyOpen] = useState(false);
  const [sharedCrewOpen, setSharedCrewOpen] = useState(false);
  const [showPlayerMarkers, setShowPlayerMarkers] = useState(true);
  const sharedMode = Boolean(shared);
  const sharedNotice = shared?.notice;
  const sharedCanEdit = !shared || (shared.status === "live" && !shared.pending && shared.room?.role !== "visitor");
  const sharedCanManage = !shared || shared.room?.role === "owner";
  useStoreAccess();
  const [shop,setShop]=useState<string|null>(()=>new URLSearchParams(location.search).has("purchase")?"":null);
  const gate=(product:string|undefined)=>{if(islandProductAvailable(product))return true;setShop(product??"");return false;};
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<PixelWorldRenderer | null>(null);
  const graphicsPhaseRef = useRef<GraphicsRecoveryPhase | "ready">("starting");
  const graphicsCamera = useRef<GameState["cameraView"]>(undefined);

  const [initialIsland]=useState(() => shared?.snapshot ?
    { city: shared.snapshot.world, slot: null } : resumeAccessibleIsland(location.hash));
  const [gameState, setGameState] = useState<GameState>(() => shared ? initialIsland.city : unlockSky(initialIsland.city));
  const stateRef = useRef<GameState>(gameState);
  const sharedWorld = shared?.snapshot?.world;
  useEffect(() => {
    if (!sharedWorld) return;
    stateRef.current = sharedWorld;
    setGameState(sharedWorld);
  }, [sharedWorld]);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(() => initialIsland.slot);
  const activeSave = useRef<{ index: number; name: string } | null>(null);
  if (activeSlotIndex !== null && activeSave.current === null) {
    const slot = loadSaveSlots()[activeSlotIndex];
    if (slot) activeSave.current = { index: activeSlotIndex, name: slot.name };
  }
  const useNamedIsland = (index: number, name: string) => {
    activeSave.current = { index, name };
    setActiveSlotIndex(index);
  };
  const leaveNamedIsland = () => {
    activeSave.current = null;
    setActiveSlotIndex(null);
  };
  const [examplesOpen,setExamplesOpen] = useState(false);
  const [railSite,setRailSite] = useState<string>();
  const [saveError,setSaveError]=useState(false);
  const [slotError,setSlotError]=useState("");
  const [deviceNotice,setDeviceNotice]=useState(deviceIssue);
  useEffect(()=>onDeviceChange(()=>setDeviceNotice(deviceIssue())),[]);
  const onDeviceSave = useCallback((status: DeviceSaveStatus) => {
    setSaveError(status === "failed");
    if (status === "saved") scheduleAccountSync();
  }, []);
  const saveModeState = useCallback((state: GameState) => {
    if (sharedRef.current) return false;
    const ok = persistMode(state, onDeviceSave);
    if (!ok) setSaveError(true);
    return ok;
  }, [onDeviceSave]);
  const captureView = useCallback((state: GameState) => {
    const view = graphicsPhaseRef.current === "ready" ? rendererRef.current?.getCameraView() : undefined;
    if (view) state.cameraView = view;
  }, []);
  const simulationWorkerRef = useRef<SimulationWorkerClient | null>(null);
  const islandAfterEdits = useCallback(() => {
    if (simulationWorkerRef.current?.hasPendingEdits()) simulationWorkerRef.current.flush();
    return stateRef.current;
  }, []);
  const [islandAutosave] = useState(() => new IslandAutosave(() => {
    const state = stateRef.current;
    captureView(state);
    return { state, named: activeSave.current };
  }, (ok) => {
    setSaveError(!ok);
    if (ok) scheduleAccountSync();
  }));
  const saveActiveMode = useCallback((state: GameState) => {
    if (sharedRef.current) return false;
    if (state === stateRef.current) state = islandAfterEdits();
    islandAutosave.cancel();
    captureView(state);
    const named = activeSave.current;
    if (!named) return saveModeState(state);
    try {
      void persistNamedIsland(named.index, named.name, state).then(onDeviceSave);
      return true;
    } catch {
      setSaveError(true);
      return false;
    }
  }, [captureView, islandAfterEdits, islandAutosave, onDeviceSave, saveModeState]);

  useEffect(() => {
    const route = new URLSearchParams(location.hash.slice(1));
    if (sharedRef.current || !gameState.exampleWorldId && !route.has("world")) return;
    if (gameState.exampleWorldId && activeSlotIndex === null) route.set("world", gameState.exampleWorldId);
    else route.delete("world");
    if (gameState.exampleWorldId && activeSlotIndex === null && gameState.mode === "real") route.set("mode", "real");
    else route.delete("mode");
    route.delete("era"); // Era tour links apply once; subsequent saves own the choice.
    route.delete("view"); // A tour link sets the initial camera once. Refresh resumes the player's view.
    history.replaceState(null, "", "#" + route.toString());
  }, [gameState.exampleWorldId, gameState.mode, activeSlotIndex]);

  const [desktopControls, setDesktopControls] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedIdsRef = useRef<string[]>(selectedIds);
  selectedIdsRef.current = selectedIds;

  const [brush, setBrush] = useState<BuildBrush>({kind: "none", level: 1, variantMode: -1, rotation: 0});
  const brushRef = useRef<BuildBrush>(brush);
  brushRef.current = brush;

  const simSpeed=gameState.playSpeed??1;
  const simSpeedRef = useRef<number>(simSpeed);
  simSpeedRef.current = simSpeed;

  // One sheet at a time (plus the contextual inspector for a selection).
  const [sheet,setSheetState]=useState<NavSheet|null>(() => /(?:[?&])(?:game-operations|staff-invite)=/.test(location.search) ? "more" : null);
  const sheetRef=useRef<NavSheet|null>(null);sheetRef.current=sheet;
  const [inspectorHeight,setInspectorHeight]=useState<SheetHeight>("peek");
  const [cityTab,setCityTab]=useState<CityTab>("issues");
  const cityTabRef = useRef(cityTab);
  cityTabRef.current = cityTab;
  const [worksPage, setWorksPage] = useState<"tools" | "engineering" | "transit">("tools");
  const worksPageRef = useRef(worksPage);
  worksPageRef.current = worksPage;
  const [transitTab, setTransitTab] = useState<TransitTab>("lines");
  const [morePage,setMorePage]=useState<MorePage>(() => /(?:[?&])(?:game-operations|staff-invite)=/.test(location.search) ? "account" : null);
  const [previewEra, setPreviewEra] = useState<EraKey | null>(null);
  const [readyEra, setReadyEra] = useState<EraKey>("original");
  const [eraError, setEraError] = useState("");
  const storedEra = normalizeEra(gameState.appearanceEra);
  const savedEra=gameState.exampleWorldId || islandProductAvailable(productForEra(storedEra)) ? storedEra : "original";
  const isPreviewing = sheet === "more" && morePage === "settings";
  const requestedEra = isPreviewing ? previewEra ?? savedEra : savedEra;
  const eraReady = requestedEra === readyEra || isEraArtReady(requestedEra);
  const displayedEra = eraReady ? requestedEra
    : isPreviewing && !eraError ? readyEra
    : isEraArtReady(savedEra) ? savedEra : "original";
  useEffect(() => {
    if (!isPreviewing) setPreviewEra(null);
  }, [isPreviewing]);
  useEffect(() => {
    let current = true;
    setEraError("");
    void loadEraArt(requestedEra).then(() => {
      if (current) setReadyEra(requestedEra);
    }).catch(() => {
      if (current) setEraError("This artwork could not be opened. Reconnect and select the period again.");
    });
    return () => { current = false; };
  }, [requestedEra]);
  const displayedEraRef = useRef(displayedEra);
  displayedEraRef.current = displayedEra;
  const displayName = useCallback((id: string) => eraElementName(id, stateRef.current.showOriginalNames ? "original" : displayedEraRef.current), []);
  useEffect(() => { rendererRef.current?.setAppearanceEra(displayedEra); }, [displayedEra]);
  const [buildCat,setBuildCat]=useState<BuildCategory>("suggested");
  const [buildOpening, setBuildOpening] = useState(0);
  const [buildFix,setBuildFix]=useState<IssueFix>();
  const [uiToasts,setUiToasts]=useState<UiToast[]>([]);
  const [inspectorDetailOpen, setInspectorDetailOpen] = useState(false);
  const [deletedAnchor, setDeletedAnchor] = useState<{
    gx: number;
    gz: number;
    spanX: number;
    spanZ: number;
    baseY?: number;
    topY?: number;
    name: string;
    restoredId: string;
  } | null>(null);
  const deletedAnchorRef = useRef(deletedAnchor);
  deletedAnchorRef.current = deletedAnchor;
  const [quickBuild, setQuickBuild] = useState<{
    gx: number;
    gz: number;
    category: QuickBuildCategoryId | null;
    treeParentId: DecisionTreeParentId | null;
    treeSubId: string | null;
  } | null>(null);
  const quickBuildRef = useRef(quickBuild);
  quickBuildRef.current = quickBuild;
  const [quickBuildMode, setQuickBuildMode] = useState<QuickBuildMode>(() => loadQuickBuildMode());
  const quickBuildModeRef = useRef<QuickBuildMode>(quickBuildMode);
  quickBuildModeRef.current = quickBuildMode;
  const handleChangeQuickBuildMode = useCallback((mode: QuickBuildMode) => {
    setQuickBuildMode(mode);
    quickBuildModeRef.current = mode;
    saveQuickBuildMode(mode);
    setQuickBuild(null);
  }, []);
  const [quickMenuPrefs, setQuickMenuPrefs] = useState<QuickMenuPrefs>(() => loadQuickMenuPrefs());
  const quickMenuPrefsRef = useRef<QuickMenuPrefs>(quickMenuPrefs);
  quickMenuPrefsRef.current = quickMenuPrefs;
  const handleChangeQuickMenuPrefs = useCallback((next: QuickMenuPrefs) => {
    setQuickMenuPrefs(next);
    quickMenuPrefsRef.current = next;
    saveQuickMenuPrefs(next);
  }, []);
  const handleTrackQuickEditAction = useCallback((actionId: string) => {
    setQuickMenuPrefs((prev) => {
      const next = recordQuickEditClick(prev, actionId);
      quickMenuPrefsRef.current = next;
      saveQuickMenuPrefs(next);
      return next;
    });
  }, []);
  const [buildHabits, setBuildHabits] = useState<PlayerBuildHabits>(() => loadBuildHabits());
  const buildHabitsRef = useRef<PlayerBuildHabits>(buildHabits);
  buildHabitsRef.current = buildHabits;
  const [quickDrawerOpen, setQuickDrawerOpen] = useState(false);
  const quickDrawerOpenRef = useRef(false);
  quickDrawerOpenRef.current = quickDrawerOpen;
  const [quickDrawerHabits, setQuickDrawerHabits] = useState<QuickDrawerHabits>(() => loadQuickDrawerHabits());
  const quickDrawerHabitsRef = useRef<QuickDrawerHabits>(quickDrawerHabits);
  quickDrawerHabitsRef.current = quickDrawerHabits;
  const [quickDrawerPrefs, setQuickDrawerPrefs] = useState<QuickDrawerPrefs>(() => loadQuickDrawerPrefs());
  const quickDrawerPrefsRef = useRef<QuickDrawerPrefs>(quickDrawerPrefs);
  quickDrawerPrefsRef.current = quickDrawerPrefs;
  const handleChangeQuickDrawerPrefs = useCallback((next: QuickDrawerPrefs) => {
    setQuickDrawerPrefs(next);
    quickDrawerPrefsRef.current = next;
    saveQuickDrawerPrefs(next);
  }, []);
  const [focusQuickDrawerConfig, setFocusQuickDrawerConfig] = useState(0);
  const [focusQuickSculptConfig, setFocusQuickSculptConfig] = useState(0);
  const trackDrawerAction = useCallback((actionId: QuickDrawerActionId, weight = 1) => {
    setQuickDrawerHabits((prev) => {
      const next = recordQuickDrawerAction(prev, actionId, weight);
      quickDrawerHabitsRef.current = next;
      saveQuickDrawerHabits(next);
      return next;
    });
  }, []);
  const handleResetBuildHabits = useCallback(() => {
    const empty = createEmptyBuildHabits();
    setBuildHabits(empty);
    buildHabitsRef.current = empty;
    saveBuildHabits(empty);
    const emptyDrawer = createEmptyQuickDrawerHabits();
    setQuickDrawerHabits(emptyDrawer);
    quickDrawerHabitsRef.current = emptyDrawer;
    saveQuickDrawerHabits(emptyDrawer);
  }, []);
  const [selectionUndo, setSelectionUndo] = useState<{ targetId: string; steps: number } | null>(null);
  const [guideModal, setGuideModal] = useState<GuideModalState | null>(null);
  const [pixModal, setPixModal] = useState<{ open: boolean; tab: PixTab }>({ open: false, tab: "element" });
  const autoProfileRef = useRef<AutoCivProfile>(createAutoCivProfile());
  const [idlePaused, setIdlePaused] = useState(false);
  const [autoLastAction, setAutoLastAction] = useState("");
  const [followGrowth, setFollowGrowth] = useState(true);
  const [graphicsPhase, setGraphicsPhaseState] = useState<GraphicsRecoveryPhase | "ready">("starting");
  const [graphicsAttempt, setGraphicsAttempt] = useState<{ id: number; reduced: boolean } | null>({ id: 0, reduced: false });
  const [graphicsDetail, setGraphicsDetail] = useState<string>();
  const [graphicsReloading, setGraphicsReloading] = useState(false);
  const reloadInProgress = useRef(false);
  const setGraphicsPhase = useCallback((phase: GraphicsRecoveryPhase | "ready") => {
    graphicsPhaseRef.current = phase;
    setGraphicsPhaseState(phase);
  }, []);
  const reloadGraphics = async () => {
    if (reloadInProgress.current || sharedRef.current?.pending) return;
    reloadInProgress.current = true;
    setGraphicsReloading(true);
    try {
      if (!sharedRef.current) {
        if (!saveActiveMode(stateRef.current)) throw Error("Unable to save this island");
        await flushDevice();
      }
      window.location.reload();
    } catch {
      reloadInProgress.current = false;
      setGraphicsReloading(false);
      setGraphicsDetail("Your island is still open. Free some device storage and try reloading again.");
    }
  };
  const followGrowthRef = useRef(true);
  followGrowthRef.current = followGrowth;
  const showAutoAction = useCallback((outcome: AutoStepOutcome) => {
    setAutoLastAction(outcome.summary);
    if (outcome.focusGrid && followGrowthRef.current && stateRef.current.mode === "idle" && !sheetRef.current) {
      rendererRef.current?.watchConstruction(...outcome.focusGrid);
    }
  }, []);
  const [managerDecision, setManagerDecision] = useState<ManagerDecision | null>(null);
  const managerDecisionRef = useRef<ManagerDecision | null>(null);
  managerDecisionRef.current = managerDecision;
  const idlePausedRef = useRef(false);
  idlePausedRef.current = idlePaused;

  useEffect(() => {
    hydrateCustomElements();
  }, []);

  const [tutorialState, setTutorialState] = useState<{ mode: GameMode; stepIndex: number; completed: boolean } | null>(null);
  const tutorialStateRef = useRef(tutorialState);
  tutorialStateRef.current = tutorialState;
  const tutorialTimerRef = useRef<number | null>(null);
  const [placeStats,setPlaceStats]=useState<{defId:string;count:number;spent:number}>();
  const [hintsLeft,setHintsLeft]=useState(()=>{try{return Number(readPlayerItem("pixel_civ_place_hints")??3);}catch{return 3;}});

  const [followedService, setFollowedService] = useState<string>();
  const [returnLine,setReturnLine]=useState<string>();
  const [dispatchTarget,setDispatchTarget]=useState<string>();
  const [ferryDraft,setFerryDraft]=useState<FerryDraft>();
  const [pickLanding,setPickLanding]=useState<"departure"|"stop">();
  const ferryPickRef=useRef({draft:ferryDraft,role:pickLanding});
  ferryPickRef.current={draft:ferryDraft,role:pickLanding};
  const targetRef=useRef<string|undefined>(undefined);targetRef.current=dispatchTarget;
  const [inspectPoint,setInspectPoint]=useState<GridPoint>();
  const [aqueductReviewError, setAqueductReviewError] = useState<string>();
  const [pendingWorks,setPendingWorks]=useState<{tool:InfrastructureTool;points:GridPoint[];captured?:{state:GameState;plan:WorksPreview}}|null>(null);
  const pendingWorksRef = useRef<{tool:InfrastructureTool;points:GridPoint[]}|null>(null);
  pendingWorksRef.current = pendingWorks;
  const [worksTool,setWorksTool]=useState<InfrastructureTool|null>(null);
  const worksToolRef=useRef<InfrastructureTool|null>(null);
  worksToolRef.current=worksTool;
  // Live sculpting: one shared brush, a working copy of the city while a stroke is in progress.
  const [sculptBrush,setSculptBrush]=useState<BrushSettings>(()=>loadBrush(k=>{try{return localStorage.getItem(k);}catch{return null;}}));
  useEffect(()=>{try{localStorage.setItem(BRUSH_KEY,JSON.stringify(sculptBrush));}catch{/* private mode */}},[sculptBrush]);
  const [sculptKind,setSculptKind]=useState<LandKind>("raise");
  const [sculptDrag,setSculptDrag]=useState<{cost:number}|null>(null);
  const [sculptNotice,setSculptNotice]=useState<{text:string;bad?:boolean}|undefined>();
  const liveSculpt = useRef<SculptSession | null>(null);
  const localSculptSamples = useRef<{ start: SculptReplay["start"]; dabs: SculptReplay["dabs"][number][] } | null>(null);
  const liveOutdoors = useRef<OutdoorStroke|null>(null);
  const [outdoorPlant,setOutdoorPlant] = useState("trees");
  const liveRoomStroke = useRef<{ revision: number; tool: InfrastructureTool; dabs: SharedSculptDab[] } | null>(null);
  const sculptCostShown=useRef(0);
  const sculptHandlers=useRef<{start:(vx:number,vz:number)=>boolean;dab:(path:{vx:number;vz:number}[],dt:number)=>void;end:(cancelled:boolean)=>void;aqueduct:(gx:number,gz:number)=>boolean}|null>(null);
  type AqueductSelection = GridPoint & { scope: AqueductScope; view: AqueductView };
  const [aqueductSelection, setAqueductSelection] = useState<AqueductSelection | null>(null);
  const aqueductSelectionKey = aqueductSelection ? `${aqueductSelection.gx},${aqueductSelection.gz}` : undefined;
  const aqueductDeck = aqueductSelectionKey ? gameState.infrastructure?.conduits[aqueductSelectionKey]?.height : undefined;
  const [aqueductActionReview, setAqueductActionReview] = useState<{ selection: AqueductSelection } & (
    { kind: "extend" } | { kind: "remove"; fingerprint: string; tiles: number }
  )>();
  const [aqueductPicker, setAqueductPicker] = useState<({context: "placed"; point: GridPoint; expected: string} |
    {context: "draft"; end: "start" | "finish"}) & {
      role: AqueductConnectionRole; setting: AqueductConnectionSetting; changed?: boolean; error?: string;
    }>();
  const aqueductPickRef = useRef<(gx: number, gz: number, facility?: string) => void>(null);
  const openSculptRef=useRef<()=>void>(()=>{});
  const [pendingNetworkStroke, setPendingNetworkStroke] = useState<PendingNetworkStroke | null>(null);
  const pendingNetworkStrokeRef = useRef<PendingNetworkStroke | null>(null);
  pendingNetworkStrokeRef.current = pendingNetworkStroke;
  const [bulkSelectMode, setBulkSelectMode] = useState(false);
  const bulkSelectModeRef = useRef(false);
  bulkSelectModeRef.current = bulkSelectMode;
  const [bulkFilter, setBulkFilter] = useState<BulkSelectFilter>("all");
  const [bulkAqueductKeys, setBulkAqueductKeys] = useState<string[]>([]);
  const stopBulkSelect = useCallback(() => {
    setBulkSelectMode(false);
    setBulkAqueductKeys([]);
  }, []);
  const [hasSnapshot,setHasSnapshot]=useState(()=>{try{return !!readPlayerItem("pixel_civ_lab_snapshot");}catch{return false;}});
  const [cameraMode, setCameraMode] = useState<CameraMode>("pan");
  const [autoSpin, setAutoSpin] = useState(false);
  const restoreIslandView = useCallback((state: GameState, view = state.cameraView) => {
    setUiToasts([]);
    const world = rendererRef.current;
    if (!world) return;
    world.cancelSculptGesture();
    const restored = world.restoreCameraView(view);
    if (!restored) {
      const example = EXAMPLE_WORLDS.find(w => w.id === state.exampleWorldId);
      const point = example && (example.viewpoints[state.exampleViewpoint ?? -1] ?? example.camera);
      if (point) world.focusGrid(point.gx, point.gz, point.zoom);
    }
    setCameraMode(restored && view ? view.mode : "pan");
    setAutoSpin(restored && view?.autoSpin === true);
  }, []);

  const [viewEnvTab, setViewEnvTab] = useState<ViewEnvTab>("weather");
  const [activeHeatmap, setActiveHeatmap] = useState<HeatmapKind>("none");
  const [attackSeverity, setAttackSeverity] = useState<number>(2);
  const [cursorBehavior, setCursorBehavior] = useState<CursorBehavior>("auto");
  const cursorBehaviorRef = useRef<CursorBehavior>(cursorBehavior);
  cursorBehaviorRef.current = cursorBehavior;
  const [selectionFilter, setSelectionFilter] = useState<SelectionFilter>("all");

  const [savesModalOpen, setSavesModalOpen] = useState(false);
  const [linkedWorlds, setLinkedWorlds] = useState<TransferWorld[]>([]);
  useEffect(() => {
    const transfer = new URLSearchParams(location.hash.slice(1)).get("transfer");
    if (!transfer) return;
    setSavesModalOpen(true);
    const controller = new AbortController();
    void readLinkedWorld(transfer, controller.signal).then(worlds => {
      if (!controller.signal.aborted) setLinkedWorlds(worlds);
    }, error => {
      if (!controller.signal.aborted) setSlotError(error instanceof Error ? error.message : "The private world could not be opened.");
    });
    return () => controller.abort();
  }, []);
  const [saveSlots, setSaveSlots] = useState<(CivilizationSaveSlot | null)[]>(() => loadSaveSlots());
  useEffect(() => onDeviceChange(() => setSaveSlots(loadSaveSlots())), []);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{gx: number; gz: number; valid: boolean; reason?: string} | null>(null);

  /** Toasts made by the interface (failures / alerts). */
  const toastTimers=useRef(new Map<string,number>());
  const showToast=useCallback((t:UiToast,ms=4500)=>{
    setUiToasts(list=>[t,...list.filter(x=>x.id!==t.id && !(t.action && x.action))].slice(0,3));
    const timers=toastTimers.current;
    window.clearTimeout(timers.get(t.id));
    timers.set(t.id,window.setTimeout(()=>{setUiToasts(list=>list.filter(x=>x.id!==t.id));timers.delete(t.id);},ms));
  },[]);
  useEffect(() => {
    if (sharedNotice) showToast({ id: "shared-update", title: sharedNotice });
  }, [sharedNotice, showToast]);
  const undoRef=useRef<()=>void>(()=>{});
  const demolishRef=useRef<(ids:string[])=>void>(()=>{});
  const ringObserverRef = useRef<((pos: SelectionRingProjection | null) => void) | null>(null);
  const subscribeRingProjection = useCallback((cb: (pos: SelectionRingProjection | null) => void) => {
    ringObserverRef.current = cb;
    rendererRef.current?.setSelectionRingObserver(cb);
    return () => {
      if (ringObserverRef.current === cb) ringObserverRef.current = null;
      rendererRef.current?.setSelectionRingObserver(null);
    };
  }, []);

  const clearTutorialTimer = useCallback(() => {
    if (tutorialTimerRef.current !== null) {
      window.clearTimeout(tutorialTimerRef.current);
      tutorialTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTutorialTimer(), [clearTutorialTimer]);

  const stopTutorial = useCallback((showCompleteToast = false, completedMode?: GameMode) => {
    const cur = tutorialStateRef.current;
    if (cur) saveTutorialProgress({ mode: cur.mode, stepIndex: cur.stepIndex, status: showCompleteToast ? "done" : "paused" });
    clearTutorialTimer();
    setTutorialState(null);
    if (showCompleteToast && completedMode) {
      showToast({
        id: "tutorial-done",
        title: `${MODE_TUTORIAL_LABELS[completedMode]} tutorial complete`,
        subtitle: "All menus are unlocked. Replay it anytime from More → Tutorial.",
        tone: "gold",
      });
    }
  }, [clearTutorialTimer, showToast]);

  /** Leave the tutorial without losing your place: every menu unlocks, More → Tutorial resumes. */
  const pauseTutorial = useCallback(() => {
    const cur = tutorialStateRef.current;
    if (cur) saveTutorialProgress({ mode: cur.mode, stepIndex: cur.stepIndex, status: "paused" });
    clearTutorialTimer();
    setTutorialState(null);
    showToast({ id: "tutorial-paused", title: "Tutorial paused", subtitle: "All menus are unlocked. Resume anytime from More → Tutorial.", tone: "normal" });
  }, [clearTutorialTimer, showToast]);

  const advanceTutorial = useCallback(() => {
    clearTutorialTimer();
    setTutorialState((cur) => {
      if (!cur) return null;
      const steps = TUTORIAL_FLOWS[cur.mode];
      if (cur.stepIndex + 1 >= steps.length) {
        const finishedMode = cur.mode;
        saveTutorialProgress({ mode: finishedMode, stepIndex: steps.length - 1, status: "done" });
        window.setTimeout(() => {
          showToast({
            id: "tutorial-done",
            title: `${MODE_TUTORIAL_LABELS[finishedMode]} tutorial complete`,
            subtitle: "All menus are unlocked. Replay it anytime from More → Tutorial.",
            tone: "gold",
          });
        }, 0);
        return null;
      }
      return { mode: cur.mode, stepIndex: cur.stepIndex + 1, completed: false };
    });
  }, [clearTutorialTimer, showToast]);

  const notifyTutorial = useCallback((event: TutorialEventKind) => {
    const cur = tutorialStateRef.current;
    if (!cur || cur.completed) return;
    const steps = TUTORIAL_FLOWS[cur.mode];
    const step = steps[cur.stepIndex];
    if (!step || !step.completeOn.includes(event)) return;
    setTutorialState({ ...cur, completed: true });
    clearTutorialTimer();
    tutorialTimerRef.current = window.setTimeout(() => {
      tutorialTimerRef.current = null;
      setTutorialState((latest) => {
        if (!latest || latest.mode !== cur.mode || latest.stepIndex !== cur.stepIndex) return latest;
        if (latest.stepIndex + 1 >= steps.length) {
          saveTutorialProgress({ mode: latest.mode, stepIndex: latest.stepIndex, status: "done" });
          showToast({
            id: "tutorial-done",
            title: `${MODE_TUTORIAL_LABELS[latest.mode]} tutorial complete`,
            subtitle: "All menus are unlocked. Replay it anytime from More → Tutorial.",
            tone: "gold",
          });
          return null;
        }
        return { mode: latest.mode, stepIndex: latest.stepIndex + 1, completed: false };
      });
    }, 900);
  }, [clearTutorialTimer, showToast]);

  /** Open a home (or close it if it is already open). Every sheet replaces whatever was open. */
  const openSheet=useCallback((id:NavSheet|null,toggle=false,preserveSelection=false)=>{
    setPendingWorks(null);
    setAqueductReviewError(undefined);
    setAqueductPicker(undefined);
    setAqueductActionReview(undefined);
    setWorksTool(null);
    setAqueductSelection(null);
    setDispatchTarget(undefined);
    setPendingNetworkStroke(null);
    stopBulkSelect();
    setQuickBuild(null);
    setQuickDrawerOpen(false);
    setBrush(idleBrush);
    setDeletedAnchor(null);
    setInspectorDetailOpen(false);
    setSelectionUndo(null);
    const current = sheetRef.current;
    const next = toggle && current === id ? null : id;
    if (next && !preserveSelection) setSelectedIds([]);
    setSheetState(next);
    if (next === "works") setWorksPage("tools");
    if (next !== "more" || current !== "more") setMorePage(null);
    if (next === "build") {
      setBuildOpening(opening => opening + 1);
      notifyTutorial("open_build");
    }
    else if (next === "city") notifyTutorial("open_city");
    else if (next === "more") notifyTutorial("open_more");
    else if (next === "sculpt") notifyTutorial("open_sculpt");
  },[notifyTutorial, stopBulkSelect]);
  const openWorks = useCallback((preserveSelection = false) => {
    openSheet("works", false, preserveSelection);
    setWorksPage("engineering");
  }, [openSheet]);
  const closeWorksPage = () => {
    setWorksTool(null);
    setWorksPage("tools");
  };
  const openSettings=useCallback(()=>{openSheet("more");setMorePage("settings");},[openSheet]);
  const selectCityTab = useCallback((tab: CityTab) => {
    setCityTab(tab);
    if (tab === "layers") notifyTutorial("open_layers");
  }, [notifyTutorial]);
  const openCity = useCallback((tab: CityTab) => {
    openSheet("city");
    selectCityTab(tab);
  }, [openSheet, selectCityTab]);
  const openTransit = useCallback((tab: TransitTab = "lines") => {
    openSheet("works", false, true);
    setWorksPage("transit");
    setTransitTab(tab);
    notifyTutorial("open_transit");
  }, [openSheet, notifyTutorial]);
  const toggleCityHome = useCallback(() => {
    const tutorial = tutorialStateRef.current;
    const step = tutorial && TUTORIAL_FLOWS[tutorial.mode][tutorial.stepIndex];
    const events = step?.completeOn;
    if (events?.includes("open_city") && cityTabRef.current === "layers") {
      openCity("issues");
    } else if (sheetRef.current !== "city" && (events?.includes("open_layers") || events?.includes("pick_layer"))) {
      openCity("layers");
    } else {
      openSheet("city", true);
    }
  }, [openCity, openSheet]);
  const openFix=useCallback((fix:IssueFix)=>{setBuildFix(fix);openSheet("build");},[openSheet]);
  const showLayer = useCallback((layer: HeatmapKind) => {
    setActiveHeatmap(layer);
    openCity("layers");
  }, [openCity]);
  const openMore=useCallback((page:MorePage)=>{openSheet("more");setMorePage(page);},[openSheet]);

  useEffect(() => {
    const receive = () => {
      const player = currentPlayer();
      if (!player || sharedRef.current) return;
      const state = stateRef.current;
      const named = activeSave.current;
      const key = named ? slotKey(named.index) : islandSaveKey(state);
      const gift = islandGiftFor(player.id, key, giftIslandId(state));
      if (!gift) return;
      const next = { ...state };
      const amount = creditIslandGift(next, player.id, key, gift);
      if (!amount) return;
      stateRef.current = next;
      setGameState(next);
      saveActiveMode(next);
      showToast({ id: "island-gift", title: "Island gift received", subtitle: "$" + amount.toLocaleString() + " added to your treasury." });
    };
    receive();
    return watchSync(receive);
  }, [activeSlotIndex, gameState.mode, gameState.exampleWorldId, gameState.islandId, saveActiveMode, showToast]);

  const navigation=useRef({sheet,morePage,pendingWorks,pendingNetworkStroke,bulkSelectMode,dispatchTarget,worksTool,inspectorDetailOpen,quickBuild,quickDrawerOpen,aqueductSelection});
  navigation.current={sheet,morePage,pendingWorks,pendingNetworkStroke,bulkSelectMode,dispatchTarget,worksTool,inspectorDetailOpen,quickBuild,quickDrawerOpen,aqueductSelection};

  const submitShared = useCallback((command: SharedCommand, base?: number): boolean => {
    const connection = sharedRef.current;
    if (!connection) return false;
    if (connection.room?.role === "visitor") {
      showToast({ id: "shared-edit", title: "Visiting island", subtitle: "Visitors can explore and inspect. The owner can grant Builder access." });
    } else if (!connection.edit(command, base)) {
      showToast({ id: "shared-edit", title: connection.status === "live" ? "Saving the previous edit" : "Waiting for the shared island", tone: "alert" });
    }
    return true;
  }, [showToast]);

  const armAqueduct = useCallback((tool = worksToolFor("aqueduct")) => {
    const room = sharedRef.current;
    if (stateRef.current.gameOver || (room && (room.status !== "live" || room.pending || room.room?.role === "visitor"))) return;
    const stage = toolStageAccess(stateRef.current, tool);
    if (stage) {
      showToast({ id: "aqueduct-locked", title: "Aqueduct locked", subtitle: `Unlocks at Stage ${stage}.`, tone: "alert" });
      return;
    }
    openSheet(null);
    setSelectedIds([]);
    setWorksTool(tool);
  }, [openSheet, showToast]);

  const publishEdit = useCallback((next: GameState) => {
    stateRef.current = next;
    rendererRef.current?.syncState(next, selectedIdsRef.current);
    setGameState(next);
    islandAutosave.queue(true);
  }, [islandAutosave]);

  const commitPlayerCommand = useCallback((command: IslandPlayerCommand,
    completed: (result: IslandPlayerCommandResult | undefined) => void) => {
    if (sharedRef.current) return;
    if (simulationWorkerRef.current?.enqueueEdit(command, completed)) return;
    const { state, result } = runSimulationEdit(stateRef.current, command);
    if (result.ok) publishEdit(state);
    completed(result);
  }, [publishEdit]);

  const commitState = useCallback((mutator: (draft: GameState) => void, undoLabel?: string, buildingLabel?: string) => {
    if (sharedRef.current) {
      showToast({ id: "shared-edit", title: "This action is unavailable in Shared Islands" });
      return;
    }
    const { state: next } = editIsland(stateRef.current, mutator, {
      journal: (before, after) => {
        if (undoLabel) rememberIslandEdit(before, after, undoLabel);
        if (buildingLabel) {
          rememberBuildingEdit(before, after, buildingLabel);
          rememberCityEdit(before, after, buildingLabel);
        }
      },
    });
    publishEdit(next);
  }, [publishEdit, showToast]);

  const dismissToast=useCallback((id:string)=>{
    setUiToasts(list=>list.some(t=>t.id===id)?list.filter(t=>t.id!==id):list);
    if (!sharedRef.current && stateRef.current.toasts.some(t=>t.id===id)) {
      commitState(draft=>{draft.toasts=draft.toasts.filter(t=>t.id!==id);});
    }
  },[commitState]);

  const setSimSpeed = (v: number) => {
    if (!submitShared({ kind: "speed", value: v })) commitState(d => { d.playSpeed = v; simSpeedRef.current = v; }, "Change simulation speed");
  };

  const commitBuildingEdit = useCallback((label:string, mutate:(draft:GameState)=>void) => {
    commitState(mutate, undefined, label);
  },[commitState]);

  const handleUndo = (scope?: IslandUndoScope) => {
    if (submitShared({ kind: "undo", scope })) return;
    setUiToasts(list => list.filter(toast => !toast.action));
    commitPlayerCommand({ kind: "undo", scope, label: "Undo edit" }, result => {
      if (!result) return;
      const toastId = scope === "aqueduct" ? "aqueduct-undo" : "undo";
      if (result.ok) {
        const state = stateRef.current, lookup = islandSpatialLookup(state);
        simSpeedRef.current = state.playSpeed ?? 1;
        setSelectionUndo(null);
        setDeletedAnchor(null);
        setSelectedIds(ids => ids.filter(id => lookup.byId(id)));
        setAqueductSelection(current => current && state.infrastructure?.conduits[current.gx + "," + current.gz] ? current : null);
        showToast({ id: toastId, title: "Edit undone", subtitle: result.editLabel });
      } else showToast({ id: toastId, title: "Nothing to undo", subtitle: result.reason ?? "", tone: "alert" });
    });
  };

  const recordPlacementHabit = useCallback((def: CivElementDef, gx: number, gz: number) => {
    const ctx = analyzeTileContext(stateRef.current, gx, gz);
    setBuildHabits((prev) => {
      const next = recordBuildHabit(prev, def, ctx.contextTag);
      buildHabitsRef.current = next;
      saveBuildHabits(next);
      return next;
    });
  }, []);

  const selectAfterPlacement = useCallback((id: string) => {
    const select = quickMenuPrefsRef.current.openQuickEditAfterPlace;
    setInspectorDetailOpen(false);
    setDeletedAnchor(null);
    setSelectedIds(select ? [id] : []);
    setSelectionUndo(select ? { targetId: id, steps: 1 } : null);
  }, []);

  const buildNetworkStroke = useCallback((def: CivElementDef, points: GridPoint[], settings: Pick<BuildBrush, "level" | "rotation" | "faceManually">,
    variant: number | undefined,
    complete: (placed: NonNullable<IslandPlayerCommandResult["placements"]>, cost: number) => void,
    review?: PendingNetworkStroke, onSharedSave?: () => void) => {
    const { level, rotation, faceManually } = settings;
    const cur = stateRef.current;
    const connection = sharedRef.current;
    if (connection) {
      const plan = planNetworkStroke(cur, def.id, points, level, rotation, faceManually, {
        maxSpend: review?.plan.cost,
        elementLimit: MAX_SHARED_ELEMENTS,
        occupancy: islandSpatialLookup(cur).occupancy(),
      });
      if (!plan.valid) return false;
      const command: SharedCommand = { kind: "place", defId: def.id, ...packNetworkStroke(points), level, rotation,
        faceManually, variant, maxSpend: plan.cost };
      if (onSharedSave && connection.room?.role !== "visitor") {
        if (!connection.edit(command, connection.snapshot?.revision, error => {
          if (!error) onSharedSave();
        })) showToast({ id: "shared-edit", title: "Waiting for the shared island", tone: "alert" });
      } else submitShared(command, connection.snapshot?.revision);
      return true;
    }

    commitPlayerCommand({
      kind: "network", id: makeElementId(), defId: def.id, points, level, rotation, faceManually, variant,
      maxSpend: review?.plan.cost,
      label: points.length === 1 ? "Place " + displayName(def.id) : "Build " + displayName(def.id) + " route",
      displayEra: cur.showOriginalNames ? "original" : displayedEraRef.current,
    }, result => {
      if (!result?.ok || !result.placements?.length) return;
      recordPlacementHabit(def, result.placements[0].gx, result.placements[0].gz);
      for (const event of placementEvents(def)) notifyTutorial(event);
      complete(result.placements, result.cost ?? 0);
    });
    return false;
  }, [commitPlayerCommand, displayName, notifyTutorial, recordPlacementHabit, showToast, submitShared]);

  const trackNetworkPlacement = useCallback((defId: string, count: number, spent: number) => {
    if (!count) return;
    setPlaceStats(prev => prev?.defId === defId
      ? { defId, count: prev.count + count, spent: prev.spent + spent }
      : { defId, count, spent });
  }, []);

  const regradeRoad = (id: string, scope: "segment" | "connected" = "connected") => {
    const plan = planRoadRegrade(stateRef.current, id, scope);
    if (!plan.valid) {
      const canRegradeTile = scope === "connected" && plan.reason?.includes("network this large");
      showToast({ id: "road-regrade", title: "Can't regrade this route", subtitle: plan.reason, tone: "alert",
        action: canRegradeTile ? { label: "Regrade tile", run: () => regradeRoad(id, "segment") } : undefined });
      return;
    }
    if (submitShared({ kind: "regrade-road", id, scope, expected: plan.expected })) return;
    commitBuildingEdit("Regrade road route", draft => {
      const result = applyRoadRegrade(draft, id, scope, plan.expected);
      if (!result.valid) return;
      recomputeConnectivityAndMetrics(draft);
      showToast({ id: "road-regrade", title: "Road route regraded", subtitle: `${result.roads.length} road tiles` });
    });
  };

  // Place tile callback from 3D canvas
  const handleTilePlace = useCallback(
    (gx: number, gz: number) => {
      const curBrush = brushRef.current;
      if (curBrush.kind !== "place" || !curBrush.defId) return;
      const brushDef = ELEMENT_BY_ID[curBrush.defId];
      if (!brushDef) return;
      if (brushDef.id === "aqueduct") {
        armAqueduct();
        return;
      }

      const cur = stateRef.current;
      if (cur.gameOver) return;

      if (linearBuild(brushDef)) {
        const variant = cur.mode === "god" && curBrush.variantMode >= 0 ? curBrush.variantMode : undefined;
        buildNetworkStroke(brushDef, [{ gx, gz }], curBrush, variant, (placed, cost) => {
          trackNetworkPlacement(brushDef.id, placed.length, cost);
          if (cursorBehaviorRef.current === "select") {
            setBrush(current => current === curBrush ? idleBrush(current) : current);
            selectAfterPlacement(placed[0].id);
          }
        });
        return;
      }

      const variant = cur.mode === "god" && curBrush.variantMode >= 0 ? curBrush.variantMode : undefined;
      if (sharedRef.current) {
        const plan = planConstruction(cur, brushDef, gx, gz, curBrush.level, curBrush.rotation, curBrush.faceManually,
          undefined, islandSpatialLookup(cur).occupancy());
        if (!plan.valid) {
          showPlacementIssue(plan.reason, plan.cost, plan.def.name);
          return;
        }
        submitShared({ kind: "place", defId: brushDef.id, points: [{ gx, gz }], rotation: curBrush.rotation,
          faceManually: curBrush.faceManually, level: plan.level, variant: variant ?? randomVariant(plan.def.id) });
        return;
      }
      commitPlayerCommand({ kind: "place", id: makeElementId(), defId: brushDef.id, gx, gz, variant,
        level: curBrush.level, rotation: curBrush.rotation, faceManually: curBrush.faceManually,
        label: "Place " + displayName(brushDef.id), displayEra: cur.showOriginalNames ? "original" : displayedEraRef.current,
      }, result => {
        if (!result) return;
        const placed = result.placements?.[0];
        if (!result.ok || !placed) {
          showPlacementIssue(result.reason, result.cost, displayName(brushDef.id));
          return;
        }
        const def = ELEMENT_BY_ID[placed.defId];
        const charged = result.cost ?? 0;
        recordPlacementHabit(def, gx, gz);
        setPlaceStats(prev => prev?.defId === brushDef.id
          ? { defId: brushDef.id, count: prev.count + 1, spent: prev.spent + charged }
          : { defId: brushDef.id, count: 1, spent: charged });
        for (const ev of placementEvents(def)) notifyTutorial(ev);
        const behavior = cursorBehaviorRef.current;
        if (behavior === "select" || (behavior === "auto" && !def.isNetwork)) {
          setBrush(current => current === curBrush ? idleBrush(current) : current);
          selectAfterPlacement(placed.id);
        }
      });
      function showPlacementIssue(reason: string | undefined, cost: number | undefined, name: string) {
        if (cost && stateRef.current.money < cost) {
          showToast({ id: "funds", title: "Not enough money", subtitle: "Need $" + cost.toLocaleString() + " to build " + name + ".", tone: "alert" });
        } else if (reason) {
          showToast({ id: "placement-blocked", title: "Can't build here", subtitle: reason, tone: "alert" });
        }
      }
    },
    [armAqueduct, buildNetworkStroke, commitPlayerCommand, displayName, showToast, notifyTutorial, recordPlacementHabit, selectAfterPlacement, submitShared, trackNetworkPlacement],
  );

  // Move commit callback
  const handleTileMoveCommit = useCallback(
    (elementId: string, gx: number, gz: number) => {
      const cur = stateRef.current;
      const lookup = islandSpatialLookup(cur);
      const el = lookup.byId(elementId);
      if (!el) return;
      if (sharedRef.current) {
        if (planRelocation(cur, el, gx, gz, lookup).valid && submitShared({ kind: "move", id: elementId, gx, gz })) setBrush(idleBrush);
        return;
      }
      const movingBrush = brushRef.current;
      commitPlayerCommand({ kind: "move", id: elementId, gx, gz, label: "Move " + ELEMENT_BY_ID[el.defId].name }, result => {
        if (!result?.ok) return;
        setSelectionUndo(prev => ({ targetId: elementId, steps: (prev?.targetId === elementId ? prev.steps : 0) + 1 }));
        setBrush(current => current === movingBrush ? idleBrush(current) : current);
      });
    },
    [commitPlayerCommand, submitShared],
  );

  // Tapping an element shows the floating radial quick-menu around it and closes any screen-covering sheet.
  const handleSelectElement = useCallback((elementId: string | null) => {
    const prevId = selectedIdsRef.current[0];
    setDeletedAnchor(null);
    setInspectorDetailOpen(false);
    setAqueductSelection(null);
    stopBulkSelect();
    setQuickBuild(null);
    setQuickDrawerOpen(false);
    if (!elementId || elementId !== prevId) {
      setSelectionUndo(null);
    }
    const city = stateRef.current;
    const site = elementId ? city.elements.find(el => el.id === elementId) : undefined;
    const status = site ? maintenanceStatus(city, site) : "none";
    if (!sharedRef.current && site && status !== "none" && status !== "healthy") {
      commitState(draft => { maintainElement(draft, site.id); }, "Maintain building");
      showToast({id:"maintenance",title:"Maintained " + (displayName(site.defId)),subtitle:"Full service restored for free."});
    }
    setSelectedIds(elementId ? [elementId] : []);
    if (elementId) notifyTutorial("select_element");
    const open = sheetRef.current;
    if (elementId && open) setSheetState(null);
  }, [commitState, notifyTutorial, showToast, stopBulkSelect]);

  // A map tap dismisses an open panel before it can trigger a world action.
  const dismissMapPanel = useCallback(() => {
    const ui = navigation.current;
    if (ui.sheet) {
      setSelectedIds([]);
      openSheet(null);
      return true;
    }
    if (ui.inspectorDetailOpen) {
      setInspectorDetailOpen(false);
      setSelectedIds([]);
      setSelectionUndo(null);
      return true;
    }
    return false;
  }, [openSheet]);

  // Tapping an empty tile dismisses any open sheet/selection/ring first, or opens the Quick-Build Spiral Menu.
  const handleEmptyTileTap = useCallback((gx: number, gz: number) => {
    if (sharedRef.current) {
      setInspectPoint({ gx, gz });
      sharedRef.current.broadcastPoint({ gx, gz });
    }
    const hadSheet = sheetRef.current !== null;
    const hadSelection = selectedIdsRef.current.length > 0 || navigation.current.aqueductSelection !== null;
    const hadDeleted = deletedAnchorRef.current !== null;
    const hadQuickBuild = quickBuildRef.current !== null;
    const hadQuickDrawer = quickDrawerOpenRef.current;

    if (hadSheet || hadSelection || hadDeleted || hadQuickBuild || hadQuickDrawer) {
      setSheetState(null);
      setSelectedIds([]);
      setAqueductSelection(null);
      setDeletedAnchor(null);
      setInspectorDetailOpen(false);
      setSelectionUndo(null);
      setQuickBuild(null);
      setQuickDrawerOpen(false);
      return;
    }

    const cur = stateRef.current;
    if (cur.gameOver || cur.mode === "idle" || cur.mode === "manager") return;
    if (quickBuildModeRef.current === "sculpt") {
      setQuickBuild({ gx, gz, category: null, treeParentId: null, treeSubId: null });
      return;
    }
    if (quickBuildModeRef.current === "tree") {
      setQuickBuild({ gx, gz, category: null, treeParentId: null, treeSubId: null });
      return;
    }
    if (quickBuildModeRef.current === "instant") {
      const instant = recommendInstantQuickElements(
        cur,
        gx,
        gz,
        buildHabitsRef.current,
        6,
        quickMenuPrefsRef.current.smartFocus,
      );
      if (instant.length > 0) {
        setQuickBuild({ gx, gz, category: null, treeParentId: null, treeSubId: null });
      }
      return;
    }
    const cats = recommendQuickCategories(
      cur,
      gx,
      gz,
      buildHabitsRef.current,
      6,
      quickMenuPrefsRef.current.smartFocus,
    );
    if (cats.length > 0) {
      setQuickBuild({ gx, gz, category: null, treeParentId: null, treeSubId: null });
    }
  }, []);

  // Placing an element directly from the Quick-Build Spiral Menu (Adaptive or Decision Tree),
  // then immediately opening the standard element-editing SelectionRing around the placed element.
  const handleQuickBuildPlace = useCallback(
    (defId: string) => {
      const qb = quickBuildRef.current;
      if (!qb) return;
      if (defId === "aqueduct") {
        armAqueduct();
        return;
      }
      const brushDef = ELEMENT_BY_ID[defId];
      if (!brushDef) return;
      const cur = stateRef.current;
      if (cur.gameOver) return;

      const { gx, gz } = qb;
      if (linearBuild(brushDef)) {
        buildNetworkStroke(brushDef, [{ gx, gz }], { level: 1, rotation: 0, faceManually: false }, undefined, placed => {
          setQuickBuild(null);
          selectAfterPlacement(placed[0].id);
        });
        return;
      }
      if (sharedRef.current) {
        const plan = planConstruction(cur, brushDef, gx, gz, 1, 0, false, undefined, islandSpatialLookup(cur).occupancy());
        if (!plan.valid) {
          showQuickBuildIssue(plan.reason, plan.cost);
          return;
        }
        submitShared({ kind: "place", defId, points: [{ gx, gz }], rotation: plan.rotation, level: plan.level, variant: randomVariant(plan.def.id) });
        return;
      }
      commitPlayerCommand({ kind: "place", label: "Place " + brushDef.name, id: makeElementId(), defId, gx, gz, level: 1, rotation: 0 }, result => {
        if (!result) return;
        const placed = result.placements?.[0];
        if (!result.ok || !placed) {
          showQuickBuildIssue(result.reason, result.cost);
          return;
        }
        const def = ELEMENT_BY_ID[placed.defId];
        recordPlacementHabit(def, gx, gz);
        for (const ev of placementEvents(def)) notifyTutorial(ev);
        setQuickBuild(null);
        selectAfterPlacement(placed.id);
      });
      function showQuickBuildIssue(reason: string | undefined, cost: number | undefined) {
        if (cost && stateRef.current.money < cost) {
          showToast({ id: "funds", title: "Not enough money", subtitle: "Need $" + cost.toLocaleString() + " to build " + displayName(brushDef.id) + ".", tone: "alert" });
        } else {
          showToast({ id: "qb-blocked", title: "Can't build here", subtitle: reason || brushDef.name + " doesn't fit on this tile.", tone: "alert" });
        }
      }
    },
    [armAqueduct, buildNetworkStroke, commitPlayerCommand, displayName, notifyTutorial, recordPlacementHabit, selectAfterPlacement, showToast, submitShared],
  );

  // A network drag is reviewed and placed as one edit.
  const handlePendingNetworkStroke = useCallback((stroke: PendingNetworkStroke) => {
    setDeletedAnchor(null);
    setSelectionUndo(null);
    setSelectedIds([]);
    setQuickBuild(null);
    setPendingNetworkStroke(stroke);
  }, []);

  const handleCancelPendingStroke = useCallback(() => {
    setPendingNetworkStroke(null);
    if (pendingWorksRef.current?.tool.kind === "bridge") {
      setPendingWorks(null);
    }
  }, []);

  const handleConfirmNetworkStroke = useCallback(() => {
    const stroke = pendingNetworkStrokeRef.current;
    if (!stroke || sharedRef.current?.pending) return;
    const def = ELEMENT_BY_ID[stroke.defId];
    if (!def || !linearBuild(def) || stateRef.current.gameOver) {
      setPendingNetworkStroke(null);
      return;
    }
    const brush = brushRef.current;
    const variant = stateRef.current.mode === "god" && brush.variantMode >= 0 ? brush.variantMode : undefined;
    const shared = buildNetworkStroke(def, stroke.points, brush, variant, (placed, cost) => {
      trackNetworkPlacement(def.id, placed.length, cost);
      if (cursorBehaviorRef.current === "select") setBrush(current => current === brush ? idleBrush(current) : current);
    }, stroke, () => {
      if (pendingNetworkStrokeRef.current !== stroke) return;
      setPendingNetworkStroke(null);
      if (cursorBehaviorRef.current === "select") setBrush(idleBrush);
    });
    if (!shared) setPendingNetworkStroke(null);
  }, [buildNetworkStroke, trackNetworkPlacement]);
  const confirmNetworkStrokeRef = useRef(handleConfirmNetworkStroke);
  confirmNetworkStrokeRef.current = handleConfirmNetworkStroke;

  const handleBulkSelectElements = useCallback((ids: string[], mode: "add" | "toggle") => {
    setDeletedAnchor(null);
    setInspectorDetailOpen(false);
    setSelectionUndo(null);
    setQuickBuild(null);
    if (mode === "toggle") {
      const target = ids[0];
      if (!target) return;
      setSelectedIds((prev) => (prev.includes(target) ? prev.filter((id) => id !== target) : [...prev, target]));
      return;
    }
    if (ids.length === 0) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.add(id);
      return Array.from(next);
    });
  }, []);

  const handleBulkSelectAqueducts = useCallback((keys: string[], mode: "add" | "toggle") => {
    if (selectedIdsRef.current.length) return;
    setBulkAqueductKeys(previous => {
      const selected = new Set(previous);
      for (const key of keys) {
        if (mode === "toggle" && selected.has(key)) selected.delete(key);
        else selected.add(key);
      }
      return [...selected];
    });
  }, []);

  const handleSelectConnectedRoads = useCallback(() => {
    const cur = stateRef.current;
    const currentSet = new Set(selectedIdsRef.current);
    const seeds = cur.elements.filter((el) => {
      if (!currentSet.has(el.id)) return false;
      const def = ELEMENT_BY_ID[el.defId];
      return Boolean(def?.isRoadNetwork || def?.isRailNetwork);
    });
    if (seeds.length === 0) return;
    const matchRail = seeds.every((el) => ELEMENT_BY_ID[el.defId]?.isRailNetwork);
    const tileToId = new Map<string, string>();
    const elById = new Map<string, PlacedElement>();
    for (const el of cur.elements) {
      const def = ELEMENT_BY_ID[el.defId];
      const matches = matchRail ? Boolean(def?.isRailNetwork) : Boolean(def?.isRoadNetwork);
      if (!matches) continue;
      elById.set(el.id, el);
      for (let x = el.gx; x < el.gx + el.spanX; x++) {
        for (let z = el.gz; z < el.gz + el.spanZ; z++) {
          tileToId.set(`${x},${z}`, el.id);
        }
      }
    }
    const visited = new Set<string>(seeds.map((s) => s.id));
    const queue = [...seeds];
    const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (queue.length > 0) {
      const el = queue.shift()!;
      for (let x = el.gx; x < el.gx + el.spanX; x++) {
        for (let z = el.gz; z < el.gz + el.spanZ; z++) {
          for (const [dx, dz] of dirs) {
            const nid = tileToId.get(`${x + dx},${z + dz}`);
            if (nid && !visited.has(nid)) {
              visited.add(nid);
              const neighbor = elById.get(nid);
              if (neighbor) queue.push(neighbor);
            }
          }
        }
      }
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of visited) next.add(id);
      return Array.from(next);
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!graphicsAttempt || !canvas) return;

    let world: PixelWorldRenderer | undefined;
    let active = true;
    let retired = false;
    let waitingForWebGL = false;
    let timer: number | undefined;
    let remaining = 0;
    let armedAt = 0;
    let onDeadline: (() => void) | undefined;

    // A hidden mobile tab may have no animation frames. Count only time it can actually draw.
    const pauseDeadline = () => {
      if (timer === undefined) return;
      window.clearTimeout(timer);
      timer = undefined;
      remaining -= performance.now() - armedAt;
    };
    const clearDeadline = () => {
      pauseDeadline();
      onDeadline = undefined;
    };
    const updateDeadline = () => {
      if (document.hidden) { pauseDeadline(); return; }
      if (!onDeadline || timer !== undefined) return;
      armedAt = performance.now();
      timer = window.setTimeout(() => {
        timer = undefined;
        const callback = onDeadline;
        onDeadline = undefined;
        callback?.();
      }, Math.max(0, remaining));
    };
    const startDeadline = (duration: number, expire: () => void) => {
      clearDeadline();
      remaining = duration;
      onDeadline = expire;
      updateDeadline();
    };
    const rememberView = () => {
      if (graphicsPhaseRef.current !== "ready") return;
      const view = world?.getCameraView();
      if (view) {
        graphicsCamera.current = view;
        if (!sharedRef.current) stateRef.current.cameraView = view;
      }
    };
    const onGraphicsFailure = (error?: unknown) => {
      if (!active || retired) return;
      retired = true;
      clearDeadline();
      rememberView();
      console.warn("Island 3D graphics failed", { attempt: graphicsAttempt.id, reduced: graphicsAttempt.reduced, error });
      if (!graphicsAttempt.reduced) {
        setGraphicsPhase("recovering");
        setGraphicsDetail("Restarting the 3D renderer with lighter graphics.");
        setGraphicsAttempt({ id: graphicsAttempt.id + 1, reduced: true });
      } else {
        setGraphicsPhase("failed");
        setGraphicsDetail("Reload the game to try starting 3D again.");
        setGraphicsAttempt(null);
      }
    };
    const onGraphicsContextLost = (statusMessage?: string) => {
      if (!active || retired || waitingForWebGL) return;
      waitingForWebGL = true;
      rememberView();
      console.warn("Island WebGL context lost", {
        width: canvas.width, height: canvas.height, sites: stateRef.current.elements.length,
        status: statusMessage?.slice(0, 160),
      });
      setGraphicsDetail("Reconnecting to the graphics device.");
      setGraphicsPhase("recovering");
      startDeadline(6_000, () => onGraphicsFailure("WebGL context did not restore in the foreground"));
    };
    document.addEventListener("visibilitychange", updateDeadline);
    startDeadline(20_000, () => onGraphicsFailure("3D did not produce a first frame in the foreground"));
    try {
      world = new PixelWorldRenderer(canvas, stateRef.current, {
        onGraphicsFailure,
        onGraphicsContextLost,
        onFirstFrame: () => {
          if (!active || retired) return;
          waitingForWebGL = false;
          clearDeadline();
          setGraphicsPhase("ready");
          setGraphicsDetail(undefined);
        },
        onTilePlace: handleTilePlace,
        onPendingNetworkStroke: handlePendingNetworkStroke,
        onCancelPendingStroke: handleCancelPendingStroke,
        networkElementLimit: () => sharedRef.current?.room ? MAX_SHARED_ELEMENTS : undefined,
        onBulkSelectElements: handleBulkSelectElements,
        onBulkSelectAqueducts: handleBulkSelectAqueducts,
        onTileMoveCommit: handleTileMoveCommit,
        onGroupMoveTarget: (gx, gz) => setBrush(current => current.movingGroupIds ? { ...current, groupDestination: [gx, gz] } : current),
        onMapTap: dismissMapPanel,
        onSelectElement: handleSelectElement,
        onEmptyTileTap: handleEmptyTileTap,
        onFollowChange: setFollowedService,
        onSelectService:id=>{setReturnLine(id);openTransit();setSelectedIds([]);setDeletedAnchor(null);setSelectionUndo(null);setQuickBuild(null);},
        onHoverInfo: info => {
          setHoverInfo(info);
          if (info) sharedRef.current?.broadcastPoint({ gx: info.gx, gz: info.gz });
        },
        onInspectTile: (gx,gz)=>{
          setInspectPoint({gx,gz});
          const {draft,role}=ferryPickRef.current;
          if(draft&&role){
            const harbor=stateRef.current.elements.find(e=>passengerPorts.has(e.defId)&&gx>=e.gx&&gx<e.gx+e.spanX&&gz>=e.gz&&gz<e.gz+e.spanZ);
            if(!harbor){
              showToast({id:"pick-ferry",title:"Tap a passenger landing"});
              return true;
            }
            setFerryDraft(role==="departure"?{...draft,depot:harbor.id,stops:draft.stops.filter(id=>id!==harbor.id)}:
              harbor.id===draft.depot?draft:{...draft,stops:[...new Set([...draft.stops,harbor.id])]});
            setPickLanding(undefined);
            rendererRef.current?.setHighlightTiles([]);
            openTransit("harbor");
            return true;
          }
          const target=targetRef.current;
          if (target) {
            if (!submitShared({ kind: "vessel", id: target, action: "sail", destination: [gx, gz] })) commitState(s => dispatchVessel(s, target, "sail", [gx, gz]), "Dispatch vessel");
            setDispatchTarget(undefined);
            openTransit("harbor");
            return true;
          }
        },
        onInfrastructureStroke: (tool,points,preview,plannedState)=>{
          setAqueductReviewError(undefined);
          setPendingWorks({tool:{...tool},points:points.map(point=>({...point})),
            captured: preview && plannedState && tool.kind==="aqueduct" ? {state:plannedState,plan:preview} : undefined});
        },
        onSculptStart: (vx,vz)=>sculptHandlers.current?.start(vx,vz) ?? false,
        onSculptDab: (path,dt)=>sculptHandlers.current?.dab(path,dt),
        onSculptEnd: (cancelled)=>sculptHandlers.current?.end(cancelled),
        onSelectAqueduct: (gx,gz)=>sculptHandlers.current?.aqueduct(gx,gz) ?? false,
        isPickingAqueductConnection: () => Boolean(aqueductPickRef.current),
        onPickAqueductConnection: (gx,gz,facility) => aqueductPickRef.current?.(gx,gz,facility),
      }, graphicsAttempt.reduced);
      rendererRef.current = world;
      world.setAppearanceEra(displayedEraRef.current);
      if (ringObserverRef.current) world.setSelectionRingObserver(ringObserverRef.current);
      restoreIslandView(stateRef.current, graphicsCamera.current ?? stateRef.current.cameraView);
      (window as unknown as { __pixelWorld?: PixelWorldRenderer }).__pixelWorld = world;
    } catch (error) {
      onGraphicsFailure(error);
    }

    return () => {
      active = false;
      clearDeadline();
      document.removeEventListener("visibilitychange", updateDeadline);
      if (rendererRef.current === world) rendererRef.current = null;
      const debug = window as unknown as { __pixelWorld?: PixelWorldRenderer };
      if (debug.__pixelWorld === world) delete debug.__pixelWorld;
      world?.dispose();
    };
  }, [
    graphicsAttempt,
    setGraphicsPhase,
    handleTilePlace,
    dismissMapPanel,
    handlePendingNetworkStroke,
    handleCancelPendingStroke,
    handleBulkSelectElements,
    handleBulkSelectAqueducts,
    handleTileMoveCommit,
    handleSelectElement,
    handleEmptyTileTap,
    commitState,
    submitShared,
    restoreIslandView,
    openTransit,
  ]);

  useEffect(() => {rendererRef.current?.syncState(stateRef.current, selectedIdsRef.current);}, [graphicsAttempt, gameState]);
  useEffect(() => {rendererRef.current?.setSelection(selectedIds);}, [graphicsAttempt, selectedIds]);
  useEffect(() => {rendererRef.current?.setQuickBuildTile(quickBuild ? { gx: quickBuild.gx, gz: quickBuild.gz } : null);}, [graphicsAttempt, quickBuild]);
  useEffect(() => {rendererRef.current?.setPendingNetworkStroke(pendingNetworkStroke);}, [graphicsAttempt, pendingNetworkStroke]);
  useEffect(() => {
    const bridgePending = Boolean(pendingWorks && pendingWorks.tool.kind === "bridge" && pendingWorks.points.length >= 2);
    rendererRef.current?.setHasPendingBridgeConfirm(bridgePending, bridgePending ? pendingWorks : null);
  }, [graphicsAttempt, pendingWorks]);
  useEffect(() => {rendererRef.current?.setBulkSelect(bulkSelectMode && !brush.movingGroupIds, bulkFilter);}, [graphicsAttempt, bulkSelectMode, bulkFilter, brush.movingGroupIds]);
  useEffect(() => {
    if (pendingNetworkStroke && pendingNetworkStroke.points.length >= 2) {
      rendererRef.current?.setNetworkStrokeRingTarget(pendingNetworkStroke);
      return;
    }
    if (pendingWorks && pendingWorks.tool.kind === "bridge" && pendingWorks.points.length >= 2) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const p of pendingWorks.points) {
        if (p.gx < minX) minX = p.gx;
        if (p.gx > maxX) maxX = p.gx;
        if (p.gz < minZ) minZ = p.gz;
        if (p.gz > maxZ) maxZ = p.gz;
      }
      rendererRef.current?.setCustomRingTarget({
        gx: minX,
        gz: minZ,
        spanX: Math.max(1, maxX - minX + 1),
        spanZ: Math.max(1, maxZ - minZ + 1),
        topY: 2.2,
      });
      return;
    }
    if (quickBuild) {
      rendererRef.current?.setCustomRingTarget({
        gx: quickBuild.gx,
        gz: quickBuild.gz,
        spanX: 1,
        spanZ: 1,
        topY: 1.1,
      });
      return;
    }
    if (aqueductSelection && aqueductDeck !== undefined) {
      rendererRef.current?.setCustomRingTarget({
        gx: aqueductSelection.gx, gz: aqueductSelection.gz, spanX: 1, spanZ: 1,
        baseY: aqueductDeck, topY: 1.2,
      });
      return;
    }
    rendererRef.current?.setCustomRingTarget(
      deletedAnchor
        ? {
            gx: deletedAnchor.gx,
            gz: deletedAnchor.gz,
            spanX: deletedAnchor.spanX,
            spanZ: deletedAnchor.spanZ,
            baseY: deletedAnchor.baseY,
            topY: deletedAnchor.topY,
          }
        : null,
    );
  }, [graphicsAttempt, pendingNetworkStroke, pendingWorks, quickBuild, deletedAnchor, aqueductSelection, aqueductDeck]);
  useEffect(()=>{rendererRef.current?.setInfrastructureTool(worksTool);},[graphicsAttempt, worksTool]);
  useEffect(() => {rendererRef.current?.setBrush(brush);}, [graphicsAttempt, brush]);
  useEffect(() => {rendererRef.current?.setHeatmap(activeHeatmap);}, [graphicsAttempt, activeHeatmap]);
  useEffect(() => {rendererRef.current?.setAutoSpin(autoSpin);}, [graphicsAttempt, autoSpin]);
  useEffect(() => {rendererRef.current?.setSelectionFilter(selectionFilter);}, [graphicsAttempt, selectionFilter]);
  // A new brush starts a new running placement total; the first few brushes show a how-to hint.
  useEffect(() => {
    if (brush.kind !== "place") return;
    setPlaceStats(prev => prev?.defId === brush.defId ? prev : undefined);
    return () => setHintsLeft(h => {const n = Math.max(0, h - 1); try {writePlayerItem("pixel_civ_place_hints", String(n));} catch {/* private mode */} return n;});
  }, [brush.kind, brush.defId]);

  // Simulation loop (250ms tick, pauses active Survival timers when tab is hidden)
  useEffect(() => {
    if (sharedRef.current) return;
    let lastMs = performance.now(), lastSave=lastMs;
    let elapsedDebt = 0;
    let timerIsland = stateRef.current;
    const publishSimulation = (next: GameState, changed: boolean) => {
      if (sharedRef.current) return;
      stateRef.current = next;
      // Render receives animation snapshots even between the HUD's published updates.
      rendererRef.current?.syncState(next, selectedIdsRef.current);
      if (changed || next.mode === "survival" || next.activeAttack !== null || next.crimeIncidents.length > 0 ||
          next.elements.some(e => e.animProgress > 0)) {
        startTransition(() => setGameState(next));
        const now = performance.now();
        if (now - lastSave >= 5000) {
          islandAutosave.queue();
          lastSave = now;
        }
      }
    };
    const runLocalSimulation = (steps: SimulationStep[]) => {
      let changed = false;
      const { state } = editIsland(stateRef.current, draft => {
        for (const step of steps) changed = stepSimulation(draft, step.elapsed, step.visible) || changed;
      });
      publishSimulation(state, changed);
    };
    const simulation = new SimulationWorkerClient(() => stateRef.current, publishSimulation, runLocalSimulation, {
      publishEdit,
    });
    simulationWorkerRef.current = simulation;
    const flush = (event?: Event) => {
      const saved = saveActiveMode(stateRef.current);
      if (!saved && event?.cancelable) event.preventDefault();
      return saved;
    };
    const closeSave = () => { if (flush()) void autosync(); };
    const visibility = () => {
      lastMs = performance.now();
      if (document.hidden) closeSave();
    };
    window.addEventListener("pagehide",closeSave);
    window.addEventListener("pixel-save-before-switch",flush);
    document.addEventListener("visibilitychange",visibility);
    const timer = window.setInterval(() => {
      const now = performance.now();
      const current = stateRef.current;
      if (timerIsland.islandId !== current.islandId || timerIsland.mode !== current.mode ||
          timerIsland.exampleWorldId !== current.exampleWorldId) {
        elapsedDebt = 0;
        lastMs = now;
      }
      timerIsland = current;
      const rawDt = (now - lastMs) / 1000;
      lastMs = now;

      const spd = simSpeedRef.current;
      if (sharedRef.current || spd <= 0 || document.hidden || graphicsPhaseRef.current !== "ready" ||
        (stateRef.current.mode === "idle" && idlePausedRef.current)) return;
      elapsedDebt += rawDt * spd;
      const elapsed = Math.min(elapsedDebt, spd);
      elapsedDebt -= elapsed;
      if (!simulation.advance(elapsed)) runLocalSimulation([{ elapsed, visible: true }]);
    }, 250);

    return () => {
      if (simulationWorkerRef.current === simulation) simulationWorkerRef.current = null;
      simulation.dispose();
      islandAutosave.dispose();
      window.clearInterval(timer);
      window.removeEventListener("pagehide", closeSave);
      window.removeEventListener("pixel-save-before-switch", flush);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [islandAutosave, publishEdit, saveActiveMode]);

  // Construction advances on active play time and shares the selected simulation speed.
  useEffect(() => {
    if (gameState.mode !== "idle" && gameState.mode !== "manager") return;
    let lastPlay = stateRef.current.activePlaySec;
    let nextProjectAt = lastPlay + 1.5;
    const interval = window.setInterval(() => {
      const current = stateRef.current;
      const mode = current.mode;
      if (current.activePlaySec < lastPlay) nextProjectAt = current.activePlaySec + 1.5;
      lastPlay = current.activePlaySec;
      if (document.hidden || graphicsPhaseRef.current !== "ready" || simSpeedRef.current <= 0 || current.gameOver ||
        (mode !== "idle" && mode !== "manager") ||
        (mode === "idle" && idlePausedRef.current) || managerDecisionRef.current) return;
      if (current.activePlaySec < nextProjectAt) return;
      nextProjectAt = current.activePlaySec + 1.5;

      const turn = (current.autoCiv?.turn ?? 0) + 1;
      if (mode === "manager" && turn % 3 === 0) {
        const decision = generateManagerDecision(current, autoProfileRef.current, turn);
        managerDecisionRef.current = decision;
        setManagerDecision(decision);
        return;
      }

      let outcome: AutoStepOutcome | undefined;
      commitState((draft) => {
        outcome = runAutoCivStep(draft, autoProfileRef.current, turn);
      });
      if (outcome) showAutoAction(outcome);
    }, 250);
    return () => window.clearInterval(interval);
  }, [gameState.mode, commitState, showAutoAction]);

  const rotateSelected=useCallback((id:string)=>{
    if (submitShared({ kind: "rotate", id })) return;
    commitBuildingEdit("Rotate building",(draft) => {
      const el = draft.elements.find((item) => item.id === id);
      if (!el) return;
      delete el.awaitingStreet;
      const nextRot = (el.rotation + 1) % 4;
      if (el.spanX !== el.spanZ && nextRot % 2 !== el.rotation % 2) {
        const def = ELEMENT_BY_ID[el.defId];
        if (def && checkPlacementValid(draft, def, el.gx, el.gz, el.spanZ, el.spanX, new Set([el.id])).valid) {
          const tmp = el.spanX;
          el.spanX = el.spanZ;
          el.spanZ = tmp;
          el.rotation = nextRot;
        } else {
          el.rotation = (el.rotation + 2) % 4;
        }
      } else {
        el.rotation = nextRot;
      }
      recomputeConnectivityAndMetrics(draft);
    });
    setSelectionUndo(prev => ({ targetId: id, steps: (prev?.targetId === id ? prev.steps : 0) + 1 }));
  },[commitBuildingEdit, submitShared]);

  // Keyboard: B/L/C/T/M homes, R rotate, Del demolish immediately, Ctrl+Z undo, Esc steps back one level.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if(graphicsPhaseRef.current !== "ready" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      const target=e.target instanceof HTMLElement ? e.target : undefined;
      const typing=!!target?.closest('input,textarea,select,[contenteditable="true"]');
      if((e.ctrlKey||e.metaKey) && e.code==="KeyZ" && !typing){e.preventDefault();undoRef.current();return;}
      if(e.ctrlKey || e.metaKey || e.altKey) return;
      if(e.key==="Enter" && !typing) {
        if (pendingNetworkStrokeRef.current) {
          e.preventDefault();
          confirmNetworkStrokeRef.current();
          return;
        }
        if (pendingWorksRef.current?.tool.kind === "bridge") {
          const edit = pendingWorksRef.current;
          const preview = planInfrastructureStroke(stateRef.current, edit.tool, edit.points);
          if (preview.valid) {
            e.preventDefault();
            if (submitShared({ kind: "works", tool: edit.tool, points: edit.points })) {
              setPendingWorks(null);
              return;
            }
            commitBuildingEdit("Build bridge", (st) => {
              const p = applyInfrastructureStroke(st, edit.tool, edit.points);
              if (!p.valid) pushToast(st, "alert", "Public works", p.reason);
              recomputeConnectivityAndMetrics(st);
            });
            setPendingWorks(null);
            return;
          }
        }
      }
      if(e.key==="Escape") {
        const ui=navigation.current;
        if(aqueductPickRef.current) {setAqueductPicker(undefined);return;}
        if(ferryPickRef.current.role) {setPickLanding(undefined);setSheetState("works");return;}
        if(ui.quickDrawerOpen) {setQuickDrawerOpen(false);return;}
        if(ui.quickBuild) {
          if (ui.quickBuild.treeSubId) setQuickBuild({ ...ui.quickBuild, treeSubId: null });
          else if (ui.quickBuild.treeParentId) setQuickBuild({ ...ui.quickBuild, treeParentId: null, treeSubId: null });
          else if (ui.quickBuild.category) setQuickBuild({ ...ui.quickBuild, category: null });
          else setQuickBuild(null);
          return;
        }
        if(ui.pendingNetworkStroke) {setPendingNetworkStroke(null);return;}
        if(ui.pendingWorks || ui.dispatchTarget) {
          if (ui.pendingWorks?.tool.kind==="aqueduct" && sharedRef.current?.pending) return;
          if (ui.pendingWorks?.tool.kind==="aqueduct") setWorksTool(current => current?.kind === "aqueduct"
            ? {...current, aqueductIntake: undefined, aqueductDischarge: undefined} : current);
          setPendingWorks(null);setDispatchTarget(undefined);return;
        }
        if(brushRef.current.movingGroupIds){setBrush(idleBrush);return;}
        if(ui.bulkSelectMode) {stopBulkSelect();setSelectedIds([]);return;}
        if(ui.worksTool){setWorksTool(null);return;}
        if(brushRef.current.kind!=="none"){setBrush(idleBrush);return;}
        if(ui.sheet==="more"&&ui.morePage){e.preventDefault();setMorePage(null);return;}
        if(ui.sheet) {
          setSheetState(null);
          document.querySelector<HTMLButtonElement>('[data-panel-toggle="'+ui.sheet+'"]')?.focus({preventScroll:true});
          return;
        }
        if(ui.inspectorDetailOpen){setInspectorDetailOpen(false);return;}
        if(ui.aqueductSelection && ui.aqueductSelection.view !== "quick") {
          setAqueductSelection({...ui.aqueductSelection, view: "quick"});
          return;
        }
        rendererRef.current?.followService();
        setAqueductSelection(null);
        setSelectedIds([]);
        setDeletedAnchor(null);
        setSelectionUndo(null);
      } else if(typing) return;
      else if(e.repeat && ["KeyB","KeyL","KeyC","KeyS","KeyT","KeyM","KeyH","KeyK","KeyV","KeyR"].includes(e.code)) return;
      else if (e.code === "KeyB") openSheet("build", true);
      else if (e.code === "KeyK") {
        const mode = stateRef.current.mode;
        if (mode !== "idle" && mode !== "manager" && sharedRef.current?.room?.role !== "visitor") openSheet("works", true);
      } else if (e.code === "KeyL" || e.code === "KeyH") {
        if (sheetRef.current === "city" && cityTabRef.current === "layers") openSheet(null);
        else openCity("layers");
      } else if (e.code === "KeyC") toggleCityHome();
      else if (e.code === "KeyS") openSculptRef.current();
      else if (e.code === "KeyM") openSheet("more", true);
      else if (e.code === "KeyT") {
        if (sheetRef.current === "works" && worksPageRef.current === "transit") openSheet(null);
        else openTransit();
      } else if (e.code==="KeyV") {
        openSheet("more");setMorePage("view");
      } else if (e.key === "=" || e.key === "+") {
        rendererRef.current?.zoomBy(0.8);
      } else if (e.key === "-" || e.key === "_") {
        rendererRef.current?.zoomBy(1.24);
      } else if (e.code === "KeyR") {
        if (brushRef.current.kind === "place" && !pendingNetworkStrokeRef.current) {
          setBrush((b) => ({ ...b, rotation: (b.rotation + 1) % 4, faceManually:true }));
        } else if (selectedIdsRef.current.length === 1) {
          rotateSelected(selectedIdsRef.current[0]);
        }
      } else if ((e.key === "Delete" || e.key === "Backspace") && !brushRef.current.movingGroupIds && selectedIdsRef.current.length > 0) {
        demolishRef.current([...selectedIdsRef.current]);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openSheet, openCity, openTransit, toggleCityHome, rotateSelected, commitBuildingEdit, submitShared]);

  const resetTools=()=>{setFollowedService(undefined);setDispatchTarget(undefined);setPendingWorks(null);setAqueductSelection(null);setAqueductPicker(undefined);setAqueductActionReview(undefined);setPendingNetworkStroke(null);stopBulkSelect();setQuickBuild(null);setQuickDrawerOpen(false);setWorksTool(null);setSheetState(null);setMorePage(null);setInspectorDetailOpen(false);setDeletedAnchor(null);setSelectionUndo(null);rendererRef.current?.followService();};

  // UI Handlers
  const handleSwitchMode = (mode: GameMode) => {
    if (sharedRef.current) return false;
    if (!gate(productForMode(mode))) return false;
    resetTools();
    if(!saveActiveMode(stateRef.current))return false;
    const loaded = unlockSky(loadModeState(mode));
    if (!saveModeState(loaded)) return false;
    restoreIslandView(loaded);
    stateRef.current = loaded;
    setGameState(loaded);
    setSelectedIds([]);
    leaveNamedIsland();
    setBrush({kind: "none", level: 1, variantMode: -1, rotation: 0});
    autoProfileRef.current = createAutoCivProfile();
    setManagerDecision(null);
    setAutoLastAction("");
    setIdlePaused(false);
    return true;
  };

  const handleStartTutorial = (mode: GameMode, stepIndex = 0) => {
    if (sharedRef.current) return;
    clearTutorialTimer();
    if (stateRef.current.mode !== mode) {
      if (!handleSwitchMode(mode)) return;
    } else {
      resetTools();
      setSelectedIds([]);
      setBrush(idleBrush);
    }
    setSheetState(null);
    setActiveHeatmap("none");
    const steps = TUTORIAL_FLOWS[mode];
    const at = Math.max(0, Math.min(steps.length - 1, stepIndex));
    setTutorialState({ mode, stepIndex: at, completed: false });
    saveTutorialProgress({ mode, stepIndex: at, status: "active" });
  };

  /** Pick up where the player left off, or start fresh after finishing. */
  const handleResumeTutorial = () => {
    const mode = stateRef.current.mode;
    const p = loadTutorialProgress();
    handleStartTutorial(mode, p && p.mode === mode && p.status !== "done" ? p.stepIndex : 0);
  };

  // Keep the saved step in sync while a tutorial runs.
  useEffect(() => {
    if (tutorialState) saveTutorialProgress({ mode: tutorialState.mode, stepIndex: tutorialState.stepIndex, status: "active" });
  }, [tutorialState?.mode, tutorialState?.stepIndex]);

  // New players start in the tutorial by default; returning players resume an unfinished one.
  useEffect(() => {
    const cur = stateRef.current;
    if (sharedRef.current || cur.exampleWorldId || new URLSearchParams(location.search).has("notutorial")) return;
    const p = loadTutorialProgress();
    if (!shouldAutoStartTutorial(p, cur.elements.length, cur.mode)) return;
    const mode = p?.mode && p.mode === cur.mode ? p.mode : cur.mode;
    const at = p && p.mode === mode ? p.stepIndex : 0;
    setTutorialState({ mode, stepIndex: Math.min(at, TUTORIAL_FLOWS[mode].length - 1), completed: false });
  }, []);

  const handleSelectBrushDef = (defId: string | null) => {
    setWorksTool(null);
    setPendingNetworkStroke(null);
    stopBulkSelect();
    setQuickBuild(null);
    if (!defId) {setBrush(idleBrush);return;}
    if (!sharedCanEdit) return;
    if (defId === "aqueduct") {
      armAqueduct();
      return;
    }
    setSelectedIds([]);
    setDeletedAnchor(null);
    setInspectorDetailOpen(false);
    setSelectionUndo(null);
    setSheetState(null);
    setBrush((b) => ({
      ...b,
      kind: "place",
      defId,
      faceManually:false,
      level: stateRef.current.mode === "god" ? Math.min(b.level, getMaxElementLevel(defId)) : 1,
      movingElementId: undefined,
    }));
  };

  const handleChangeCursorBehavior = (mode: CursorBehavior) => {
    setCursorBehavior(mode);
    if (mode === "select") setBrush(idleBrush);
  };

  const handleUpgradeSelected = (id: string) => {
    if (submitShared({ kind: "upgrade", id })) return;
    commitPlayerCommand({ kind: "upgrade", id, label: "Upgrade building" }, result => {
      if (!result) return;
      const noticeId = "upgrade-" + id;
      if (!result.ok && result.reason) showToast({ id: noticeId, title: "Upgrade blocked", subtitle: result.reason, tone: "alert" });
      if (result.ok) {
        dismissToast(noticeId);
        setSelectionUndo(prev => ({ targetId: id, steps: (prev?.targetId === id ? prev.steps : 0) + 1 }));
      }
    });
  };

  const handleUpgradeGroup = () => {
    if (selectedIds.length && submitShared({ kind: "group-upgrade", ids: selectedIds })) return;
    commitPlayerCommand({ kind: "group-upgrade", ids: selectedIds, label: "Bulk upgrade" }, result => {
      if (!result) return;
      const skipped = result.skipped ?? [];
      const skippedCount = skipped.reduce((sum, [, count]) => sum + count, 0);
      const detail = [
        result.cost ? "$" + result.cost.toLocaleString() + " spent" : "",
        skippedCount ? skippedCount + " skipped. " + skipped[0][0] : "",
      ].filter(Boolean).join(" · ");
      showToast({
        id: "bulk-upgrade",
        title: result.count ? "Upgraded " + result.count + (result.count === 1 ? " site" : " sites") : "No selected sites could upgrade",
        subtitle: detail,
        tone: result.ok ? undefined : "alert",
      });
    });
  };

  const handleRestyleGroup = (choice: StyleChoice) => {
    if (selectedIds.length && submitShared({ kind: "style", ids: selectedIds, choice })) return;
    commitPlayerCommand({ kind: "restyle", ids: selectedIds, choice, label: "Bulk restyle" }, result => {
      if (result && !result.ok) showToast({ id: "bulk-style", title: "Already that style", subtitle: "Nothing in the selection changed." });
    });
  };
  /** Add every item of the kinds already selected (all houses, all cottages…), honouring the filter. */
  const handleSelectSameKind = () => {
    const cur = stateRef.current;
    const picked = new Set(selectedIds);
    const kinds = new Set(cur.elements.filter((e) => picked.has(e.id)).map((e) => e.defId));
    const next = cur.elements.filter((e) => kinds.has(e.defId)).map((e) => e.id);
    setSelectedIds(next);
    if (next.length > picked.size) showToast({ id: "bulk-same", title: "Selected " + next.length + " items", subtitle: "Every " + [...kinds].map((k) => ELEMENT_BY_ID[k]?.name ?? k).slice(0, 3).join(", ") + " on the island." });
  };
  const startGroupMove = () => {
    const ids = new Set(selectedIds);
    for (const el of stateRef.current.elements) {
      if (!ids.has(el.id)) continue;
      const reason = groupMoveRestriction(stateRef.current, el);
      if (reason) {
        showToast({id: "bulk-move", title: "Selection cannot move", subtitle: reason, tone: "alert"});
        return;
      }
    }
    setBrush(brush => ({ ...idleBrush(brush), kind: "move", movingGroupIds: [...selectedIds] }));
  };

  const confirmGroupMove = () => {
    const { movingGroupIds, groupDestination } = brushRef.current;
    if (!movingGroupIds || !groupDestination) return;
    const [gx, gz] = groupDestination;
    if (sharedRef.current) {
      const cur = stateRef.current;
      const plan = planGroupRelocation(cur, movingGroupIds, gx, gz, islandSpatialLookup(cur));
      if (!plan.valid) {
        showToast({ id: "bulk-move", title: "Move blocked", subtitle: plan.reason, tone: "alert" });
      } else if (submitShared({ kind: "group-move", ids: [...movingGroupIds], gx, gz })) setBrush(idleBrush);
      return;
    }
    commitPlayerCommand({ kind: "group-move", ids: movingGroupIds, gx, gz, label: "Bulk move" }, result => {
      if (result?.ok) {
        setBrush(idleBrush);
        showToast({ id: "bulk-move", title: "Moved " + result.count + (result.count === 1 ? " item" : " items") });
      } else if (result) showToast({ id: "bulk-move", title: "Move blocked", subtitle: result.reason, tone: "alert" });
    });
  };

  const handleMaintainSelected = (id: string) => {
    if (submitShared({ kind: "maintain", id })) return;
    commitState((draft) => {
      const site = draft.elements.find(element => element.id === id);
      if (!site) return;
      if (site.onFire) dispatchFire(draft,id);
      else if (maintainElement(draft,id)) {
        showToast({id:"maintenance",title:"Maintained " + (displayName(site.defId)),subtitle:"Full service restored for free."});
      }
    }, "Maintain building");
  };

  const handleMaintainAll = () => {
    commitState((draft) => {
      const fixed = maintainAllElements(draft);
      if (fixed === 0) showToast({id:"maint",title:"No buildings repaired",subtitle:"No maintenance is due. Burning buildings need a fire crew."});
      else showToast({id:"maint",title:`Maintained ${fixed} building${fixed > 1 ? "s" : ""}`,subtitle:"Service timers reset."});
    }, "Maintain buildings");
  };

  const handleGodMutateSelected = (
    id: string,
    patch: { level?: number; variant?: number | "next"; rotation?: number },
  ) => {
    if (patch.level !== undefined && submitShared({ kind: "level", id, level: patch.level })) return;
    if (patch.variant !== undefined && submitShared({ kind: "style", ids: [id],
      choice: patch.variant === "next" ? { kind: "next" } : { kind: "set", variant: patch.variant } })) return;
    commitPlayerCommand({ kind: "god-model", id, level: patch.level, variant: patch.variant, label: "Change building" }, result => {
      if (result?.ok) setSelectionUndo(prev => ({ targetId: id, steps: (prev?.targetId === id ? prev.steps : 0) + 1 }));
      else if (result?.reason) showToast({ id: "upgrade", title: "More room needed", subtitle: result.reason, tone: "alert" });
    });
  };

  const demolish = (ids: string[]) => {
    if (ids.length && submitShared(ids.length === 1 ? { kind: "demolish", id: ids[0] } : { kind: "group-demolish", ids })) return;
    const set = new Set(ids);
    const removed = stateRef.current.elements.filter((e) => set.has(e.id));
    if (removed.length === 0) return;
    if (bulkSelectModeRef.current) {
      const spans = stateRef.current.infrastructure?.spans;
      const runs = new Set(removed.map(el => spans?.[`${el.gx},${el.gz}`]?.run).filter(run => run && !run.startsWith("junction-")));
      if (runs.size && stateRef.current.elements.some(el => !set.has(el.id) && runs.has(spans?.[`${el.gx},${el.gz}`]?.run))) {
        showToast({id: "bulk-delete", title: "Select the entire crossing", subtitle: "A partial deletion would split the engineered deck.", tone: "alert"});
        return;
      }
    }
    const primary = removed[0];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const el of removed) {
      if (el.gx < minX) minX = el.gx;
      if (el.gx + el.spanX > maxX) maxX = el.gx + el.spanX;
      if (el.gz < minZ) minZ = el.gz;
      if (el.gz + el.spanZ > maxZ) maxZ = el.gz + el.spanZ;
    }
    commitPlayerCommand({ kind: "remove", ids, label: removed.length > 1 ? "Remove " + removed.length + " items" : "Remove building" }, result => {
      if (!result?.ok) return;
      setSelectedIds([]);
      stopBulkSelect();
      setInspectorDetailOpen(false);
      setDeletedAnchor({
        gx: minX,
        gz: minZ,
        spanX: Math.max(1, maxX - minX),
        spanZ: Math.max(1, maxZ - minZ),
        name: removed.length > 1 ? removed.length + " items" : (ELEMENT_BY_ID[primary.defId]?.name ?? "building"),
        restoredId: primary.id,
      });
      setSelectionUndo(prev => ({
        targetId: primary.id, steps: (prev?.targetId === primary.id ? prev.steps : 0) + 1,
      }));
    });
  };
  demolishRef.current = demolish;

  const handleRingUndo = () => {
    if (submitShared({ kind: "undo", scope: "building" })) return;
    const anchor = deletedAnchor;
    commitPlayerCommand({ kind: "undo", scope: "building", label: "Undo building edit" }, result => {
      if (!result?.ok) return;
      const lookup = islandSpatialLookup(stateRef.current);
      if (anchor && lookup.byId(anchor.restoredId)) setSelectedIds([anchor.restoredId]);
      else setSelectedIds(ids => ids.filter(id => lookup.byId(id)));
      if (anchor) setDeletedAnchor(null);
      setSelectionUndo(previous => previous && previous.steps > 1 ? { ...previous, steps: previous.steps - 1 } : null);
    });
  };

  const handleResetCurrentIsland = () => {
    if (sharedRef.current) { setConfirmResetOpen(false); return; }
    resetTools();
    const previous = stateRef.current;
    const fresh = previous.exampleWorldId ? createExampleWorld(previous.exampleWorldId, previous.mode === "real" ? "real" : "god") : createInitialGameState(previous.mode);
    fresh.appearanceEra = previous.appearanceEra;
    fresh.showOriginalNames = previous.showOriginalNames;
    fresh.exampleReturnMode = previous.exampleReturnMode;
    restoreIslandView(fresh);
    stateRef.current = fresh;
    setGameState(fresh);
    saveActiveMode(fresh);
    setSelectedIds([]);
    setConfirmResetOpen(false);
    autoProfileRef.current = createAutoCivProfile();
    setManagerDecision(null);
    setAutoLastAction("");
    setIdlePaused(false);
  };

  const handleManagerChoice = (choice: ManagerChoice) => {
    if (!managerDecisionRef.current || stateRef.current.mode !== "manager") return;
    managerDecisionRef.current = null;
    setManagerDecision(null);
    let outcome: AutoStepOutcome | undefined;
    commitState((draft) => {
      outcome = applyManagerChoice(draft, autoProfileRef.current, choice, (draft.autoCiv?.turn ?? 0) + 1);
    }, "Apply city decision");
    if (outcome) showAutoAction(outcome);
  };

  const handleAddSaveSlot = async () => {
    try {
      const slots = await addCivilizationSlot();
      setSaveSlots(slots);
      setSlotError("");
      void autosync();
      return slots.length - 1;
    } catch (error) {
      setSlotError(error instanceof Error ? error.message : "The slot could not be added.");
    }
  };

  const handleSaveToSlot = async (slotIndex: number, name: string) => {
    const current = islandAfterEdits();
    const source = activeSave.current;
    if (source?.index !== slotIndex && !saveActiveMode(current)) return;
    const savedName = name.trim() || `Civilization ${slotIndex + 1}`;
    try {
      const next = source?.index === slotIndex ? current : { ...current, islandId: newIslandId() };
      islandAutosave.cancel();
      captureView(next);
      const result = await persistNamedIsland(slotIndex, savedName, next);
      const latest = stateRef.current;
      if (activeSave.current !== source || latest.islandId !== current.islandId || latest.mode !== current.mode) return;
      if (result !== "saved") {
        if (result === "failed" && source?.index === slotIndex) islandAutosave.queue(true);
        throw Error(deviceIssue() || "The island could not be saved to this device.");
      }
      // The simulation may advance during the storage transaction.
      const resumed = next === current ? latest : { ...latest, islandId: next.islandId };
      islandAutosave.cancel();
      stateRef.current = resumed;
      setGameState(resumed);
      useNamedIsland(slotIndex, savedName);
      setSlotError("");
      setSaveSlots(loadSaveSlots());
      if (latest !== current) islandAutosave.queue(true);
      showToast({id:"saved",title:`Autosaving “${savedName}”`});
      void autosync();
    } catch (error) {
      setSlotError(error instanceof Error ? error.message : "The island could not be saved to this device.");
    }
  };

  const handleExportWorld = (slotIndex?: number) => {
    try {
      const slot = slotIndex === undefined ? undefined : loadSaveSlots()[slotIndex];
      if (slotIndex !== undefined && !slot) return;
      const current = !slot || activeSave.current?.index === slotIndex;
      const state = current ? islandAfterEdits() : slot.state;
      if (current) captureView(state);
      downloadWorld(slot?.name ?? activeSave.current?.name ?? "Current Civilization", state);
      setSlotError("");
    } catch (error) {
      setSlotError(error instanceof Error ? error.message : "This world could not be exported.");
    }
  };

  const handleImportWorld = async (slotIndex: number, world: TransferWorld) => {
    try {
      const slots = await importWorldIntoSlot(slotIndex, world);
      setSaveSlots(slots);
      setSlotError("");
      if (linkedWorlds.includes(world)) {
        const url = new URL(location.href);
        const hash = new URLSearchParams(url.hash.slice(1));
        hash.delete("transfer");
        url.hash = hash.toString();
        history.replaceState(null, "", url);
        setLinkedWorlds([]);
      }
      void autosync();
      return true;
    } catch (error) {
      setSlotError(error instanceof Error ? error.message : "This world could not be saved.");
      return false;
    }
  };

  const handleLoadSlot = (slotIndex: number) => {
    resetTools();
    const slot = loadSaveSlots()[slotIndex];
    if (!slot || activeSave.current?.index === slotIndex) return;
    if (!slot.state.exampleWorldId && !gate(productForMode(slot.state.mode))) return;
    if(!saveActiveMode(stateRef.current))return;
    const restored = unlockSky(cloneGameStateSnapshot(slot.state));
    pushToast(restored, "stage", `Loaded "${slot.name}"`, `Restored Slot #${slotIndex + 1} · ${restored.population.toLocaleString()} pop`);
    try { writePlayerItem("pixel_civ_last_mode", "slot-" + slotIndex); }
    catch { setSlotError("The island could not be opened from device storage."); return; }
    useNamedIsland(slotIndex, slot.name);
    setSaveSlots(loadSaveSlots());
    scheduleAccountSync();
    restoreIslandView(restored);
    stateRef.current = restored;
    setGameState(restored);
    setSelectedIds([]);
    setBrush({kind: "none", level: 1, variantMode: -1, rotation: 0});
    setSavesModalOpen(false);
  };

  const handleRenameSlot = (slotIndex: number, name: string) => {
    try {
      const trimmed = name.trim();
      if (trimmed && activeSave.current?.index === slotIndex) {
        const current = islandAfterEdits();
        islandAutosave.cancel();
        captureView(current);
        persistNamedIsland(slotIndex, trimmed, current);
        useNamedIsland(slotIndex, trimmed);
        setSaveSlots(loadSaveSlots());
      } else {
        setSaveSlots(renameCivilizationSlot(slotIndex, name));
      }
      setSlotError("");
      scheduleAccountSync();
    }catch{setSlotError("The name could not be saved in browser storage.");}
  };

  const handleDeleteSlot = (slotIndex: number) => {
    if (activeSave.current?.index === slotIndex) {
      if (!saveModeState(islandAfterEdits())) return;
      islandAutosave.cancel();
    }
    try{setSaveSlots(deleteCivilizationSlot(slotIndex));setSlotError("");}catch{setSlotError("The slot could not be removed from browser storage.");return;}
    if (activeSlotIndex === slotIndex) leaveNamedIsland();
    scheduleAccountSync();
  };
  // Clock, weather and wind are sandbox controls: in real and survival the sky runs on its own.
  const envLocked = () => stateRef.current.mode !== "god" || !sharedCanManage;
  const handleSetTimeOfDay = (hour: number) => {
    if (envLocked()) return;
    if (submitShared({ kind: "weather", patch: { timeOfDay: hour } })) return;
    commitState((draft) => {
      draft.timeOfDay = hour;
      recomputeConnectivityAndMetrics(draft);
    }, "Change time of day");
  };

  const handleToggleTimeLocked = () => {
    if (envLocked()) return;
    if (submitShared({ kind: "weather", patch: { timeLocked: !stateRef.current.timeLocked } })) return;
    commitState((draft) => {
      draft.timeLocked = !draft.timeLocked;
    }, "Change time lock");
  };

  const handleToggleDayNight = () => {
    const night = isNightTime(stateRef.current.timeOfDay ?? 10.5);
    handleSetTimeOfDay(night ? 12.0 : 23.0);
  };

  const handleSetWeather = (weather: WeatherKind) => {
    if (envLocked()) return;
    if (submitShared({ kind: "weather", patch: { weather } })) return;
    commitState((draft) => {
      draft.weather = weather;
      draft.weatherTimerSec = 55;
    }, "Change weather");
  };

  const handleToggleWeatherLocked = () => {
    if (envLocked()) return;
    if (submitShared({ kind: "weather", patch: { weatherLocked: !stateRef.current.weatherLocked } })) return;
    commitState((draft) => {
      draft.weatherLocked = !draft.weatherLocked;
    }, "Change weather lock");
  };

  const handleSetWeatherIntensity = (val: number) => {
    if (sharedRef.current && envLocked()) return;
    if (submitShared({ kind: "weather", patch: { weatherIntensity: val } })) return;
    commitState((draft) => {
      draft.weatherIntensity = val;
    }, "Change weather intensity");
  };

  const handleSetWindSpeed = (val: number) => {
    if (envLocked()) return;
    if (submitShared({ kind: "weather", patch: { windSpeed: val } })) return;
    commitState((draft) => {
      draft.windSpeed = val;
    }, "Change wind speed");
  };

  const handleTriggerLightning = () => {
    rendererRef.current?.triggerLightningStrike();
  };

  const handleLaunchAttack = (severity = attackSeverity) => {
    commitState((draft) => {
      launchIslandAttack(draft, severity);
    }, "Launch island attack");
  };

  const handleClearAttack = () => {
    commitState((draft) => {
      draft.activeAttack = null;
    }, "Clear island attack");
  };

  const handleToggleGodCrime = () => {
    commitState((draft) => {
      draft.godCrimeEnabled = !draft.godCrimeEnabled;
      if (!draft.godCrimeEnabled) {
        draft.crimeIncidents = [];
      }
      recomputeConnectivityAndMetrics(draft);
      pushToast(
        draft,
        draft.godCrimeEnabled ? "alert" : "merge",
        draft.godCrimeEnabled ? "Crime Enabled (God Mode)" : "Crime Disabled (God Mode)",
        draft.godCrimeEnabled
          ? "Burglars & police cruiser responses are now active."
          : "All crime & burglar animations turned off.",
      );
    }, "Change crime settings");
  };

  const handleTriggerCrime = () => {
    commitState((draft) => {
      if (draft.mode === "god" && !draft.godCrimeEnabled) {
        draft.godCrimeEnabled = true;
        recomputeConnectivityAndMetrics(draft);
      }
      const ok = triggerCrimeIncident(draft, true);
      if (!ok) {
        pushToast(
          draft,
          "alert",
          "Cannot Trigger Crime",
          "Place a building first (or wait for one of the 4 active prowls to finish).",
        );
      }
    }, "Trigger crime");
  };


  const selectedTile = gameState.elements.find(e => e.id === selectedIds[0]);
  const selectedSpan = selectedTile?.defId === "stone_bridges"
    ? gameState.infrastructure?.spans[`${selectedTile.gx},${selectedTile.gz}`] : undefined;
  const selected = selectedTile && selectedSpan?.catalog ? { ...selectedTile, level: bridgeTier(selectedSpan) } : selectedTile;
  const decorateSelected = selected && gameState.mode !== "idle" && canDecorateForChristmas(ELEMENT_BY_ID[selected.defId]) ? () => {
    const label = christmasActionLabel(selected);
    commitBuildingEdit(label, draft => {
      const el = draft.elements.find(site => site.id === selected.id);
      if (el) toggleChristmasDecorations(el, ELEMENT_BY_ID[el.defId]);
    });
    setSelectionUndo(prev => ({targetId:selected.id, steps:(prev?.targetId === selected.id ? prev.steps : 0) + 1}));
  } : undefined;
  const selectedDef=selected?ELEMENT_BY_ID[selected.defId]:undefined;
  const [wallReview, setWallReview] = useState<NonNullable<ReturnType<typeof previewWallConversion>>>();
  useEffect(() => {
    if(!wallReview)return;
    rendererRef.current?.setHighlightTiles(wallReview.plan.points.map(p=>p.gx+","+p.gz));
    return ()=>rendererRef.current?.setHighlightTiles([]);
  },[wallReview,graphicsAttempt]);
  const [landformReview, setLandformReview] = useState<{ id: string; fit: NonNullable<ReturnType<typeof previewLandformFit>> }>();
  useEffect(() => {
    const world = rendererRef.current;
    if (!landformReview || !world) return;
    const { fit } = landformReview;
    const first = fit.tiles[0];
    const session = new SculptSession(fit.draft, { kind: "flatten" }, first.gx * 16, first.gz * 16);
    for (const { gx, gz } of fit.tiles) {
      const tile = session.tile(gx, gz);
      if (tile) session.changedTiles.add(tile);
    }
    world.previewSculpt(session, [...session.changedTiles]);
    return () => world.endSculptPreview();
  }, [landformReview, graphicsAttempt]);
  const reviewLandform = (site: PlacedElement) => {
    const fit = previewLandformFit(stateRef.current, site);
    if (!fit) {
      showToast({ id: "terrain-fit", title: "No terrain fit available", subtitle: "The bed already fits this level or the existing Sculpt edits fill the area." });
      return;
    }
    rendererRef.current?.focusGrid(site.gx + (site.spanX - 1) / 2, site.gz + (site.spanZ - 1) / 2, 35);
    setLandformReview({ id: site.id, fit });
  };
  const confirmLandformFit = () => {
    if (!landformReview) return;
    const { id, fit } = landformReview;
    setLandformReview(undefined);
    if (submitShared({ kind: "fit-landform", id, expected: fit.expected })) return;
    commitBuildingEdit("Fit terrain to level", draft => {
      const site = draft.elements.find(e => e.id === id);
      if (!site || !applyLandformFit(draft, site, fit.expected)) {
        showToast({ id: "terrain-fit", title: "Ground changed", subtitle: "Open the terrain preview again.", tone: "alert" });
      }
    });
  };

  const editCity=(fn:(draft:GameState)=>void,buildingEdit?:string)=>{
    commitState(draft=>{
      fn(draft);
      rememberIslandEdit(stateRef.current,draft,buildingEdit ?? "Edit city");
      recomputeConnectivityAndMetrics(draft);
    });
  };
  // ---------- Live sculpting and aqueduct runs ----------
  const conduits = gameState.infrastructure?.conduits;
  useEffect(() => {
    setBulkAqueductKeys(keys => {
      const live = keys.filter(key => conduits?.[key]);
      return live.length === keys.length ? keys : live;
    });
    setAqueductSelection(current => current && conduits?.[`${current.gx},${current.gz}`] ? current : null);
  }, [conduits]);
  const bulkAqueductActive = bulkFilter === "aqueducts" || bulkAqueductKeys.length > 0;
  const aqueductKeys = useMemo(() => {
    if (!aqueductSelection || !conduits) return null;
    return aqueductRunAt(gameState, aqueductSelection.gx, aqueductSelection.gz, aqueductSelection.scope);
  }, [aqueductSelection, conduits]);
  const aqueductInfo = useMemo(() => aqueductKeys ? aqueductRunInfo(gameState, aqueductKeys) : null, [aqueductKeys, gameState]);
  useEffect(() => {
    rendererRef.current?.setHighlightTiles(bulkSelectMode ? bulkAqueductKeys : aqueductKeys ?? []);
  }, [graphicsAttempt, aqueductKeys, bulkSelectMode, bulkAqueductKeys]);

  const undoWorks = (scope: "undo" | "redo" = "undo") => {
    if (submitShared({ kind: scope, scope: "terrain" })) return;
    commitState(draft => {
      const changed = scope === "undo" ? undoInfrastructure(draft) : redoInfrastructure(draft);
      if (!changed) pushToast(draft, "alert", "Aqueduct", "That terrain edit no longer fits the island or its budget.");
      else recomputeConnectivityAndMetrics(draft);
    });
  };

  undoRef.current = () => handleUndo();

  const applyAqueductSelection = (keys: string[], target: SharedAqueductTarget, edit: AqueductEdit, expected: string | undefined,
    onApplied: () => void, onRejected?: (error: string) => void): string | undefined => {
    if (!sharedCanEdit) return "Wait for the island to finish saving.";
    const cur = stateRef.current;
    if (!expected || expected !== aqueductSelectionFingerprint(cur, keys)) return "The selection changed. Review it before trying again.";
    const plan = planAqueductEdit(cur, keys, edit);
    if (!plan.valid) return plan.reason;

    const base = {kind:"aqueduct" as const, ...target, expected};
    let command: SharedAqueductCommand;
    switch (edit.kind) {
      case "level": command = {...base, action:"level", delta:edit.delta}; break;
      case "shift": command = {...base, action:"shift", delta:edit.delta}; break;
      case "style": command = {...base, action:"style", style:edit.style}; break;
      case "outlet": command = {...base, action:"outlet", outlet:edit.outlet}; break;
      case "connection": command = {...base, action:"connection", role:edit.role, setting:edit.setting}; break;
      case "fit": command = {...base, action:"fit"}; break;
      case "remove": command = {...base, action:"remove"}; break;
    }
    const room = sharedRef.current;
    if (room) {
      if (!room.edit(command, undefined, error => { if (error) onRejected?.(error); else onApplied(); })) return "Wait for the island to reconnect or finish saving.";
    } else {
      editCity(draft => { applyAqueductEdit(draft, keys, edit); });
      onApplied();
    }
  };
  const aqueductFingerprint = aqueductKeys ? aqueductSelectionFingerprint(gameState, aqueductKeys) : undefined;
  const editAqueduct = (edit: AqueductEdit, reviewedFingerprint = aqueductFingerprint) => {
    if (!aqueductSelection || !aqueductKeys) return;
    const {gx,gz,scope} = aqueductSelection;
    const error = applyAqueductSelection(aqueductKeys, {gx,gz,scope}, edit, reviewedFingerprint, () => {
      if (edit.kind !== "remove") return;
      setAqueductSelection(current=>current===aqueductSelection ? null : current);
      if (!shared) showToast({ id: "aqueduct-removed", title: "Aqueduct removed", subtitle: `${aqueductKeys.length} ${aqueductKeys.length === 1 ? "tile" : "tiles"} cleared.`, action: { label: "Undo", run: () => handleUndo("aqueduct") } });
    });
    if (error) showToast({id:"aqueduct-edit",title:"Aqueduct edit unavailable",subtitle:error,tone:"alert"});
  };
  const bulkAqueductFingerprint = useMemo(() => aqueductSelectionFingerprint(gameState, bulkAqueductKeys), [bulkAqueductKeys, conduits]);
  const editBulkAqueduct = (edit: AqueductEdit, expected = bulkAqueductFingerprint) => {
    const keys = bulkAqueductKeys;
    const error = applyAqueductSelection(keys, {keys}, edit, expected, () => {
      if (edit.kind === "remove") {
        const removed = new Set(keys);
        setBulkAqueductKeys(current=>current.filter(key=>!removed.has(key)));
      }
    });
    if (!error) setBulkFilter("aqueducts");
    return error;
  };
  const selectConnectedAqueducts = () => {
    const cur = stateRef.current;
    const connected = new Set<string>();
    for (const key of bulkAqueductKeys) {
      if (connected.has(key)) continue;
      const [gx,gz] = key.split(",").map(Number);
      for (const tile of aqueductRunAt(cur,gx,gz,"network") ?? []) connected.add(tile);
    }
    setBulkAqueductKeys([...connected]);
  };
  const aqueductLabel = (id: string | undefined, intake = false) => {
    if (!id) return undefined;
    const site = gameState.elements.find(element => element.id === id);
    if (site) return displayName(site.defId);
    const [kind, key] = id.split(":");
    if (kind === "runoff") return "Mountain runoff";
    if ((kind === "water" || (kind === "basin" && intake)) && key) {
      const [gx, gz] = key.split(",").map(Number);
      const form = getTerrainCell(gameState, gx, gz).form;
      if (form === "spring") return "Spring";
      if (form === "lake") return "Lake";
      if (form === "river") return "River";
      return "Freshwater source";
    }
    if (kind === "basin") return "Receiving basin";
    if (kind === "spill") return "Open outfall";
    if (kind === "ocean") return "Sea outfall";
    return undefined;
  };
  const connectionLabel = (role: AqueductConnectionRole, setting: AqueductConnectionSetting, point: GridPoint) => {
    if (setting === "auto") return "Automatic";
    if (setting === "closed") return role === "intake" ? "Closed intake" : "Pass through";
    if (setting === "cap") return "Cap channel";
    const side = aqueductConnectionSideLabel(setting.side);
    if (setting.kind === "facility") {
      const site = gameState.elements.find(element => element.id === setting.id);
      return `${site ? displayName(site.defId) : "Missing facility"} · ${side}`;
    }
    if (setting.kind === "spill") return `Spill · ${side}`;
    if (setting.kind === "tile") return `Intake tile · ${side}`;
    const {gx, gz} = aqueductConnectionPoint(point, setting.side);
    const cell = getTerrainCell(gameState, gx, gz);
    const name = cell.water === "salt" ? "Sea" : cell.form === "spring" ? "Spring" : cell.form === "lake" ? "Lake" :
      cell.form === "river" ? "River" : cell.form === "canal" ? "Canal" :
        cell.form === "bank" && role === "intake" ? "Mountain runoff" : "Water";
    return `${name} · ${side}`;
  };
  const configuredConnection = (role: AqueductConnectionRole, duct: Conduit | undefined, point: GridPoint) => {
    const setting = duct?.[role];
    if (setting && validAqueductConnection(role, setting)) return connectionLabel(role, setting, point);
    if (role === "discharge" && duct?.outlet && duct.outlet !== "auto")
      return duct.outlet === "cap" ? "Cap channel" : `Outlet · ${duct.outlet[0].toUpperCase()}${duct.outlet.slice(1)}`;
  };
  const aqueductSummary = (state: GameState, keys: readonly string[]) => {
    const hydro = hydraulics(state);
    const flows = keys.map(key => hydro.runs.get(key));
    const conveying = flows.filter(flow => (flow?.flow ?? 0) > 0);
    const sources = [...new Set(flows.flatMap(flow => flow?.source ? [flow.source] : []))];
    const destinations = [...new Set(flows.flatMap(flow => flow?.target ? [flow.target] : []))];
    const source = sources.length === 1 ? sources[0] : undefined;
    const destination = destinations.length === 1 ? destinations[0] : undefined;
    return {
      flowingTiles: conveying.length,
      source: sources.length > 1 ? `${sources.length} intakes` : aqueductLabel(source, true),
      destination: destinations.length > 1 ? `${destinations.length} outlets` : aqueductLabel(destination),
      sourceId: source, destinationId: destination,
      detail: flows.find(flow => flow?.reason && !flow.flow)?.reason,
    };
  };
  const locateAqueductEnd = (id: string) => {
    const site = gameState.elements.find(element => element.id === id);
    const [gx, gz] = id.split(":")[1]?.split(",").map(Number) ?? [];
    const point = site ?? (Number.isFinite(gx) && Number.isFinite(gz) ? {gx, gz} : undefined);
    if (!point) return;
    setInspectPoint({gx: point.gx, gz: point.gz});
    rendererRef.current?.focusGrid(point.gx, point.gz, 34);
  };
  const aqueductFlow = aqueductKeys?.length ? aqueductSummary(gameState, aqueductKeys) : undefined;
  const aqueductNetwork = useMemo(() => aqueductSelection && conduits
    ? aqueductRunAt(gameState, aqueductSelection.gx, aqueductSelection.gz) : null, [aqueductSelection, conduits]);
  const aqueductNetworkEnds = useMemo(() => aqueductNetwork ? aqueductEndpoints(gameState, aqueductNetwork) : [], [aqueductNetwork, conduits]);
  const canFitAqueduct = aqueductNetwork && conduits &&
    aqueductNetwork.filter(key => typeof conduits[key].intake === "object").length === 1 &&
    aqueductNetwork.filter(key => typeof conduits[key].discharge === "object").length === 1;
  const fitAqueduct = () => {
    if (!aqueductSelection || !aqueductNetwork) return;
    const {gx, gz} = aqueductSelection;
    const report = (error: string) => showToast({id: "aqueduct-fit", title: "Aqueduct grade", subtitle: error, tone: "alert"});
    const error = applyAqueductSelection(aqueductNetwork, {gx, gz, scope: "network"}, {kind: "fit"},
      aqueductSelectionFingerprint(gameState, aqueductNetwork), () => {
        if (!shared) showToast({id: "aqueduct-fit", title: "Aqueduct grade fitted", action: {label: "Undo", run: () => handleUndo("aqueduct")}});
      }, report);
    if (error) report(error);
  };
  const aqueductEndpointsForSelection = aqueductKeys?.length ? aqueductEndpoints(gameState, aqueductKeys) : [];
  const extensionEnds = (aqueductEndpointsForSelection.length ? aqueductEndpointsForSelection : aqueductNetworkEnds)
    .map(({gx, gz}) => ({key: `${gx},${gz}`, label: `Endpoint · ${gx}, ${gz}`}));
  const aqueductLevelPlans = aqueductKeys?.length ? {
    lower: planAqueductEdit(gameState, aqueductKeys, {kind: "level", delta: -1}),
    raise: planAqueductEdit(gameState, aqueductKeys, {kind: "level", delta: 1}),
  } : undefined;
  const blockedAqueductShift = aqueductKeys?.length ? {
    lower: planAqueductEdit(gameState, aqueductKeys, {kind:"shift",delta:-0.5}).reason,
    raise: planAqueductEdit(gameState, aqueductKeys, {kind:"shift",delta:0.5}).reason,
  } : undefined;
  /** Arm the live brush with a land tool, stepping down to a size the current stage allows. */
  const armSculpt=(kind:LandKind=sculptKind,b:BrushSettings=sculptBrush)=>{
    const cur=stateRef.current;
    let brushNext=b,kindNext=kind;
    if(sculptLockStage(cur,kindNext,brushNext)){
      const small={...brushNext,size:"s" as const};
      if(!sculptLockStage(cur,kindNext,small))brushNext=small;
      else{kindNext="raise";brushNext=small;}
    }
    setSculptKind(kindNext);setSculptBrush(brushNext);
    setWorksTool(landToolFor(kindNext,brushNext));
  };
  const openSculpt=()=>{
    if (!sharedCanEdit) return;
    if(worksTool?.live){setWorksTool(null);return;}
    openSheet(null);
    armSculpt();
    setSculptNotice(undefined);
    notifyTutorial("open_sculpt");
  };
  const armOutdoor = (kind: OutdoorBrushKind, plant = outdoorPlant, radius?: number) => {
    if (!sharedCanEdit) return;
    const cur = stateRef.current;
    if (kind === "plant_brush" && outdoorStage(cur,{kind,plant})) {
      const first = ["plants","trees","lavender","silver_birch"].find(id=>!outdoorStage(cur,{kind,plant:id}));
      if (first) plant = first;
    }
    const tool: OutdoorBrushTool = {
      kind, precision:"voxel", live:true,
      voxelRadius: radius ?? (kind==="plant_brush" ? 8 : kind==="outdoor_erase" ? 4 : 2),
      ...(kind==="plant_brush" && {plant}),
    };
    if (kind==="plant_brush") setOutdoorPlant(plant);
    stopBulkSelect();
    setQuickBuild(null);
    setPendingWorks(null);
    setPendingNetworkStroke(null);
    setSelectedIds([]);
    setInspectorDetailOpen(false);
    setBrush(idleBrush);
    setSheetState(null);
    setWorksTool(tool);
    const lock = outdoorStage(cur,tool);
    const hint = kind==="plant_brush"?"Drag to plant · Two fingers to pan":
      kind==="outdoor_erase"?"Drag over brush planting or trails":"Draw with one finger · Two fingers to pan";
    setSculptNotice(lock?{text:lock,bad:true}:{text:hint});
  };
  const setBrushPart=(part:Partial<BrushSettings>)=>{
    const next={...sculptBrush,...part};
    setSculptBrush(next);
    if(worksTool?.live)setWorksTool(landToolFor(sculptKind,next));
  };
  openSculptRef.current=openSculpt;
  sculptHandlers.current={
    // A gesture works on its own copy of the ground and is drawn straight from it; the city is written once, at the end.
    start:(vx,vz)=>{
      const tool=worksToolRef.current,cur=stateRef.current;
      if(!tool?.live||cur.gameOver||!sharedCanEdit)return false;
      if (isOutdoorTool(tool)) {
        const lock = outdoorStage(cur,tool);
        if (lock) {setSculptNotice({text:lock,bad:true});return false;}
        liveOutdoors.current = new OutdoorStroke(cur,tool);
        liveRoomStroke.current = sharedRef.current ? {revision:sharedRef.current.snapshot?.revision ?? 0,tool,dabs:[]} : null;
        sculptCostShown.current=0;
        return true;
      }
      const session=beginSculpt(cur,tool,vx,vz);
      if("reason" in session){setSculptNotice({text:session.reason,bad:true});return false;}
      liveSculpt.current = session;
      localSculptSamples.current = sharedRef.current ? null : { start: { vx, vz }, dabs: [] };
      liveRoomStroke.current = sharedRef.current ? { revision: sharedRef.current.snapshot?.revision ?? 0, tool, dabs: [] } : null;
      sculptCostShown.current=0;
      return true;
    },
    dab:(path,dt)=>{
      const outdoor=liveOutdoors.current,cur=stateRef.current;
      if(outdoor) {
        const wasStopped=outdoor.stopped;
        if (!wasStopped) liveRoomStroke.current?.dabs.push({path,dt});
        const dirty=outdoor.dab(path,cur.money);
        if (dirty.length) rendererRef.current?.previewOutdoors(outdoor,dirty);
        if (!wasStopped && outdoor.stopped) setSculptNotice({text:outdoor.stopped,bad:true});
        if (outdoor.cost!==sculptCostShown.current) {sculptCostShown.current=outdoor.cost;setSculptDrag({cost:outdoor.cost});}
        return;
      }
      const session=liveSculpt.current;
      if(!session)return;
      const wasStopped=session.stopped;
      const limit = affordableSculptTiles(cur, session.tool);
      if (!wasStopped) {
        liveRoomStroke.current?.dabs.push({ path, dt });
        localSculptSamples.current?.dabs.push({ path, dt, limit });
      }
      const dirty = session.dab(path, dt, limit);
      if(dirty.length)rendererRef.current?.previewSculpt(session,dirty);
      if(!wasStopped&&session.stopped)setSculptNotice({text:session.stopped,bad:true});
      // The bar only redraws when the price changes, never once per dab.
      const cost=sculptCost(cur,session);
      if(cost!==sculptCostShown.current){sculptCostShown.current=cost;setSculptDrag({cost});}
    },
    end:(cancelled)=>{
      const outdoor = liveOutdoors.current;
      const session=liveSculpt.current;
      const roomStroke = liveRoomStroke.current;
      const localSamples = localSculptSamples.current;
      localSculptSamples.current = null;
      liveSculpt.current=null;
      liveOutdoors.current=null;
      liveRoomStroke.current = null;
      if(sculptCostShown.current){sculptCostShown.current=0;setSculptDrag(null);}
      const world=rendererRef.current;
      if (outdoor) {
        if (!cancelled && outdoor.tiles.size) {
          if (roomStroke) submitShared({kind:"live-sculpt",tool:roomStroke.tool,dabs:roomStroke.dabs},roomStroke.revision);
          else {
            commitState(draft=>{if(outdoor.commit(draft))recomputeConnectivityAndMetrics(draft);});
            world?.syncState(stateRef.current,selectedIdsRef.current);
          }
        }
        world?.endOutdoorPreview();
        if (outdoor.commitError) setSculptNotice({text:outdoor.commitError,bad:true});
        else if (!outdoor.stopped || cancelled) setSculptNotice(undefined);
        return;
      }
      if (!session || cancelled || !session.changedTiles.size) {
        world?.endSculptPreview();
        if (cancelled && session?.stopped) setSculptNotice(undefined);
        return;
      }
      if (roomStroke) {
        world?.endSculptPreview();
        submitShared({ kind: "live-sculpt", tool: roomStroke.tool, dabs: roomStroke.dabs }, roomStroke.revision);
        return;
      }
      if (localSamples && simulationWorkerRef.current?.enqueueEdit({
        kind: "sculpt", label: "Sculpt terrain", replay: session.replay(localSamples.start, localSamples.dabs),
      }, result => {
        world?.endSculptPreview(result?.ok === true, session);
        if (result?.reason) setSculptNotice({text:result.reason,bad:true});
        else if (!session.stopped) setSculptNotice(undefined);
      })) return;
      let accepted = false;
      commitState(draft => {
        accepted = commitSculpt(draft, session) >= 0;
        if (accepted) recomputeConnectivityAndMetrics(draft);
      });
      world?.endSculptPreview(accepted, session);
      if(session.commitError)setSculptNotice({text:session.commitError,bad:true});
      else if(!session.stopped)setSculptNotice(undefined);
    },
    aqueduct:(gx,gz)=>{
      if(worksToolRef.current||bulkSelectMode)return false;
      if(!stateRef.current.infrastructure?.conduits[`${gx},${gz}`])return false;
      openSheet(null);
      setSelectedIds([]);
      setAqueductSelection({gx,gz,scope:"segment",view:"quick"});
      return true;
    },
  };
  const focusSite=(id:string)=>{
    setSelectedIds([id]);
    rendererRef.current?.focusElement(id);
  };
  const locateUnconnected = () => {
    const site = stateRef.current.elements.find(isUnconnectedBuilding);
    if (!site) return;
    openSheet(null);
    setSelectedIds([]);
    setFollowedService(undefined);

    const world = rendererRef.current;
    if (!world) return;
    if (cameraMode === "walk") {
      setCameraMode("pan");
      world.setCameraMode("pan");
    }
    setAutoSpin(false);
    world.setAutoSpin(false);
    world.focusElement(site.id, true);
  };
  const snapshot=(s:GameState)=>{
    if (sharedRef.current) return false;
    if (s === stateRef.current) s = islandAfterEdits();
    try{writePlayerItem("pixel_civ_lab_snapshot",JSON.stringify({...s,toasts:[]}));setHasSnapshot(true);return true;}
    catch{showToast({id:"snap",title:"Snapshot could not be saved",subtitle:"Free a save slot or browser storage, then try again.",tone:"alert"});return false;}
  };
  const activateSandbox=(s:GameState)=>{
    if(!gate(productForMode("god")))return;
    if (!saveActiveMode(stateRef.current)) return;
    s.mode="god";s.gameOver=false;s.gameOverReason="";s.toasts=[];
    recomputeConnectivityAndMetrics(s);restoreIslandView(s);stateRef.current=s;setGameState(s);saveModeState(s);
    setSelectedIds([]);leaveNamedIsland();setWorksTool(null);rendererRef.current?.followService();openMore("god");
  };
  const activeExample = EXAMPLE_WORLDS.find(world => world.id === gameState.exampleWorldId);
  const openExamples = () => { if (!sharedRef.current) { setSheetState(null); setExamplesOpen(true); } };
  const visitExample = (id: ExampleWorldId, mode: ExampleMode, viewIndex?: number, linkedEra?: string | null) => {
    const previous = islandAfterEdits();
    if (!saveActiveMode(previous)) return;
    const next = previous.exampleWorldId === id && previous.mode === mode ? { ...previous } : loadModeState(mode, id);
    if (viewIndex !== undefined) {
      next.exampleViewpoint = viewIndex;
      delete next.cameraView;
    }
    if (linkedEra != null && id.startsWith("rome-")) next.appearanceEra = normalizeEra(linkedEra);
    next.exampleReturnMode = previous.exampleReturnMode ?? previous.mode;
    if (!saveModeState(next)) return;
    stateRef.current = next;
    setGameState(next);
    setExamplesOpen(false);
    resetTools();
    setReturnLine(undefined); setSelectedIds([]); leaveNamedIsland();
    setBrush(idleBrush);
    restoreIslandView(next);
  };
  const followExampleLink = useEffectEvent(() => {
    const route = readExampleRoute(location.hash);
    if (route) visitExample(route.id, route.mode, route.viewIndex, new URLSearchParams(location.hash.slice(1)).get("era"));
  });
  useEffect(() => {
    const onHashChange = () => followExampleLink();
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  const openRailYard=()=>{
    if (sharedRef.current) return;
    try {
      const {state:next,depot}=visitPracticeRailway(islandAfterEdits());
      stateRef.current=next;
      setGameState(next);saveActiveMode(next);
      const site=next.elements.find(e=>e.id===depot)!;
      setSelectedIds([depot]);setCameraMode("pan");rendererRef.current?.setCameraMode("pan");
      rendererRef.current?.focusGrid(site.gx+5,site.gz-1,50);setRailSite(depot);
    } catch(error) {showToast({id:"yard",title:"Orchard Valley rail yard",subtitle:error instanceof Error?error.message:"The yard could not be opened.",tone:"alert"});}
  };
  const visitViewpoint = (index: number) => {
    if (!activeExample) return;
    const point = activeExample.viewpoints[index] ?? activeExample.camera;
    setCameraMode("pan"); rendererRef.current?.setCameraMode("pan");
    rendererRef.current?.focusGrid(point.gx,point.gz,point.zoom);
    commitState(draft => { draft.exampleViewpoint = index; });
  };
  const copyIsland=()=>{
    if(!gate(productForMode("god")))return;
    const current = islandAfterEdits();
    if (!saveActiveMode(current)) return;
    if(!snapshot(loadModeState("god")))return;
    const sandbox = cloneGameStateSnapshot(current);
    delete sandbox.exampleWorldId;
    delete sandbox.exampleReturnMode;
    delete sandbox.exampleViewpoint;
    activateSandbox(sandbox);
  };
  const worksPreview = useMemo(() => {
    if (!pendingWorks) return null;
    if (pendingWorks.captured?.state === gameState) return pendingWorks.captured.plan;
    return planInfrastructureStroke(gameState, pendingWorks.tool, pendingWorks.points);
  }, [gameState, pendingWorks]);
  const pendingAqueduct = useMemo<AqueductMapDraft | null>(() => pendingWorks?.tool.kind === "aqueduct" && worksPreview
    ? {...pendingWorks, plan: worksPreview} : null, [pendingWorks, worksPreview]);
  useEffect(() => { rendererRef.current?.setPendingAqueductDraft(pendingAqueduct); }, [graphicsAttempt, pendingAqueduct]);
  const previewAqueduct = (changes: ReadonlyMap<string, Conduit | undefined>, keys: string[]) => {
    const future: GameState = {...gameState, infrastructure: gameState.infrastructure
      ? {...gameState.infrastructure, conduits: {...gameState.infrastructure.conduits}} : undefined};
    const infra = ensureInfrastructure(future);
    for (const [key, conduit] of changes) {
      if (conduit) infra.conduits[key] = conduit;
      else delete infra.conduits[key];
    }
    return aqueductSummary(future, keys);
  };
  const projectedAqueduct = useMemo(() => pendingAqueduct?.plan.valid && pendingAqueduct.plan.aqueduct
    ? previewAqueduct(pendingAqueduct.plan.aqueduct.changes, pendingAqueduct.plan.points.map(point => `${point.gx},${point.gz}`)) : null,
    [gameState, pendingAqueduct]);
  const selectAqueductOptions = (patch: Partial<AqueductOptions>) => {
    if (sharedRef.current?.pending) return;
    setAqueductReviewError(undefined);
    const apply = (tool: InfrastructureTool): InfrastructureTool => ({
      ...tool, ...patch, upgradeLevel: (patch.upgradeLevel ?? tool.upgradeLevel) as InfrastructureTool["upgradeLevel"],
    });
    setWorksTool(current => current?.kind === "aqueduct" ? apply(current) : current);
    setPendingWorks(current => current?.tool.kind === "aqueduct" ? {...current, tool: apply(current.tool), captured:undefined} : current);
  };
  const aqueductRoomLimit = shared && pendingAqueduct && (pendingAqueduct.plan.aqueduct?.route.length ?? 0) > MAX_SHARED_ROUTE_LENGTH;
  const sharedAqueductInSync = !shared || (sharedWorld === gameState && sharedRef.current?.snapshot?.world === gameState);
  const draftEnds = pendingAqueduct?.plan.aqueduct?.route ?? pendingAqueduct?.plan.points;
  const draftPoint = (end: "start" | "finish") => end === "start" ? draftEnds?.[0] : draftEnds?.at(-1);
  const storedConnection = (role: AqueductConnectionRole, point: GridPoint, duct?: Conduit): AqueductConnectionSetting => {
    const saved = duct?.[role];
    if (saved && validAqueductConnection(role, saved)) return saved;
    if (role === "discharge" && duct?.outlet === "cap") return "cap";
    const direction = role === "discharge" && duct?.outlet ? AQUEDUCT_OUTLETS.indexOf(duct.outlet) - 1 : -1;
    return direction >= 0 ? aqueductConnectionOptions(gameState, point, role).find(option => option.setting.side === direction)?.setting ?? "auto" : "auto";
  };
  const focusAqueductConnection = ({gx, gz}: GridPoint) => {
    const cell = getTerrainCell(gameState, gx, gz);
    const elevation = cell.depth > 0.15 ? cell.waterLevel : cell.elevation;
    rendererRef.current?.focusGrid(gx, gz, 30, elevation + 0.8);
  };
  const openPlacedConnection = (role: AqueductConnectionRole, point: GridPoint) => {
    const key = `${point.gx},${point.gz}`;
    if (!conduits?.[key]) return;
    setAqueductPicker({context: "placed", role, point, expected: aqueductSelectionFingerprint(gameState, [key]),
      setting: storedConnection(role, point, conduits[key])});
    focusAqueductConnection(point);
  };
  const openSelectedConnection = (role: AqueductConnectionRole, point: GridPoint) => {
    const key = `${point.gx},${point.gz}`;
    if (conduits?.[key]?.[role] || aqueductNetworkEnds.some(end => end.gx === point.gx && end.gz === point.gz)) {
      openPlacedConnection(role, point);
      return;
    }
    const flow = hydraulics(gameState);
    const terminal = aqueductNetwork?.find(key => typeof conduits?.[key]?.[role] === "object") ?? aqueductNetwork?.find(key => {
      const run = flow.runs.get(key);
      return role === "intake" ? run?.inlet !== undefined : Boolean(run?.target);
    });
    if (terminal) {
      const [gx, gz] = terminal.split(",").map(Number);
      openPlacedConnection(role, {gx, gz});
    } else openPlacedConnection(role, (role === "intake" ? aqueductNetworkEnds[0] : aqueductNetworkEnds.at(-1)) ?? point);
  };
  const openDraftConnection = (role: AqueductConnectionRole, end?: "start" | "finish") => {
    const saved = role === "intake" ? pendingAqueduct?.tool.aqueductIntake : pendingAqueduct?.tool.aqueductDischarge;
    const position = end ?? saved?.end ?? (role === "intake" ? "start" : "finish");
    const point = draftPoint(position);
    if (!point) return;
    const setting = saved?.end === position ? saved.setting : storedConnection(role, point, conduits?.[`${point.gx},${point.gz}`]);
    setAqueductPicker({context: "draft", role, end: position, setting});
    focusAqueductConnection(point);
  };
  const pickerPoint = aqueductPicker?.context === "placed" ? aqueductPicker.point : aqueductPicker && draftPoint(aqueductPicker.end);
  const pickerKey = pickerPoint && `${pickerPoint.gx},${pickerPoint.gz}`;
  const pickerRole = aqueductPicker?.role;
  const pickerChoices: AqueductConnectionChoice[] = aqueductPicker && pickerPoint ? [
    {setting: "auto", label: "Automatic"},
    {setting: "closed", label: pickerRole === "intake" ? "Closed intake" : "Pass through"},
    ...(pickerRole === "discharge" ? [{setting: "cap" as const, label: "Cap channel"}] : []),
    ...aqueductConnectionOptions(gameState, pickerPoint, aqueductPicker.role).map(option => ({...option,
      label: connectionLabel(aqueductPicker.role, option.setting, pickerPoint)})),
  ] : [];
  if (aqueductPicker && pickerPoint && !pickerChoices.some(choice => aqueductConnectionKey(choice.setting) === aqueductConnectionKey(aqueductPicker.setting))) {
    const {role, setting} = aqueductPicker;
    pickerChoices.push({setting, label: connectionLabel(role, setting, pickerPoint)});
  }
  const chooseConnection = (setting: AqueductConnectionSetting) => setAqueductPicker(current => current &&
    ({...current, setting, changed: true, error: undefined}));
  aqueductPickRef.current = aqueductPicker && pickerPoint ? (gx, gz, facility) => {
    if (sharedRef.current?.pending) return;
    const choice = pickerChoices.find(option => typeof option.setting === "object" && option.setting.kind === "facility" && option.setting.id === facility &&
      option.point?.gx === gx && option.point.gz === gz) ?? pickerChoices.find(option => typeof option.setting === "object" &&
      option.setting.kind === "facility" && option.setting.id === facility) ??
      pickerChoices.find(option => option.point?.gx === gx && option.point.gz === gz);
    if (choice) chooseConnection(choice.setting);
    else setAqueductPicker(current => current && ({...current, error: "Pick a marked connection beside this segment."}));
  } : null;
  const draftConnectionOptions = aqueductPicker?.context === "draft" ? {
    [aqueductPicker.role === "intake" ? "aqueductIntake" : "aqueductDischarge"]: {end: aqueductPicker.end, setting: aqueductPicker.setting},
  } : undefined;
  const pickerEdit = aqueductPicker && {kind: "connection" as const, role: aqueductPicker.role, setting: aqueductPicker.setting};
  const pickerPreview = useMemo(() => {
    if (!aqueductPicker?.changed || !pickerEdit || !pickerKey) return undefined;
    const current = aqueductPicker.context === "placed" ? planAqueductEdit(gameState, [pickerKey], pickerEdit) : undefined;
    if (current && !current.valid) return {error: current.reason};
    const draft = draftConnectionOptions && pendingAqueduct && planInfrastructureStroke(gameState,
      {...pendingAqueduct.tool, ...draftConnectionOptions}, pendingAqueduct.points);
    if (draft && !draft.valid) return {error: draft.reason};
    const changes = current?.changes ?? draft?.aqueduct?.changes;
    const keys = current ? aqueductNetwork ?? [pickerKey] : draft?.points.map(point => `${point.gx},${point.gz}`);
    if (!changes || !keys) return undefined;
    const flow = previewAqueduct(changes, keys);
    return {flowing: flow.flowingTiles, total: keys.length, detail: flow.detail};
  }, [aqueductPicker, pickerKey, gameState, pendingAqueduct, aqueductNetwork]);
  const saveAqueductConnection = () => {
    if (!aqueductPicker?.changed || !pickerEdit || !pickerPoint || !pickerKey) return;
    if (pickerPreview?.error && aqueductPicker.context === "placed") return;
    if (aqueductPicker.context === "draft") {
      if (draftConnectionOptions) selectAqueductOptions(draftConnectionOptions);
      setAqueductPicker(undefined);
    } else {
      const close = () => setAqueductPicker(undefined);
      const reject = (error: string) => setAqueductPicker(current => current && ({...current, error}));
      const error = applyAqueductSelection([pickerKey], {...pickerPoint, scope: "segment"}, pickerEdit, aqueductPicker.expected, close, reject);
      if (error) reject(error);
    }
  };
  const clearDraftConnections = (tool: InfrastructureTool): InfrastructureTool => ({...tool, aqueductIntake: undefined, aqueductDischarge: undefined});
  const cancelAqueductDraft = () => {
    setPendingWorks(null);
    setAqueductReviewError(undefined);
    setWorksTool(current => current?.kind === "aqueduct" ? clearDraftConnections(current) : current);
  };
  const confirmAqueduct = () => {
    if (!pendingAqueduct?.plan.valid || !sharedCanEdit || !sharedAqueductInSync || aqueductRoomLimit) return;
    const {tool, points} = pendingAqueduct;
    const route = pendingAqueduct.plan.aqueduct?.route ?? points;
    const room = sharedRef.current;
    if (room) {
      setAqueductReviewError(undefined);
      const sent = room.edit({kind:"works",tool,points:compactAqueductPoints(route)},shared?.snapshot?.revision,error=>{
        if (error) { setAqueductReviewError(error); return; }
        setPendingWorks(current=>current?.points===points ? null : current);
        setWorksTool(current=>current?.kind==="aqueduct" && current.aqueductAnchor===tool.aqueductAnchor
          ? {...clearDraftConnections(current),aqueductAnchor:undefined} : current);
      });
      if (!sent) setAqueductReviewError("The island is reconnecting or saving. Try again when it is ready.");
      return;
    }
    editCity(draft => {
      const plan = applyInfrastructureStroke(draft, tool, route);
      if (!plan.valid) pushToast(draft, "alert", "Aqueduct", plan.reason);
    });
    setPendingWorks(null);
    setWorksTool(current => current?.kind === "aqueduct" ? {...clearDraftConnections(current), aqueductAnchor: undefined} : current);
    showToast({id:"aqueduct-built",title:"Aqueduct built",action:{label:"Undo",run:()=>handleUndo("aqueduct")}});
  };
  const passagePreview=useMemo(()=>pendingWorks?previewWaterPassage(stateRef.current,pendingWorks.tool,pendingWorks.points):[],[pendingWorks,gameState.infrastructure?.stamp,gameState.elements.length]);
  const savedCount = saveSlots.filter(Boolean).length;

  const onHudStat=(stat:HudStat)=>{
    if (stat === "power") { showLayer("power"); return; }
    openCity(stat==="people"?"people":stat==="money"?"money":"issues");
  };
  const showPanel = (panel: "transit" | "money" | "people") => panel === "transit" ? openTransit() : openCity(panel);
  const selectLayer = (layer: HeatmapKind) => {
    setActiveHeatmap(layer);
    if (layer === "power") trackDrawerAction("heatmap_power", 0.5);
    else if (layer === "water") trackDrawerAction("heatmap_water", 0.5);
    else if (layer === "police") trackDrawerAction("heatmap_safety", 0.5);
    else if (layer === "traffic") trackDrawerAction("heatmap_traffic", 0.5);
    if (layer !== "none") notifyTutorial("pick_layer");
  };

  // Context layer: any specialized menu, sheet, tool, ring, or modal takes clean screen focus and hides outer chrome.
  const brushDef=brush.kind==="place"&&brush.defId?ELEMENT_BY_ID[brush.defId]:undefined;
  const movingEl=brush.kind==="move"?gameState.elements.find(e=>e.id===brush.movingElementId):undefined;
  const maxPlacementLevel = brushDef ? getMaxPlacementLevel(brushDef, gameState.mode) : 1;
  const brushCost = brushDef ? constructionCost(gameState, brushDef, brush.level) : 0;
  const networkPlan = pendingNetworkStroke?.plan;
  const isBridgeConfirm = Boolean(
    pendingWorks && pendingWorks.tool.kind === "bridge" && worksPreview && worksPreview.points.length >= 2,
  );
  const pendingConfirm: PendingConfirmAction | null = pendingNetworkStroke && networkPlan?.valid
    ? {
        key: `network:${pendingNetworkStroke.defId}:${pendingNetworkStroke.points.length}`,
        label: `Build ${displayName(pendingNetworkStroke.defId)} · ${networkPlan.pieces.length} ${networkPlan.pieces.length === 1 ? "tile" : "tiles"}`,
        sublabel: (networkPlan.cost ? `$${networkPlan.cost.toLocaleString()}` : "Free")
          + (networkPlan.skipped.length ? ` · ${networkPlan.skipped.length} skipped` : ""),
        valid: true,
        busy: !!shared?.pending,
        onConfirm: handleConfirmNetworkStroke,
      }
    : isBridgeConfirm && pendingWorks && worksPreview
      ? {
          key: `bridge:${pendingWorks.points.map((p) => `${p.gx},${p.gz}`).join(";")}`,
          label: `Build ${worksPreview.points.length}-tile bridge`,
          sublabel: worksPreview.valid
            ? (worksPreview.cost > 0 ? `$${worksPreview.cost.toLocaleString()}` : "Free")
            : worksPreview.reason,
          valid: worksPreview.valid,
          onConfirm: () => {
            const edit = pendingWorks;
            if (!submitShared({ kind: "works", tool: edit.tool, points: edit.points })) editCity((st) => {
              const p = applyInfrastructureStroke(st, edit.tool, edit.points);
              if (!p.valid) pushToast(st, "alert", "Public works", p.reason);
            }, "Build bridge");
            setPendingWorks(null);
          },
        }
      : null;

  const placing=!!(brushDef||movingEl||brush.movingGroupIds||worksTool||pendingWorks||dispatchTarget||pickLanding);
  const showAqueductContext = Boolean(aqueductSelection && aqueductInfo && !sheet && !placing && !bulkSelectMode &&
    !aqueductPicker && !guideModal && !pixModal.open && !savesModalOpen && !examplesOpen && !railSite && !confirmResetOpen && !gameState.gameOver);
  const showAqueductRing = showAqueductContext && aqueductSelection?.view !== "details";
  useEffect(() => {
    if (!showAqueductRing || !aqueductSelection || aqueductDeck === undefined) return;
    const world = rendererRef.current, {gx, gz} = aqueductSelection;
    if (world && !world.projectSharedTile(gx, gz, aqueductDeck + 0.6)) world.focusGrid(gx, gz, 32, aqueductDeck + 0.6);
  }, [graphicsAttempt, showAqueductRing, aqueductSelection, aqueductDeck]);
  const showQuickBuildRing = Boolean(
    quickBuild &&
      !sheet &&
      !inspectorDetailOpen &&
      !guideModal &&
      !pixModal.open &&
      !placing &&
      !aqueductSelection &&
      !bulkSelectMode &&
      !pendingConfirm &&
      selectedIds.length === 0 &&
      !deletedAnchor,
  );
  const quickCategories = useMemo(
    () =>
      showQuickBuildRing && quickBuild && quickBuildMode === "adaptive"
        ? recommendQuickCategories(gameState, quickBuild.gx, quickBuild.gz, buildHabits, 6, quickMenuPrefs.smartFocus)
        : [],
    [showQuickBuildRing, quickBuild, quickBuildMode, gameState, buildHabits, quickMenuPrefs.smartFocus],
  );
  const quickElements = useMemo(
    () =>
      showQuickBuildRing && quickBuildMode === "adaptive" && quickBuild?.category
        ? recommendQuickElements(
            gameState,
            quickBuild.category,
            quickBuild.gx,
            quickBuild.gz,
            buildHabits,
            6,
            quickMenuPrefs.smartFocus,
          )
        : [],
    [showQuickBuildRing, quickBuildMode, quickBuild, gameState, buildHabits, quickMenuPrefs.smartFocus],
  );
  const quickInstantElements = useMemo(
    () =>
      showQuickBuildRing && quickBuild && quickBuildMode === "instant"
        ? recommendInstantQuickElements(
            gameState,
            quickBuild.gx,
            quickBuild.gz,
            buildHabits,
            6,
            quickMenuPrefs.smartFocus,
          )
        : [],
    [showQuickBuildRing, quickBuild, quickBuildMode, gameState, buildHabits, quickMenuPrefs.smartFocus],
  );
  const quickTreeElements = useMemo(
    () =>
      showQuickBuildRing && quickBuildMode === "tree" && quickBuild?.treeParentId && quickBuild?.treeSubId
        ? getDecisionTreeLeafElements(
            gameState,
            quickBuild.treeParentId,
            quickBuild.treeSubId,
            quickBuild.gx,
            quickBuild.gz,
          )
        : [],
    [showQuickBuildRing, quickBuildMode, quickBuild, gameState],
  );
  const showSelectionRing = showAqueductRing || Boolean(
    !showQuickBuildRing && !showAqueductContext &&
      !sheet &&
      !inspectorDetailOpen &&
      !guideModal &&
      !pixModal.open &&
      (pendingConfirm ||
        (!bulkSelectMode && !placing && (selectedIds.length > 1 || (selected && selectedDef) || deletedAnchor))),
  );
  const showInspector=!!(selected&&selectedDef&&inspectorDetailOpen&&!sheet&&!placing&&!bulkSelectMode&&!guideModal&&!pixModal.open);
  const ringOpen = Boolean(showQuickBuildRing || showSelectionRing);
  const hardHideChrome = Boolean(
    showInspector ||
      bulkSelectMode ||
      pendingNetworkStroke ||
      placing ||
      railSite ||
      examplesOpen ||
      savesModalOpen ||
      guideModal ||
      pixModal.open ||
      confirmResetOpen ||
      gameState.gameOver,
  );
  const inFocusMenu = Boolean(ringOpen || hardHideChrome);
  const hideChrome = hardHideChrome;
  const issues=alertIssues(gameState);
  const showAlert=!hideChrome&&!tutorialState&&!ringOpen&&!quickDrawerOpen&&!sheet&&issues.length>0;
  const repairNotice = uiToasts.find(toast => toast.id === "maintenance");
  const upgradeNotice = selected && uiToasts.find(toast => toast.id === "upgrade-" + selected.id);
  const selectionNotices = [showSelectionRing ? upgradeNotice : undefined, repairNotice].filter(notice => notice !== undefined);
  const gameToasts:UiToast[]=gameState.toasts.map(t=>({id:t.id,title:t.title,subtitle:t.subtitle,tone:t.kind==="stage"?"gold":t.kind==="raid"||t.kind==="alert"?"alert":"normal"}));
  const layerName=LAYERS.find(l=>l.id===activeHeatmap)?.label;
  const hoverBad=brush.kind!=="none"&&hoverInfo&&!hoverInfo.valid?hoverInfo.reason:undefined;
  const sheetProps={onClose:()=>openSheet(null)};
  const ringCanUndo = Boolean(
    (deletedAnchor && selectionUndo && selectionUndo.steps > 0) ||
      (selected && selectionUndo?.targetId === selected.id && selectionUndo.steps > 0),
  );
  const selectedHasNetwork = useMemo(
    () => selectedIds.some((id) => {
      const el = gameState.elements.find((e) => e.id === id);
      const d = el ? ELEMENT_BY_ID[el.defId] : undefined;
      return Boolean(d?.isRoadNetwork || d?.isRailNetwork);
    }),
    [selectedIds, gameState.elements],
  );
  const canManualEdit = sharedCanEdit && gameState.mode !== "idle" && gameState.mode !== "manager";
  const startBulkSelect = (initialFilter: BulkSelectFilter = "all", keepSelection = false, aqueductTiles: string[] = []) => {
    setAqueductSelection(null);
    setBulkAqueductKeys(aqueductTiles);
    setSheetState(null);
    setWorksTool(null);
    setPendingWorks(null);
    setPendingNetworkStroke(null);
    setQuickBuild(null);
    setQuickDrawerOpen(false);
    setBrush(idleBrush);
    setDeletedAnchor(null);
    setInspectorDetailOpen(false);
    setSelectionUndo(null);
    if (!keepSelection) setSelectedIds([]);
    setBulkFilter(initialFilter);
    setBulkSelectMode(true);
  };

  const aqueductEditable = !shared || shared.room?.role === "owner" || shared.room?.role === "builder";
  const lastEdit = useMemo(() => latestIslandEdit(gameState), [gameState.infrastructure?.undo.at(-1),
    gameState.constructionHistory?.at(-1), gameState.cityHistory?.at(-1)]);
  const canUndo = shared ? sharedCanEdit && Boolean(shared.room && shared.snapshot?.undoActor === shared.room.self) : Boolean(lastEdit);
  const aqueductUndoKeys = shared ? shared.snapshot?.undoAqueductTiles : lastEdit?.aqueductTiles;
  const setAqueductView = (view: AqueductView) => setAqueductSelection(current => current ? {...current, view} : null);
  const extendAqueduct = (key: string) => {
    if (!sharedCanEdit || !extensionEnds.some(end => end.key === key)) return;
    const endpoint = conduits?.[key];
    if (!endpoint) return;
    const [gx, gz] = key.split(",").map(Number);
    setAqueductActionReview(undefined);
    armAqueduct({...worksToolFor("aqueduct"), aqueductAnchor: {gx, gz}, style: endpoint.style,
      outlet: endpoint.outlet, upgradeLevel: gameState.mode === "god" ? endpoint.upgradeLevel : 1});
  };
  const aqueductControls: AqueductEditControls | undefined = showAqueductContext && aqueductSelection && aqueductInfo &&
    aqueductKeys?.length && blockedAqueductShift && aqueductLevelPlans ? {
      info: aqueductInfo,
      scope: aqueductSelection.scope,
      editable: aqueductEditable,
      busy: !sharedCanEdit,
      shiftBlocked: blockedAqueductShift,
      levels: aqueductLevelPlans,
      onScope: scope => setAqueductSelection(current => current && {...current, scope}),
      onShift: delta => editAqueduct({kind: "shift", delta}),
      onStyle: style => editAqueduct({kind: "style", style}),
      onLevel: delta => editAqueduct({kind: "level", delta}),
      onSetConnection: role => {
        if (aqueductSelection.view === "connections") setAqueductView("quick");
        openSelectedConnection(role, aqueductSelection);
      },
      canUndo: canUndo && aqueductKeys.some(key => aqueductUndoKeys?.includes(key)),
      onUndo: () => handleUndo("aqueduct"),
      onFit: canFitAqueduct ? fitAqueduct : undefined,
      onExtend: extensionEnds.length ? () => {
        if (extensionEnds.length === 1) extendAqueduct(extensionEnds[0].key);
        else setAqueductActionReview({kind: "extend", selection: aqueductSelection});
      } : undefined,
      onRemove: () => {
        if (aqueductFingerprint) setAqueductActionReview({kind: "remove", selection: aqueductSelection,
          fingerprint: aqueductFingerprint, tiles: aqueductKeys.length});
      },
      onBulkSelect: gameState.mode !== "idle" && gameState.mode !== "manager"
        ? () => startBulkSelect("aqueducts", false, aqueductKeys) : undefined,
    } : undefined;
  const aqueductRing = showAqueductRing && aqueductSelection && aqueductSelectionKey && aqueductControls
    ? aqueductQuickMenu(aqueductSelectionKey, aqueductSelection.view, aqueductControls, setAqueductView) : undefined;

  const canUndoTerrain = shared ? shared.snapshot?.undoActor === shared.room?.self && shared.snapshot?.undoKind==="terrain"
    : Boolean(gameState.infrastructure?.undo.length);
  const worksPanel=<>
    {returnLine&&<Button variant="quiet" small label={"← Back to "+returnLine.replace("line-","service #")} onClick={()=>openTransit()}/>}
    <InfrastructurePanel onUseMap={tool=>{
      if (tool.kind==="aqueduct") armAqueduct(tool);
      else { setWorksTool(tool); setSheetState(null); }
    }} state={gameState} mutate={editCity} selected={selected}
      onPreview={(tool,points)=>{
        if (!sharedCanEdit) return;
        if (tool.kind==="aqueduct") armAqueduct(tool);
        setPendingWorks({tool,points});
        setSheetState(null);
      }} inspectPoint={inspectPoint} tool={worksTool}
      canEdit={sharedCanEdit} canUndo={canUndoTerrain} onUndo={()=>undoWorks()}
      onFacilityEdit={(id,key,value)=>{
        const command = key==="heldStorage" ? {kind:"facility",id,key,value} as const
          : value !== undefined ? {kind:"facility",id,key,value} as const : null;
        if (command && !submitShared(command)) editCity(draft=>setFacilityControl(draft,id,key,value));
      }}
      onToolChange={t=>{setPendingWorks(null);setWorksTool(t);}} onClose={()=>openSheet(null)}/>
  </>;

  useEffect(()=>{
    const downloads=()=>openMore("downloads");
    window.addEventListener("pixel-open-downloads",downloads);
    return ()=>window.removeEventListener("pixel-open-downloads",downloads);
  },[openMore]);

  const activeTutorialStep = tutorialState ? TUTORIAL_FLOWS[tutorialState.mode][tutorialState.stepIndex] ?? null : null;
  const showTutorialOverlay = Boolean(
    tutorialState &&
      activeTutorialStep &&
      !guideModal &&
      !savesModalOpen &&
      !examplesOpen &&
      !confirmResetOpen &&
      !gameState.gameOver,
  );
  const showHud = !hideChrome && (!activeTutorialStep || activeTutorialStep.showHud);
  const openPixStudio = (tab?: PixTab) => {
    setSheetState(null);
    setQuickBuild(null);
    setQuickDrawerOpen(false);
    const defaultTab: PixTab = tab ?? (gameState.mode === "idle" || gameState.mode === "manager" ? "advise" : "element");
    setPixModal({ open: true, tab: defaultTab });
  };
  useEffect(()=>{
    const show=()=>openPixStudio();
    window.addEventListener("pixel-open-pix",show);
    return ()=>window.removeEventListener("pixel-open-pix",show);
  });

  const quickDrawerItems = useMemo(
    () =>
      recommendQuickDrawerActions(
        gameState,
        {
          quickBuildMode,
          quickMenuPrefs,
          bulkSelectMode,
          canManualEdit,
          simSpeed,
          activeHeatmap,
          autoSpin,
          canUndo,
        },
        quickDrawerHabits,
        7,
        quickDrawerPrefs,
      ),
    [
      gameState,
      quickBuildMode,
      quickMenuPrefs,
      bulkSelectMode,
      canManualEdit,
      simSpeed,
      activeHeatmap,
      autoSpin,
      canUndo,
      quickDrawerHabits,
      quickDrawerPrefs,
    ],
  );
  const handlePickQuickDrawerItem = useCallback(
    (item: QuickDrawerItem) => {
      trackDrawerAction(item.id, 1);
      switch (item.id) {
        case "bulk_select":
          if (bulkSelectMode) {
            stopBulkSelect();
            setSelectedIds([]);
          } else {
            startBulkSelect("all", false);
          }
          break;
        case "mode_smart":
          handleChangeQuickBuildMode("adaptive");
          break;
        case "mode_quick":
          handleChangeQuickBuildMode("instant");
          break;
        case "mode_exact":
          handleChangeQuickBuildMode("tree");
          break;
        case "mode_sculpt":
          handleChangeQuickBuildMode("sculpt");
          break;
        case "sim_speed": {
          const nextSpd = simSpeed === 0 ? 1 : simSpeed === 1 ? 2 : simSpeed === 2 ? 4 : 0;
          setSimSpeed(nextSpd);
          break;
        }
        case "undo":
          handleUndo();
          break;
        case "city_issues":
          openCity("issues");
          break;
        case "repair_all":
          handleMaintainAll();
          break;
        case "camera_recenter":
          rendererRef.current?.recentreCamera();
          break;
        case "camera_orbit":
          setAutoSpin((s) => !s);
          break;
        case "heatmap_power":
          setActiveHeatmap((h) => (h === "power" ? "none" : "power"));
          break;
        case "heatmap_water":
          setActiveHeatmap((h) => (h === "water" ? "none" : "water"));
          break;
        case "heatmap_safety":
          setActiveHeatmap((h) => (h === "police" ? "none" : "police"));
          break;
        case "heatmap_traffic":
          setActiveHeatmap((h) => (h === "traffic" ? "none" : "traffic"));
          break;
        case "public_works":
          openSheet("works");
          break;
        case "save_slots":
          setSheetState(null);
          setSlotError("");
          setSavesModalOpen(true);
          break;
        case "handbook":
          setSheetState(null);
          setGuideModal({ kind: "unified", atlasRoute: { tab: "course" } });
          break;
        case "pix_advise":
          openPixStudio("advise");
          break;
        case "quick_edit_order": {
          const curP = quickMenuPrefsRef.current;
          handleChangeQuickMenuPrefs({
            ...curP,
            quickEdit: {
              ...curP.quickEdit,
              orderMode: curP.quickEdit.orderMode === "adaptive" ? "fixed" : "adaptive",
            },
          });
          break;
        }
        case "after_place_qe": {
          const curP = quickMenuPrefsRef.current;
          handleChangeQuickMenuPrefs({
            ...curP,
            openQuickEditAfterPlace: !curP.openQuickEditAfterPlace,
          });
          break;
        }
        case "build_focus": {
          const curP = quickMenuPrefsRef.current;
          const order: SmartBuildFocus[] = ["balanced", "needs", "habits", "local"];
          const nextFocus = order[(order.indexOf(curP.smartFocus) + 1) % order.length];
          handleChangeQuickMenuPrefs({ ...curP, smartFocus: nextFocus });
          break;
        }
        case "weather_cycle": {
          const wOrder: WeatherKind[] = ["clear", "cloudy", "rain", "storm"];
          const curW = stateRef.current.weather;
          handleSetWeather(wOrder[(wOrder.indexOf(curW) + 1) % wOrder.length]);
          break;
        }
        case "day_night": {
          const hr = stateRef.current.timeOfDay;
          const currentlyNight = hr < 6 || hr >= 19;
          handleSetTimeOfDay(currentlyNight ? 12 : 22.5);
          break;
        }
        case "game_mode":
          openMore("mode");
          break;
        case "settings":
          openSettings();
          break;
      }
      if (!item.stayOpen) {
        setQuickDrawerOpen(false);
      }
    },
    [
      bulkSelectMode,
      handleChangeQuickBuildMode,
      handleChangeQuickMenuPrefs,
      handleMaintainAll,
      handleSetTimeOfDay,
      handleSetWeather,
      handleUndo,
      openCity,
      openMore,
      openSettings,
      openSheet,
      setSimSpeed,
      simSpeed,
      startBulkSelect,
      trackDrawerAction,
    ],
  );
  const autoVisibleNav: NavSheet[] | undefined = activeTutorialStep?.visibleNav
    ?? (gameState.mode === "idle" || gameState.mode === "manager" ? ["city", "more"]
      : shared?.room?.role === "visitor" ? ["works", "city", "more"] : undefined);

  const openSharedLobby = () => { setSheetState(null); setSavesModalOpen(false); setSharedLobbyOpen(true); };
  const sharedPoint: SharedPoint | null = selected ? { gx: selected.gx, gz: selected.gz } : inspectPoint ?? hoverInfo;

  const sharedMarkers: SharedMapMarker[] = [
    ...(showPlayerMarkers ? shared?.points.map(point => ({
      ...point, id: point.user + (point.ping ? "-ping" : "-cursor"),
      label: shared.room?.members.find(member => member.id === point.user)?.name ?? "Player",
    })) ?? [] : []),
    ...(shared?.room?.projects.filter(project => !project.completedAt).map(project => ({
      id: project.id, label: project.title, gx: project.gx, gz: project.gz, ping: true,
    })) ?? []),
  ];

  const activeSheetKey = showInspector && selected && selectedDef
    ? `inspector:${selected.id}`
    : sheet
      ? `sheet:${sheet}${sheet === "works" ? ":" + worksPage : sheet === "more" && morePage === "settings" ? ":settings" : ""}`
      : null;

  return (
    <EraPresentation.Provider value={{era: displayedEra, originalNames: gameState.showOriginalNames === true}}>
    <EraThumbnailContext.Provider value={displayedEra}>
    <main inert={graphicsPhase !== "ready"} className={"island-app relative h-screen w-screen overflow-hidden select-none bg-[#c2e9ff]"+(showAlert?" has-alert":"")+(inFocusMenu?" has-focus-menu":"")+(ringOpen?" is-ring-open":"")}>
      {graphicsAttempt && <canvas key={graphicsAttempt.id} ref={canvasRef}
        className="absolute inset-0 block h-full w-full cursor-crosshair touch-none" aria-label="Pixel Civilization 3D Voxel Island" />}
      {desktopControls && <DesktopControls close={() => setDesktopControls(false)} />}
      {sharedMarkers.length > 0 && <SharedIslandMarkers markers={sharedMarkers} renderer={rendererRef} />}
      {showHud && (
        <Hud
          state={gameState}
          speed={simSpeed}
          hiddenForRing={ringOpen}
          tutorialLimited={!!activeTutorialStep && !activeTutorialStep.visibleNav.includes("more")}
          onStat={(s) => {
            setQuickDrawerOpen(false);
            onHudStat(s);
          }}
          onOpenPix={() => openPixStudio()}
          onDesktopSettings={isWindowsDesktop() ? () => setDesktopControls(true) : undefined}
          quickDrawerOpen={quickDrawerOpen && !ringOpen}
          quickDrawerManual={quickDrawerPrefs.mode === "manual"}
          bulkSelectActive={bulkSelectMode}
          drawerItems={quickDrawerItems}
          onToggleQuickDrawer={() => {
            setQuickBuild(null);
            setQuickDrawerOpen((o) => !o);
          }}
          onPickDrawerItem={handlePickQuickDrawerItem}
          onCustomizeQuickDrawer={() => {
            setQuickDrawerOpen(false);
            setFocusQuickDrawerConfig((c) => c + 1);
            openSettings();
          }}
        />
      )}
      {shared && !hideChrome && !sheet && !ringOpen && <div className="pc-shared-control">
        <Button small label={shared.status === "live" ? (shared.pending ? "Saving…" : "Crew") : "Reconnect"}
          icon={<Users size={18} />} onClick={() => setSharedCrewOpen(true)} />
      </div>}
      {shared && sharedCrewOpen && <SharedIslandCrew connection={shared} regionEnabled={sharedNavigation.regionEnabled} point={sharedPoint}
        showPlayerMarkers={showPlayerMarkers} onTogglePlayerMarkers={() => setShowPlayerMarkers(value => !value)}
        onFocus={point => {
          rendererRef.current?.focusGrid(point.gx, point.gz, 33);
        }} onLeave={sharedNavigation.leave} onClose={() => setSharedCrewOpen(false)} />}
      {!hideChrome && !ringOpen && gameState.mode === "manager" && managerDecision && (
        <ManagerDecisionCard
          decision={managerDecision}
          lastAction={autoLastAction}
          onChoose={handleManagerChoice}
        />
      )}
      {showTutorialOverlay && tutorialState && activeTutorialStep && (
        <TutorialOverlay
          mode={tutorialState.mode}
          step={activeTutorialStep}
          stepIndex={tutorialState.stepIndex}
          totalSteps={TUTORIAL_FLOWS[tutorialState.mode].length}
          completedStep={tutorialState.completed}
          belowHud={showHud && !ringOpen}
          onNext={advanceTutorial}
          onExit={pauseTutorial}
        />
      )}
      {showAlert&&<AlertPill issues={issues} onOpen={()=>openCity("issues")}/>}
      {saveError || deviceNotice
        ? <p className="storage-notice" role="alert">{deviceNotice || "This island could not be saved. Keep the game open and check device storage."}</p>
        : !sharedMode && currentPlayer() && <IslandCloudNotice saveKey={activeSlotIndex === null ? islandSaveKey(gameState) : slotKey(activeSlotIndex)}/>}
      {!hideChrome && !ringOpen && gameState.activeAttack&&<div className="ui-banner" role="alert">
        <ShieldAlert size={18} aria-hidden="true"/>
        <span style={{flex:1}}>{gameState.activeAttack.units.length} enemies · {gameState.activeAttack.defenders.length} defenders
          {gameState.activeAttack.defenders.length?"":" · no defenders!"} · lost {gameState.activeAttack.buildingsDestroyed}</span>
        {gameState.mode==="god"&&<Button small label="Stop" onClick={handleClearAttack}/>}
      </div>}
      {!hideChrome && !ringOpen
        ? <Toasts items={[...uiToasts,...gameToasts]} onDismiss={dismissToast}/>
        : showAqueductRing
          ? <Toasts items={uiToasts.filter(toast => toast.id.startsWith("aqueduct-"))} onDismiss={dismissToast}/>
          : (showSelectionRing || showInspector) &&
          <Toasts items={selectionNotices} onDismiss={dismissToast}/>}

      {!hideChrome && !ringOpen && activeExample && !sheet && !showInspector && !placing &&
        <WorldGuide key={activeExample.id} world={activeExample} selected={gameState.exampleViewpoint} onVisit={visitViewpoint} onBrowse={openExamples} onRailYard={openRailYard}/>}
      {!hideChrome && !ringOpen && activeHeatmap!=="none"&&!sheet&&!placing&&!showInspector&&!activeExample&&<div className="ui-layer-chip">
        <button type="button" onClick={()=>openCity("layers")} aria-label={"Layer: "+layerName+". Open Layers"}><Layers size={16} aria-hidden="true"/>{layerName}</button>
        <IconButton variant="quiet" aria-label="Clear layer" icon={<X size={16}/>} onClick={()=>setActiveHeatmap("none")}/>
      </div>}

      {/* Context layer */}
      {brushDef&&<PlacementBar label="Placing" def={brushDef} title={eraElementName(brushDef.id,gameState.showOriginalNames ? "original" : displayedEra)+(maxPlacementLevel>1?" · Lv "+brush.level:"")}
        subtitle={(brushCost?"$"+brushCost.toLocaleString()+(linearBuild(brushDef)?" / tile":" each"):"Free")+(placeStats?.defId===brushDef.id?" · "+placeStats.count+" placed"+(placeStats.spent?" = $"+placeStats.spent.toLocaleString():""):"")}
        hint={
          linearBuild(brushDef)
            ? pendingNetworkStroke ? "Tap ✓ to build · Tap the map to cancel" : "Tap to place a tile · Drag to draw a route, then tap ✓"
            : hoverBad ?? (hintsLeft > 0
              ? cursorBehavior === "place"
                ? "Tap or drag to draw · 2-finger pan/zoom · Space+drag or Right-drag camera · × to exit"
                : "Tap map to place · 2-finger pan/zoom"
              : undefined)
        }
        hintBad={!!hoverBad && !linearBuild(brushDef)}>
        {!linearBuild(brushDef)&&<IconButton aria-label="Rotate 90° (R)" icon={<RotateCw size={18}/>} onClick={()=>setBrush(b=>({...b,rotation:(b.rotation+1)%4,faceManually:true}))}/>}
        {maxPlacementLevel>1&&<span className="ui-level" role="group" aria-label="Placement level">
          <IconButton variant="quiet" aria-label="Lower placement level" icon={<Minus size={16}/>} disabled={!!pendingNetworkStroke || brush.level<=1} onClick={()=>setBrush(b=>({...b,level:Math.max(1,b.level-1)}))}/>
          <span>Lv{brush.level}</span>
          <IconButton variant="quiet" aria-label="Raise placement level" icon={<Plus size={16}/>} disabled={!!pendingNetworkStroke || brush.level>=maxPlacementLevel} onClick={()=>setBrush(b=>({...b,level:Math.min(maxPlacementLevel,b.level+1)}))}/>
        </span>}
        <IconButton className="ui-place-exit" variant="primary" aria-label="Stop placing" icon={<X size={20}/>} onClick={()=>{setPendingNetworkStroke(null);setBrush(idleBrush);}}/>
      </PlacementBar>}
      {movingEl&&<PlacementBar label="Moving" def={ELEMENT_BY_ID[movingEl.defId]} title={"Moving "+ELEMENT_BY_ID[movingEl.defId].name} subtitle="Tap a free spot on the map" hint={hoverBad} hintBad={!!hoverBad}>
        <Button label="Cancel" onClick={()=>setBrush(idleBrush)}/>
      </PlacementBar>}
      {isOutdoorTool(worksTool) && !pendingWorks && !sheet && (
        <OutdoorBrushBar state={gameState} tool={worksTool} cost={sculptDrag?.cost??0} notice={sculptNotice}
          canUndo={canUndoTerrain} canRedo={shared ? shared.snapshot?.redoActor === shared.room?.self && shared.snapshot?.redoKind==="terrain" : canRedoInfrastructure(gameState)}
          onTool={kind=>armOutdoor(kind)} onWidth={radius=>armOutdoor(worksTool.kind,outdoorPlant,radius)}
          onPlant={plant=>armOutdoor("plant_brush",plant,worksTool.voxelRadius)}
          onUndo={()=>undoWorks()} onRedo={()=>undoWorks("redo")} onSculpt={()=>{armSculpt();setSculptNotice(undefined);}}
          onGrid={()=>handleSelectBrushDef(worksTool.kind==="trail_brush"?"trails":"paths")}
          onDone={()=>{setWorksTool(null);setSculptNotice(undefined);}}/>
      )}
      {worksTool?.live&&!isOutdoorTool(worksTool)&&!pendingWorks&&!sheet&&(
        <SculptBar state={gameState} kind={sculptKind} brush={sculptBrush} runningCost={sculptDrag?.cost??0}
          perTile={buildingCharges(gameState)?3+2*(worksTool.depth??1):0}
          canUndo={canUndoTerrain}
          canRedo={shared ? shared.snapshot?.redoActor === shared.room?.self && shared.snapshot?.redoKind==="terrain" : canRedoInfrastructure(gameState)} notice={sculptNotice}
          onKind={k=>armSculpt(k,sculptBrush)} onBrush={setBrushPart}
          onUndo={()=>undoWorks()}
          onRedo={()=>undoWorks("redo")}
          onDone={()=>{setWorksTool(null);setSculptNotice(undefined);}}
          onAdvanced={gameState.mode==="god"?()=>{setWorksTool(null);openWorks();}:undefined}
          onOutdoors={()=>armOutdoor("plant_brush")}
          onNotice={(text,bad)=>setSculptNotice({text,bad})}/>
      )}
      {aqueductSelection?.view === "details" && aqueductControls && (
        <AqueductCard key={aqueductSelectionKey} controls={aqueductControls}
          diagnostics={{
            detail: aqueductFlow?.detail,
            source: configuredConnection("intake", aqueductSelectionKey ? conduits?.[aqueductSelectionKey] : undefined, aqueductSelection) ?? aqueductFlow?.source,
            destination: configuredConnection("discharge", aqueductSelectionKey ? conduits?.[aqueductSelectionKey] : undefined, aqueductSelection) ?? aqueductFlow?.destination,
          }}
          onLocateSource={aqueductFlow?.sourceId ? ()=>locateAqueductEnd(aqueductFlow.sourceId!) : undefined}
          onLocateDestination={aqueductFlow?.destinationId ? ()=>locateAqueductEnd(aqueductFlow.destinationId!) : undefined}
          onBack={()=>setAqueductView("quick")}
          onClose={()=>setAqueductSelection(null)}/>
      )}
      {aqueductActionReview && aqueductActionReview.selection === aqueductSelection && aqueductActionReview.kind === "extend" && extensionEnds.length > 0 && (
        <AqueductExtensionDialog ends={extensionEnds} busy={!sharedCanEdit}
          preferred={extensionEnds.find(end => end.key === aqueductSelectionKey)?.key ?? extensionEnds[0].key}
          onExtend={extendAqueduct} onClose={() => setAqueductActionReview(undefined)} />
      )}
      {aqueductActionReview && aqueductActionReview.selection === aqueductSelection && aqueductActionReview.kind === "remove" && (
        <ConfirmDialog title="Remove aqueduct?" message={`Remove ${aqueductTiles(aqueductActionReview.tiles)} from this aqueduct?`} confirmLabel="Remove"
          onConfirm={() => {
            setAqueductActionReview(undefined);
            editAqueduct({kind: "remove"}, aqueductActionReview.fingerprint);
          }} onCancel={() => setAqueductActionReview(undefined)} />
      )}
      {worksTool?.kind==="aqueduct"&&!pendingWorks&&!sheet&&(
        <AqueductPlacement options={worksTool} onOptions={selectAqueductOptions} onExit={()=>setWorksTool(null)}
          extending={worksTool.aqueductAnchor ? `${worksTool.aqueductAnchor.gx}, ${worksTool.aqueductAnchor.gz}` : undefined}
          levelCosts={gameState.mode==="god" ? [0,0,0,0,0] : undefined}
          onWorks={()=>openSheet("works")}/>
      )}
      {worksTool&&worksTool.kind!=="aqueduct"&&!worksTool.live&&!pendingWorks&&!sheet&&(()=>{
        const isVoxelBrush = isVoxelSculptTool(worksTool);
        const radius = isVoxelBrush ? effectiveVoxelRadius(worksTool) : 0;
        const diam = radius * 2 + 1;
        const meters = (diam * VOXEL_PITCH).toFixed(2);
        const stepRadius = (dir: -1 | 1) => {
          const steps = [0, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32];
          const curIdx = steps.findIndex((s) => s >= radius);
          const idx = curIdx === -1 ? steps.length - 1 : curIdx;
          const next = steps[Math.max(0, Math.min(steps.length - 1, idx + dir))];
          setWorksTool((t) => (t ? { ...t, precision: "voxel", voxelRadius: next } : t));
        };
        const isTerrainFlip = worksTool.kind === "raise" || worksTool.kind === "lower" || worksTool.kind === "smooth";
        return (
          <PlacementBar
            label="Works"
            title={worksToolLabel(worksTool.kind)}
            subtitle={
              worksTool.kind === "bridge"
                ? "Drag from one bank to the other, then tap ✓"
                : isVoxelBrush
                  ? `${diam} vox (${meters}m) · Drag to sculpt · 2-finger pan/zoom`
                  : "Drag on the map · 2-finger or Space+drag to move camera"
            }
          >
            {isTerrainFlip && (
              <span className="ui-sculpt-quick" role="group" aria-label="Quick sculpt mode">
                <IconButton variant={worksTool.kind === "raise" ? "primary" : "quiet"} aria-label="Raise land" icon={<ArrowUp size={15} />} onClick={() => setWorksTool((t) => (t ? { ...t, kind: "raise", precision: "voxel" } : t))} />
                <IconButton variant={worksTool.kind === "lower" ? "primary" : "quiet"} aria-label="Lower land" icon={<ArrowDown size={15} />} onClick={() => setWorksTool((t) => (t ? { ...t, kind: "lower", precision: "voxel" } : t))} />
                <IconButton variant={worksTool.kind === "smooth" ? "primary" : "quiet"} aria-label="Smooth grade" icon={<Waves size={15} />} onClick={() => setWorksTool((t) => (t ? { ...t, kind: "smooth", precision: "voxel" } : t))} />
              </span>
            )}
            {isVoxelBrush && (
              <span className="ui-level" role="group" aria-label="Brush voxel size">
                <IconButton variant="quiet" aria-label="Smaller brush" icon={<Minus size={15} />} disabled={radius <= 0} onClick={() => stepRadius(-1)} />
                <span>{diam}v</span>
                <IconButton variant="quiet" aria-label="Larger brush" icon={<Plus size={15} />} disabled={radius >= 32} onClick={() => stepRadius(1)} />
              </span>
            )}
            <IconButton
              variant="quiet"
              aria-label="Undo last sculpt"
              icon={<Undo2 size={16} />}
              disabled={!gameState.infrastructure?.undo.length}
              onClick={() => undoWorks()}
            />
            <Button small label="Works" onClick={()=>openSheet("works")} />
            <IconButton variant="primary" aria-label="Done sculpting" icon={<Check size={20} />} onClick={() => setWorksTool(null)} />
          </PlacementBar>
        );
      })()}
      {pendingWorks&&worksPreview&&isBridgeConfirm&&(
        <p className={"ui-placebar-hint" + (worksPreview.valid ? "" : " is-bad")} role={worksPreview.valid ? "status" : "alert"}>
          {worksPreview.valid
            ? `Tap ✓ above the ${worksPreview.points.length}-tile bridge to build · Tap anywhere else to cancel`
            : `${worksPreview.reason} · Tap anywhere to cancel`}
        </p>
      )}
      {pendingAqueduct&&!aqueductPicker&&<AqueductConfirmation
        options={pendingAqueduct.tool} onOptions={selectAqueductOptions}
        onSetConnection={draftEnds?.length ? openDraftConnection : undefined}
        onApply={confirmAqueduct} onCancel={cancelAqueductDraft} passage={passagePreview}
        saving={Boolean(shared?.pending)}
        preview={{
          valid: pendingAqueduct.plan.valid&&sharedCanEdit&&sharedAqueductInSync&&!aqueductRoomLimit,
          reason: shared?.pending ? "Saving this edit…" : shared && shared.status!=="live" ? "Waiting to reconnect to this island."
            : !sharedCanEdit ? "Builder access is required." : !sharedAqueductInSync ? "Updating the island preview."
              : aqueductRoomLimit ? `Shared Islands supports up to ${MAX_SHARED_ROUTE_LENGTH} tiles per route. Build this one in sections.`
                : pendingAqueduct.plan.reason,
          note: aqueductReviewError ?? projectedAqueduct?.detail,
          cost: pendingAqueduct.plan.cost, total: pendingAqueduct.plan.points.length,
          newTiles: pendingAqueduct.plan.aqueduct?.newTiles ?? 0, existingTiles: pendingAqueduct.plan.aqueduct?.reusedTiles ?? 0,
          ...projectedAqueduct,
          source: pendingAqueduct.tool.aqueductIntake && pendingAqueduct.tool.aqueductIntake.setting !== "auto" && draftPoint(pendingAqueduct.tool.aqueductIntake.end)
            ? connectionLabel("intake", pendingAqueduct.tool.aqueductIntake.setting, draftPoint(pendingAqueduct.tool.aqueductIntake.end)!) : projectedAqueduct?.source,
          destination: pendingAqueduct.tool.aqueductDischarge && pendingAqueduct.tool.aqueductDischarge.setting !== "auto" && draftPoint(pendingAqueduct.tool.aqueductDischarge.end)
            ? connectionLabel("discharge", pendingAqueduct.tool.aqueductDischarge.setting, draftPoint(pendingAqueduct.tool.aqueductDischarge.end)!) : projectedAqueduct?.destination,
          levelCosts: gameState.mode==="god" ? [0,0,0,0,0] : undefined,
        }}/>}
      {aqueductPicker&&pickerPoint&&pickerKey&&<AqueductConnectionEditor
        role={aqueductPicker.role} options={pickerChoices} setting={aqueductPicker.setting}
        segment={aqueductPicker.context === "draft" ? aqueductPicker.end : pickerKey}
        segments={aqueductPicker.context === "draft" ? [{id:"start",label:"Draw start"},{id:"finish",label:"Draw finish"}]
          : [...new Map([pickerPoint, ...(aqueductSelection ? [aqueductSelection] : []), ...aqueductNetworkEnds].map(({gx, gz}) => {
              const id = `${gx},${gz}`;
              return [id, {id, label: `Segment · ${gx}, ${gz}`}];
            })).values()]}
        onSegment={id => {
          if (aqueductPicker.context === "draft") openDraftConnection(aqueductPicker.role, id === "start" ? "start" : "finish");
          else {
            const [gx,gz] = id.split(",").map(Number);
            openPlacedConnection(aqueductPicker.role, {gx,gz});
          }
        }}
        onChange={chooseConnection} renderer={rendererRef} onSave={saveAqueductConnection} onCancel={() => setAqueductPicker(undefined)}
        disabled={!sharedCanEdit||Boolean(shared?.pending)} changed={Boolean(aqueductPicker.changed &&
          (aqueductPicker.context === "draft" || !pickerPreview?.error))}
        error={aqueductPicker.error ?? pickerPreview?.error} preview={pickerPreview?.total ? {
          flowing: pickerPreview.flowing ?? 0, total: pickerPreview.total, detail: pickerPreview.detail,
        } : undefined} />}
      {pendingWorks&&worksPreview&&!isBridgeConfirm&&!pendingAqueduct&&<div className="ui-placebar is-works" role="toolbar" aria-label="Confirm works">
        <span className="ui-icard-body"><span className="ui-icard-title">{worksToolLabel(pendingWorks.tool.kind)} · {worksPreview.points.length} tiles</span>
          <span className={"ui-icard-sub"+(worksPreview.valid?"":" is-bad")}>{worksPreview.valid?(worksPreview.note?"$"+worksPreview.cost.toLocaleString()+" · "+worksPreview.note:"$"+worksPreview.cost.toLocaleString()+" · "+worksPreview.affected.length+" sites affected"):worksPreview.reason}</span></span>
        <Button label="Cancel" small onClick={()=>setPendingWorks(null)}/>
        <Button variant="primary" small label="Apply" disabled={!worksPreview.valid} onClick={()=>{const edit=pendingWorks;if(!submitShared({kind:"works",tool:edit.tool,points:edit.points}))editCity(st=>{const p=applyInfrastructureStroke(st,edit.tool,edit.points);if(!p.valid)pushToast(st,"alert","Public works",p.reason);});setPendingWorks(null);}}/>
        {worksPreview.valid&&passagePreview.length>0&&<small>{passagePreview.join(" ")}</small>}
      </div>}
      {pickLanding && <PlacementBar label="Ferry plan" title={pickLanding==="departure"?"Choose a departure":"Choose a stop"}
        subtitle="Tap a highlighted passenger landing.">
        <Button label="Cancel" onClick={()=>{setPickLanding(undefined);rendererRef.current?.setHighlightTiles([]);openTransit("harbor");}} />
      </PlacementBar>}
      {dispatchTarget&&<PlacementBar label="Send vessel" title="Choose a destination" subtitle="Tap the water where this vessel should sail">
        <Button label="Cancel" onClick={()=>{setDispatchTarget(undefined);openTransit("harbor");}}/>
      </PlacementBar>}

      {bulkSelectMode && brush.movingGroupIds && (
        <div className="ui-placebar ui-bulkbar" role="toolbar" aria-label="Bulk move">
          {brush.movingGroupIds ? (
            <>
              <p className="ui-bulk-hint" role="status">
                {brush.groupDestination
                  ? hoverInfo?.valid ? "Destination ready. Tap another tile to change it." : hoverInfo?.reason ?? "Checking destination…"
                  : "Tap a destination for the first selected item. Everything else keeps its spacing."}
              </p>
              <div className="ui-bulk-actions">
                <Button small label="Cancel" onClick={() => setBrush(idleBrush)} />
                <Button small variant="primary" label="Confirm move"
                  disabled={!brush.groupDestination || !hoverInfo?.valid ||
                    hoverInfo.gx !== brush.groupDestination[0] || hoverInfo.gz !== brush.groupDestination[1]}
                  onClick={confirmGroupMove} />
              </div>
            </>
          ) : null}
        </div>
      )}
      {bulkSelectMode && !brush.movingGroupIds && (
        <BulkBar state={gameState} selectedIds={selectedIds} filter={bulkFilter}
          hasNetwork={bulkAqueductActive ? bulkAqueductKeys.length > 0 : selectedHasNetwork}
          canUndo={bulkAqueductActive ? canUndoTerrain : Boolean(gameState.constructionHistory?.at(-1)?.label.startsWith("Bulk "))}
          aqueduct={bulkAqueductActive ? {
            count:bulkAqueductKeys.length,
            style:bulkAqueductKeys.every(key=>conduits?.[key]?.style === conduits?.[bulkAqueductKeys[0]]?.style) ? conduits?.[bulkAqueductKeys[0]]?.style : undefined,
            token:bulkAqueductFingerprint,
            disabled:!canManualEdit,
            edit:editBulkAqueduct,
          } : undefined}
          onFilter={filter=>{
            setBulkFilter(filter);
            if (filter === "aqueducts") setSelectedIds([]);
            if (filter === "roads" || filter === "buildings") setBulkAqueductKeys([]);
          }}
          onConnected={bulkAqueductActive ? selectConnectedAqueducts : handleSelectConnectedRoads}
          onSameKind={bulkAqueductActive ? ()=>setBulkAqueductKeys(Object.keys(conduits ?? {})) : handleSelectSameKind}
          onStyle={handleRestyleGroup} onUpgrade={handleUpgradeGroup} onMove={startGroupMove}
          onDelete={() => demolish(selectedIds)} onUndo={bulkAqueductActive ? ()=>undoWorks() : ()=>handleUndo("building")}
          onClear={() => {setSelectedIds([]);setBulkAqueductKeys([]);}}
          onDone={() => {stopBulkSelect();setSelectedIds([]);}}/>
      )}

      {showQuickBuildRing && quickBuild && (
        <QuickBuildRing
          mode={quickBuildMode}
          state={gameState}
          tileKey={`${quickBuild.gx},${quickBuild.gz}`}
          selectedCategory={quickBuild.category}
          categories={quickCategories}
          elements={quickElements}
          instantElements={quickInstantElements}
          treeParentId={quickBuild.treeParentId}
          treeSubId={quickBuild.treeSubId}
          treeElements={quickTreeElements}
          exactParentOrder={quickMenuPrefs.exactParentOrder}
          quickSculptPrefs={quickMenuPrefs.quickSculpt}
          canUndoSculpt={shared ? shared.snapshot?.undoActor === shared.room?.self : Boolean(gameState.infrastructure?.undo.length)}
          onPickSculptTool={(toolId: QuickSculptToolId) => {
            const qs = quickMenuPrefsRef.current.quickSculpt;
            const base = defaultSculptTool(toolId);
            const configured: InfrastructureTool = isVoxelSculptTool(base)
              ? {
                  ...base,
                  precision: "voxel",
                  voxelRadius: qs.voxelRadius,
                  strength: qs.strength,
                  ...(toolId === "paint" || toolId === "peninsula" ? { material: qs.paintMaterial } : {}),
                }
              : base;
            const nextPrefs = recordQuickSculptUse(quickMenuPrefsRef.current, toolId);
            handleChangeQuickMenuPrefs(nextPrefs);
            if (isLandKind(toolId)) {
              // Land and water tools arm the live brush; shapes that stamp drop one here first.
              const { gx, gz } = quickBuild;
              setQuickBuild(null);
              armSculpt(toolId, sculptBrush);
              if (landTool(toolId)?.stamp && !sculptLockStage(stateRef.current, toolId, sculptBrush)) {
                const tool = landToolFor(toolId, sculptBrush);
                const vx = gx * VOXELS_PER_TILE + 8, vz = gz * VOXELS_PER_TILE + 8;
                const dabs = [{ path: [{ vx, vz }], dt: 0.1 }];
                if (!submitShared({ kind: "live-sculpt", tool, dabs })) editCity((st) => {
                  const session = beginSculpt(st, tool, vx, vz);
                  if ("reason" in session) return;
                  dabSculpt(st, session, [{ vx, vz }], 0.1);
                  if (session.stopped) pushToast(st, "alert", "Sculpt", session.stopped);
                  else if (commitSculpt(st, session) < 0 && session.commitError) pushToast(st, "alert", "Sculpt", session.commitError);
                });
              }
              setSculptNotice({ text: landTool(toolId)?.hint ?? "" });
              return;
            }
            if (toolId === "bridge" || qs.tapBehavior === "arm_brush") {
              setWorksTool(configured);
              setQuickBuild(null);
              return;
            }
            const vx = quickBuild.gx * VOXELS_PER_TILE + 8;
            const vz = quickBuild.gz * VOXELS_PER_TILE + 8;
            const points = [{ gx: quickBuild.gx, gz: quickBuild.gz, vx, vz }];
            if (!submitShared({ kind: "works", tool: configured, points })) editCity((st) => {
              const res = applyInfrastructureStroke(st, configured, points);
              if (!res.valid && res.reason) {
                pushToast(st, "alert", "Quick Sculpt", res.reason);
              }
            });
            if (qs.tapBehavior === "stamp_and_brush") {
              setWorksTool(configured);
              setQuickBuild(null);
            }
          }}
          sculptBrushLabel={BRUSH_SIZES.find((b) => b.id === sculptBrush.size)?.metres}
          onCycleSculptRadius={() => {
            const sizes = BRUSH_SIZES.filter((b) => b.id !== "fine");
            const idx = sizes.findIndex((b) => b.id === sculptBrush.size);
            setBrushPart({ size: sizes[(idx + 1) % sizes.length].id });
          }}
          onUndoSculpt={()=>undoWorks()}
          onCustomizeQuickSculpt={() => {
            setQuickBuild(null);
            setFocusQuickSculptConfig((c) => c + 1);
            openSettings();
          }}
          onSubscribeProjection={subscribeRingProjection}
          onPickCategory={(cat) =>
            setQuickBuild({ gx: quickBuild.gx, gz: quickBuild.gz, category: cat, treeParentId: null, treeSubId: null })
          }
          onPickTreeParent={(parentId) =>
            setQuickBuild({ gx: quickBuild.gx, gz: quickBuild.gz, category: null, treeParentId: parentId, treeSubId: null })
          }
          onPickTreeSub={(subId) =>
            setQuickBuild({
              gx: quickBuild.gx,
              gz: quickBuild.gz,
              category: null,
              treeParentId: quickBuild.treeParentId,
              treeSubId: subId,
            })
          }
          onPickElement={handleQuickBuildPlace}
          onBack={() =>
            setQuickBuild((prev) => {
              if (!prev) return null;
              if (quickBuildMode === "tree") {
                if (prev.treeSubId) return { ...prev, treeSubId: null };
                if (prev.treeParentId) return { ...prev, treeParentId: null, treeSubId: null };
                return null;
              }
              return prev.category ? { ...prev, category: null } : null;
            })
          }
          onClose={() => setQuickBuild(null)}
        />
      )}

      {showSelectionRing && (
        <SelectionRing
          state={gameState}
          el={selected}
          def={selectedDef}
          deletedName={deletedAnchor?.name}
          pendingConfirm={pendingConfirm}
          contextualMenu={aqueductRing}
          bulkCount={selectedIds.length}
          bulkActive={bulkSelectMode}
          canUndo={ringCanUndo}
          quickEditPrefs={quickMenuPrefs.quickEdit}
          onTrackQuickEditAction={handleTrackQuickEditAction}
          onSubscribeProjection={subscribeRingProjection}
          onUpgrade={() => {
            if (!selected) return;
            handleUpgradeSelected(selected.id);
          }}
          onDemolish={() => {
            if (selected) demolish([selected.id]);
          }}
          onBulkDemolish={() => {
            if (selectedIds.length > 0) demolish(selectedIds);
          }}
          onStartBulkSelect={
            canManualEdit
              ? () => {
                  const defaultFilter: BulkSelectFilter = selectedDef?.isRoadNetwork ? "roads" : "all";
                  startBulkSelect(defaultFilter, true);
                }
              : undefined
          }
          onChristmas={decorateSelected}
          onVariant={() => {
            if (selected) handleGodMutateSelected(selected.id, { variant: "next" });
          }}
          onMove={() => {
            if (selected) setBrush((b) => ({ ...b, kind: "move", movingElementId: selected.id, defId: undefined }));
          }}
          onRotate={() => {
            if (selected) rotateSelected(selected.id);
          }}
          onMaintain={() => {
            if (selected) handleMaintainSelected(selected.id);
          }}
          onRailOps={() => {
            if (selected) setRailSite(selected.id);
          }}
          onUndo={handleRingUndo}
          onOpenDetails={() => { setInspectorHeight("peek"); setInspectorDetailOpen(true); notifyTutorial("open_inspector"); }}
        />
      )}

      <AnimatedSheetHost activeKey={activeSheetKey} navigationPanel={showInspector ? undefined : sheet ?? undefined}>
        {showInspector&&selected&&selectedDef ? (
          <InspectorSheet key={selected.id} state={gameState} el={selected} def={selectedDef}
            height={inspectorHeight} onHeight={setInspectorHeight} onClose={()=>setInspectorDetailOpen(false)}
            upgradeIssue={upgradeNotice?.subtitle}
            onUpgrade={()=>handleUpgradeSelected(selected.id)}
            onLevelDown={()=>handleGodMutateSelected(selected.id,{level:Math.max(1,selected.level-1)})}
            onMove={()=>{setInspectorDetailOpen(false);setBrush(b=>({...b,kind:"move",movingElementId:selected.id,defId:undefined}));}}
            onChristmas={decorateSelected} onRotate={()=>rotateSelected(selected.id)} onVariant={variant=>handleGodMutateSelected(selected.id,{variant:variant ?? "next"})}
            onMaintain={()=>handleMaintainSelected(selected.id)} onDemolish={()=>demolish([selected.id])}
            onRailOps={()=>setRailSite(selected.id)}
            onRegradeRoad={canManualEdit && !selected.roadGrade && isGradeRoad(gameState, selected) ? () => regradeRoad(selected.id) : undefined}
            onConvertWall={canManualEdit && selected.defId==="great_wall"&&!selected.wallSegment ? ()=>{
              const preview=previewWallConversion(stateRef.current,selected.id);
              if(preview){
                rendererRef.current?.focusGrid(selected.gx+(selected.spanX-1)/2,selected.gz+(selected.spanZ-1)/2,33);
                setWallReview(preview);
              }else showToast({id:"wall-fit",title:"A wall route cannot fit here",subtitle:"Leave room on the ridge for the wall sections."});
            } : undefined}
            onSelectWallRun={canManualEdit && selected.wallSegment ? () => {
              const state=stateRef.current;
              const run=greatWallRun(selected,buildOccupancyMap(state.elements),state);
              if (run.length<2) {
                showToast({id:"wall-run",title:"One wall section here"});
                return;
              }
              startBulkSelect("all",true);
              setSelectedIds(run.map(wall=>wall.id));
            } : undefined}
            onFitTerrain={canManualEdit && !selected.landformGround && isLandformElement(selected.defId)
              ? () => reviewLandform(selected) : undefined}
            onFieldGuide={()=>setGuideModal({kind:"field_guide",elementId:selectedDef.id,level:selected.level,variant:catalogBridgeStyle(gameState, selected)+1})}
            onFix={openFix} onShowLayer={showLayer}
            links={<Connections s={gameState} el={selected} change={editCity} go={t=>t==="transit"?openTransit():t==="works"?(setInspectPoint({gx:selected.gx,gz:selected.gz}),openWorks(true)):undefined}/>}
            info={<CityEconomyPanel state={gameState} mutate={editCity} selected={selected} onFocus={focusSite} initialPanel="site" compactSite/>}/>
        ) : sheet==="build" ? (
          <BuildSheet key={buildOpening} {...sheetProps} state={gameState} brush={brush} cat={buildCat} onCat={setBuildCat}
            fix={buildFix} onClearFix={()=>setBuildFix(undefined)}
            onPick={id=>id==="paths"||id==="trails"?armOutdoor(id==="trails"?"trail_brush":"path_brush"):handleSelectBrushDef(id)}
            onBrush={()=>armOutdoor("plant_brush")}/>
        ) : sheet==="city" ? (
          <CitySheet {...sheetProps}
            height={cityTab === "layers" ? (activeHeatmap === "none" ? "half" : "content") : "viewport"}
            state={gameState} tab={cityTab} onTab={selectCityTab}
            layers={<LayersContent state={gameState} active={activeHeatmap} onSelect={selectLayer} onFix={openFix}/>}
            mutate={editCity} selected={selected} onFocus={id=>{openSheet(null);focusSite(id);}}
            onLocateUnconnected={locateUnconnected} onFix={openFix} onShowLayer={showLayer} onShowPanel={showPanel} onMaintainAll={()=>{trackDrawerAction("repair_all",0.5);handleMaintainAll();}}
            idleActivity={gameState.mode === "idle" ? autoLastAction : undefined}/>
        ) : sheet==="works" && worksPage === "transit" ? (
          <BottomSheet id="sheet-transit" title="Transit" height="content" scrollKey={transitTab} onBack={closeWorksPage}
            headerLead={<IconButton variant="quiet" aria-label="Back to Works" icon={<ChevronLeft size={18} />} onClick={closeWorksPage} />}
            onClose={sheetProps.onClose} closeLabel="Close Transit">
            <TransitContent state={gameState} mutate={editCity} selected={selected} tab={transitTab} onTab={setTransitTab}
              sharedEdit={sharedMode ? submitShared : undefined} onBuild={canManualEdit ? handleSelectBrushDef : undefined}
              onFocus={id=>{openSheet(null);focusSite(id);}}
              onPickDestination={id=>{setDispatchTarget(id);setSheetState(null);}}
              ferryDraft={transitTab==="harbor"?ferryDraft:undefined}
              onCloseFerryPlan={()=>setFerryDraft(undefined)}
              onPickLanding={(draft,role)=>{
                setFerryDraft(draft);setPickLanding(role);setSheetState(null);
                const sites=stateRef.current.elements.filter(e=>passengerPorts.has(e.defId));
                requestAnimationFrame(()=>rendererRef.current?.setHighlightTiles(sites.flatMap(e=>
                  Array.from({length:e.spanX*e.spanZ},(_,n)=>(e.gx+n%e.spanX)+","+(e.gz+Math.floor(n/e.spanX))))));
              }}
              onShowFerryRoute={(route,blocked)=>rendererRef.current?.setWaterRoutePreview(route,blocked)}
              onFollow={id=>{
                if (rendererRef.current) rendererRef.current.followService(id);
                else {
                  setFollowedService(id);
                  if (id) setSheetState(null);
                }
              }}
              following={followedService} focusLine={returnLine}
              onGrid={(x,z,line)=>{setReturnLine(line);setInspectPoint({gx:x,gz:z});rendererRef.current?.focusGrid(x,z);setSelectedIds([]);openWorks();}}
              onRailOps={id=>setRailSite(id)}/>
          </BottomSheet>
        ) : sheet==="works" ? (
          <BottomSheet id="sheet-works" title="Works" subtitle={worksPage === "engineering" ? "Land & water" : undefined}
            height={worksPage === "engineering" ? "half" : "content"}
            headerLead={worksPage === "engineering" && <IconButton variant="quiet" aria-label="Back to Works"
              icon={<ChevronLeft size={18} />} onClick={closeWorksPage} />}
            onBack={worksPage === "engineering" ? closeWorksPage : undefined}
            onClose={sheetProps.onClose} closeLabel="Close Works">
            {worksPage === "engineering" ? <div className="ui-works-embedded">{worksPanel}</div> : (
              <div>
                <WorksCatalog state={gameState} onTransit={()=>{setReturnLine(undefined);openTransit();}} onPick={kind=>{
                  if (!canManualEdit) return;
                  if (kind === "aqueduct") armAqueduct();
                  else { openSheet(null); setWorksTool(worksToolFor(kind)); }
                }}/>
              </div>
            )}
          </BottomSheet>
        ) : sheet==="more" && morePage==="settings" ? (
          <SettingsSheet {...sheetProps} height="content" state={gameState}
            onBack={() => setMorePage(null)}
            headerLead={
              <IconButton
                variant="quiet"
                aria-label="Back to More"
                icon={<ChevronLeft size={18} />}
                onClick={() => setMorePage(null)}
              />
            }
            canUndo={canUndo} onUndo={()=>{trackDrawerAction("undo",0.5);handleUndo();}}
            cursorBehavior={cursorBehavior} onCursorBehavior={handleChangeCursorBehavior}
            selectionFilter={selectionFilter} onSelectionFilter={setSelectionFilter}
            quickBuildMode={quickBuildMode} onQuickBuildMode={(m)=>{trackDrawerAction(m==="adaptive"?"mode_smart":m==="instant"?"mode_quick":m==="sculpt"?"mode_sculpt":"mode_exact",0.5);handleChangeQuickBuildMode(m);}}
            quickMenuPrefs={quickMenuPrefs} onQuickMenuPrefs={handleChangeQuickMenuPrefs}
            quickDrawerPrefs={quickDrawerPrefs} onQuickDrawerPrefs={handleChangeQuickDrawerPrefs}
            focusQuickDrawerConfig={focusQuickDrawerConfig}
            focusQuickSculptConfig={focusQuickSculptConfig}
            learnedBuildsCount={Object.values(buildHabits.elementCounts).reduce((a, b) => a + b, 0) + quickDrawerHabits.totalUses}
            onResetBuildHabits={handleResetBuildHabits}
            simSpeed={simSpeed} onSimSpeed={(v)=>{trackDrawerAction("sim_speed",0.5);setSimSpeed(v);}}
            savedEra={savedEra} onClosePeriod={()=>setPreviewEra(null)}
            periodPicker={<PeriodPicker stage={gameState.currentStage} saved={savedEra} selected={requestedEra} locked={!gameState.exampleWorldId && !islandProductAvailable(productForEra(requestedEra))} ready={eraReady} error={eraError}
              originalNames={gameState.showOriginalNames === true} onSelect={value=>{setEraError("");setPreviewEra(value);}}
              onApply={() => {
                if (!sharedCanManage || !eraReady || (!gameState.exampleWorldId && !gate(productForEra(requestedEra)))) return;
                if (!submitShared({ kind: "era", era: requestedEra })) commitState(draft => { draft.appearanceEra = requestedEra; }, "Change island era");
                setPreviewEra(null);
              }}
              onOriginalNames={value => commitState(draft => { draft.showOriginalNames = value; }, "Change element names")}/>}
            tutorialMode={tutorialState?.mode ?? null} onStartTutorial={handleStartTutorial} onStopTutorial={()=>stopTutorial(false)}/>
        ) : sheet==="more" ? (
          <MoreSheet onShop={()=>setShop("")} {...sheetProps} saveNow={()=>saveActiveMode(stateRef.current)} state={gameState} page={morePage} onPage={setMorePage} savedCount={savedCount} slotCount={saveSlots.length}
            onSharedIslands={sharedNavigation.enabled && !sharedMode ? openSharedLobby : undefined}
            onSaves={()=>{if (sharedMode) { setSharedCrewOpen(true); return; } trackDrawerAction("save_slots",0.5);setSheetState(null);setSlotError("");setSaveSlots(loadSaveSlots());setSavesModalOpen(true);}} onExamples={openExamples}
            onOpenHandbook={()=>{trackDrawerAction("handbook",0.5);openSheet(null);setGuideModal({kind:"unified",atlasRoute:{tab:"course"}});}}
            onOpenPixBuilder={()=>{trackDrawerAction("pix_advise",0.5);openPixStudio();}}
            onChangeMode={m=>{trackDrawerAction("game_mode",0.5);stopTutorial(false);if(handleSwitchMode(m))openSheet(null);}} onCopyIsland={()=>{stopTutorial(false);copyIsland();}}
            onReset={()=>setConfirmResetOpen(true)}
            tutorialMode={tutorialState?.mode ?? null} onStartTutorial={handleStartTutorial} onResumeTutorial={handleResumeTutorial}
            viewTabs={<ViewEnvTabs activeTab={viewEnvTab} onChangeTab={setViewEnvTab}/>}
            view={<ViewEnvPanel activeTab={viewEnvTab} state={gameState} cameraMode={cameraMode} autoSpin={autoSpin} attackSeverity={attackSeverity}
              onChangeCameraMode={m=>{setCameraMode(m);rendererRef.current?.setCameraMode(m);}}
              onSpinLeft={()=>rendererRef.current?.rotateCameraBy(-Math.PI/4)} onSpinRight={()=>rendererRef.current?.rotateCameraBy(Math.PI/4)}
              onToggleAutoSpin={()=>{trackDrawerAction("camera_orbit",0.5);setAutoSpin(s=>!s);}} onZoomIn={()=>rendererRef.current?.zoomBy(0.76)} onZoomOut={()=>rendererRef.current?.zoomBy(1.3)}
              onRecentre={()=>{trackDrawerAction("camera_recenter",0.5);rendererRef.current?.recentreCamera();}} onSetTimeOfDay={handleSetTimeOfDay} onToggleTimeLocked={handleToggleTimeLocked}
              onSetWeather={handleSetWeather} onToggleWeatherLocked={handleToggleWeatherLocked} onSetWeatherIntensity={handleSetWeatherIntensity}
              onSetWindSpeed={handleSetWindSpeed} onTriggerLightning={handleTriggerLightning} onChangeAttackSeverity={setAttackSeverity}
              onLaunchAttack={handleLaunchAttack} onClearAttack={handleClearAttack} onToggleGodCrime={handleToggleGodCrime} onTriggerCrime={handleTriggerCrime}/>}
            godTools={gameState.mode==="god"&&<GodControls s={gameState} el={selected} change={editCity}
              onStep={()=>{simulationWorkerRef.current?.flush();setSimSpeed(0);commitState(s=>{stepSimulation(s,1,true);recomputeConnectivityAndMetrics(s);});rendererRef.current?.advanceStreetTraffic(1);}}
              onSave={()=>{if(snapshot(stateRef.current))showToast({id:"snap",title:"Snapshot saved",subtitle:"Restore it from God tools at any time."});}}
              canRestore={hasSnapshot} onRestore={()=>{try{const raw=readPlayerItem("pixel_civ_lab_snapshot");if(raw)activateSandbox(cloneGameStateSnapshot(JSON.parse(raw)));}catch{showToast({id:"snap",title:"Unable to restore snapshot",subtitle:"The saved data could not be opened.",tone:"alert"});}}}
              onDistrict={()=>{const current=islandAfterEdits();const district=createCanalDistrict();if(saveActiveMode(current)&&snapshot(current.exampleWorldId?loadModeState("god"):current)){activateSandbox(district);openTransit();rendererRef.current?.focusGrid(0,-1,74);}}}/>}/>
        ) : null}
      </AnimatedSheetHost>

      {!hideChrome && <BottomNav active={worksTool?.live?"sculpt":sheet} onToggle={id=>id==="sculpt"?openSculpt():id==="city"?toggleCityHome():openSheet(id,true)} badges={{city:issues.length}}
        visibleIds={autoVisibleNav} highlightId={activeTutorialStep?.highlightNav} hidden={ringOpen}
        idle={gameState.mode === "idle" ? {
          following: followGrowth, paused: idlePaused,
          onFollow: () => {
            if (followGrowth) rendererRef.current?.stopWatchingConstruction();
            setFollowGrowth(value => !value);
          },
          onPause: () => setIdlePaused(value => !value),
        } : undefined}/>}

      {railSite && gameState.elements.some(e=>e.id===railSite) && <RailOperations state={gameState} selected={gameState.elements.find(e=>e.id===railSite)!} change={editCity} sharedEdit={sharedMode ? submitShared : undefined}
        onClose={()=>setRailSite(undefined)} onFocus={e=>{setRailSite(undefined);setSheetState(null);focusSite(e.id);}}
        onTrack={e=>{setRailSite(undefined);rendererRef.current?.focusElement(e.id);handleSelectBrushDef("train_tracks");}}/>}
      {examplesOpen && <ExampleIslands current={gameState.exampleWorldId} currentMode={gameState.mode === "real" ? "real" : "god"} onOpen={visitExample} onClose={()=>setExamplesOpen(false)}
        error={saveError} onReturn={()=>{if(handleSwitchMode(stateRef.current.exampleReturnMode ?? "god"))setExamplesOpen(false);}}/>}
      {sharedLobbyOpen && <SharedIslandsLobby current={gameState} saves={saveSlots}
        onDismiss={() => setSharedLobbyOpen(false)} onOpen={route => {
          if (!saveActiveMode(stateRef.current)) return;
          setSharedLobbyOpen(false);
          sharedNavigation.open(route);
        }}
        onSignIn={() => { setSharedLobbyOpen(false); openMore("account"); }} />}
      <SaveSlotsModal onShop={setShop} onSharedIslands={sharedNavigation.enabled ? openSharedLobby : undefined} open={savesModalOpen && !sharedMode} slots={saveSlots} activeSlotIndex={activeSlotIndex} currentState={gameState} saveKey={islandSaveKey(gameState)} deviceError={deviceNotice || (saveError ? "Could not save to this device." : "")}
        onClose={() => setSavesModalOpen(false)} onAddSlot={handleAddSaveSlot} onSaveToSlot={handleSaveToSlot} onLoadSlot={handleLoadSlot} error={slotError}
        onRenameSlot={handleRenameSlot} onDeleteSlot={handleDeleteSlot}
        linkedWorlds={linkedWorlds} onImportWorld={handleImportWorld} onExportWorld={handleExportWorld}/>
      {guideModal && <GuideModal currentEra={savedEra} showOriginalNames={gameState.showOriginalNames === true} modal={guideModal} currentMode={gameState.mode} onChange={setGuideModal} onClose={() => setGuideModal(null)}
        onPlayWorld={visitExample}/>}
      {pixModal.open && (
        <PixBuilderModal
          state={gameState}
          initialTab={pixModal.tab}
          onClose={() => setPixModal((p) => ({ ...p, open: false }))}
          onPickElementToPlace={(defId) => {
            setBuildCat("custom");
            handleSelectBrushDef(defId);
          }}
          onApplyWorldPlan={(plan: PixWorldPlan): PixWorldApplyResult => {
            let result: PixWorldApplyResult = {
              terrainOpsApplied: 0,
              roadsPlaced: 0,
              buildingsPlaced: 0,
              skipped: [],
              terrainDirty: false,
            };
            commitState((draft) => {
              result = applyPixWorldPlan(draft, plan);
            });
            showToast({
              id: "pix-world",
              title: "PixBuilder applied",
              subtitle: `${result.terrainOpsApplied} terrain ops · ${result.roadsPlaced} roads · ${result.buildingsPlaced} buildings`,
              tone: "gold",
            });
            return result;
          }}
          onUndoWorld={()=>handleUndo()}
          onOpenLayer={(layer) => showLayer(layer)}
          onFocusGrid={(gx, gz) => rendererRef.current?.focusGrid(gx, gz, 46)}
        />
      )}
      {wallReview && <GameDialog label="Fit wall to ridge" onDismiss={()=>setWallReview(undefined)}
        className="island-modal terrain-fit fixed inset-0 z-50 flex items-end justify-center">
        <div className="ui-confirm">
          <h3>Fit wall to ridge</h3>
          <p>{wallReview.plan.points.length} linked sections follow the highlighted ground. The wall keeps its level and style.</p>
          <div className="ui-actions">
            <Button label="Cancel" onClick={()=>setWallReview(undefined)} data-dialog-focus />
            <Button label="Fit wall" variant="primary" onClick={()=>{
              const {site,expected}=wallReview;
              setWallReview(undefined);
              if (!submitShared({kind:"convert-wall",id:site.id,expected})) {
                commitBuildingEdit("Fit wall to ridge",draft=>{
                  if(!convertLegacyWall(draft,site.id,expected))showToast({id:"wall-fit",title:"The wall has changed",tone:"alert"});
                });
              }
            }} />
          </div>
        </div>
      </GameDialog>}
      {landformReview && <GameDialog label="Fit terrain to level" onDismiss={() => setLandformReview(undefined)}
        className="island-modal terrain-fit fixed inset-0 z-50 flex items-end justify-center">
        <div className="ui-confirm">
          <h3>Fit terrain to level</h3>
          <p>Previewing the bed and banks across {landformReview.fit.tiles.length} map tiles. Existing Sculpt edits and buildings keep their ground.</p>
          <div className="ui-actions">
            <Button label="Cancel" onClick={() => setLandformReview(undefined)} data-dialog-focus />
            <Button label="Fit terrain" variant="primary" onClick={confirmLandformFit} />
          </div>
        </div>
      </GameDialog>}
      {confirmResetOpen&&<ConfirmDialog title={"Reset "+(MODE_TUTORIAL_LABELS[gameState.mode] ?? gameState.mode)+" island?"}
        message="This clears every placed element on this mode's island. Other modes and your save slots stay as they are."
        confirmLabel="Reset island" onCancel={()=>setConfirmResetOpen(false)} onConfirm={handleResetCurrentIsland}/>}

      {gameState.gameOver && (
        <GameDialog label="Civilization collapsed" className="island-modal fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 p-4">
          <div className="ui-confirm" style={{textAlign:"center"}}>
            <AlertOctagon size={36} color="var(--ui-bad)" style={{margin:"0 auto"}} aria-hidden="true"/>
            <h3>Civilization collapsed</h3>
            <p>{gameState.gameOverReason}</p>
            <div className="ui-actions" style={{justifyContent:"center"}}>
              <Button label="Switch to Real mode" onClick={() => handleSwitchMode("real")}/>
              <Button variant="primary" icon={<RotateCcw size={18}/>} label="Start over" onClick={handleResetCurrentIsland}/>
            </div>
          </div>
        </GameDialog>
      )}
      {shop!==null && <IslandShop initial={shop} onClose={()=>setShop(null)} saveNow={()=>saveActiveMode(stateRef.current)}/>}
    </main>
    {graphicsPhase !== "ready" && <GraphicsRecovery phase={graphicsPhase} onReload={reloadGraphics}
      detail={shared?.pending && graphicsPhase === "failed" ? "Waiting for the shared island to confirm your last edit." : graphicsDetail}
      reloadDisabled={Boolean(shared?.pending)} reloading={graphicsReloading} />}
    </EraThumbnailContext.Provider>
    </EraPresentation.Provider>
  );
};
