import { useEffect, useMemo, useRef } from "react";
import { Box, Minus, Plus } from "lucide-react";
import { Button, IconButton } from "./ui";
import { ELEMENT_BY_ID } from "../game/catalog";
import { GRID_MIN, GRID_MAX, withinMap } from "../game/mapBounds";
import { MapTerrainRaster } from "../game/mapTerrainRaster";
import { visualFootprint } from "../game/mobility";
import { roadBounds } from "../game/roadCorridors";
import { computeHeatmapCells, maintenanceStatus, type GameState, type HeatmapKind } from "../game/simulation";
import { aqueductPorts, DIRECTIONS, hydraulics, planInfrastructureStroke, tileKey, type GridPoint, type InfrastructureTool } from "../game/terrain";
import { TILE_SIZE, VOXELS_PER_TILE } from "../game/voxelCore";

import type { SharedMapMarker } from "../game/useSharedIsland";
import type { AqueductMapDraft, SelectionRingBox, SelectionRingProjection } from "../game/worldRenderer";

interface Props {
  state: GameState;
  recovering3D: boolean;
  onRetry3D: () => void;
  focus: [number, number] | undefined;
  buildingPulse?: { id: string; startedAt: number };
  draw: boolean;
  drawTool?: object;
  sculptRadius?: number;
  aqueductTool?: InfrastructureTool;
  aqueductSelection?: readonly string[];
  pendingAqueduct?: AqueductMapDraft | null;
  onAqueductDraft?: (draft: AqueductMapDraft) => void;
  onSelectAqueduct?: (gx: number, gz: number) => boolean;
  following?: string;
  onStopFollowing: () => void;
  heatmap: HeatmapKind;
  startAt?: {gx:number;gz:number;zoom:number};
  onStroke: (points: GridPoint[]) => void;
  onTap: () => boolean;
  ringTarget?: Pick<SelectionRingBox, "gx" | "gz" | "spanX" | "spanZ">;
  onRingProjection: (projection: SelectionRingProjection | null) => void;
  onInspect: (point: GridPoint) => void;
  sharedMarkers?: SharedMapMarker[];
}

export function IslandMapFallback({ state, recovering3D, onRetry3D, focus, buildingPulse, draw, drawTool, sculptRadius, aqueductTool, aqueductSelection, pendingAqueduct, onAqueductDraft, onSelectAqueduct, following, onStopFollowing, heatmap, startAt, onStroke, onTap, onInspect, ringTarget, onRingProjection, sharedMarkers }: Props) {
  const layer = useMemo(() => computeHeatmapCells(state, heatmap), [state, heatmap]);
  const channels = useMemo(() => {
    const ducts = state.infrastructure?.conduits;
    if (!ducts) return [];
    const keys = Object.keys(ducts);
    if (!keys.length) return [];
    const water = hydraulics(state).runs;
    return keys.map(key => {
      const [gx, gz] = key.split(",").map(Number);
      return { key, gx, gz, ports: aqueductPorts(ducts, gx, gz), flowing: (water.get(key)?.flow ?? 0) > 0 };
    });
  }, [state]);
  const selectedAqueducts = useMemo(() => new Set(aqueductSelection), [aqueductSelection]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const data = useRef({ state, focus, buildingPulse, draw, drawTool, sculptRadius, aqueductTool, channels, selectedAqueducts, pendingAqueduct, onAqueductDraft, onSelectAqueduct, following, layer, startAt, onStroke, onTap, onInspect, ringTarget, onRingProjection, sharedMarkers });
  const changeZoom = useRef<(factor: number) => void>(() => {});
  data.current = { state, focus, buildingPulse, draw, drawTool, sculptRadius, aqueductTool, channels, selectedAqueducts, pendingAqueduct, onAqueductDraft, onSelectAqueduct, following, layer, startAt, onStroke, onTap, onInspect, ringTarget, onRingProjection, sharedMarkers };
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The island map needs a 2D canvas context.");
    const terrain = new MapTerrainRaster();
    let frame = 0;
    let firstPaint = true;
    let last = 0;
    const opening = data.current;
    const camera = opening.state.cameraView;
    const uiColors = getComputedStyle(canvas);
    const markerInk = uiColors.getPropertyValue("--ui-green");
    const markerPing = uiColors.getPropertyValue("--ui-focus");
    const markerOutline = uiColors.getPropertyValue("--ui-paper");
    const mapWarning = uiColors.getPropertyValue("--ui-warn-bg");
    const mapInvalid = uiColors.getPropertyValue("--ui-bad");
    let zoom = camera ? Math.max(3,Math.min(40,1150/camera.radius)) : opening.startAt ? Math.max(4,Math.min(34,1150/opening.startAt.zoom)) : 22;
    changeZoom.current = factor => {
      zoom = Math.max(3, Math.min(60, zoom * factor));
    };
    let gx = camera ? camera.target[0]/TILE_SIZE : (opening.startAt?.gx ?? 0);
    let gz = camera ? camera.target[2]/TILE_SIZE : (opening.startAt?.gz ?? 0);
    let focusSeen: Props["focus"];
    let suspendedFocus: Props["focus"];
    let pulseSeen: Props["buildingPulse"];
    let drag: {id: number; x: number; y: number; moved: boolean; drawing: boolean; tool?: object; islandId?: string} | undefined;
    const touches = new Map<number, { x: number; y: number }>();
    let stroke: GridPoint[] = [];
    let sculptPath: { x: number; z: number }[] = [];
    let aqueductAnchor: GridPoint | undefined;
    let lastAqueductTool: InfrastructureTool | undefined;
    let liveAqueductDraft: AqueductMapDraft | null = null;
    let releasedAqueductDraft: AqueductMapDraft | null = null;
    const cancelDrawing = () => { drag = undefined; stroke = []; sculptPath = []; liveAqueductDraft = null; };
    const cancelInput = () => { cancelDrawing(); touches.clear(); };
    const documentVisibility = () => { if (document.hidden) cancelInput(); };
    const worldAt = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = gx + (event.clientX - rect.left - rect.width/2)/zoom;
      const z = gz + (event.clientY - rect.top - rect.height/2)/zoom;
      return { x, z };
    };
    const toGrid = ({ x, z }: { x: number; z: number }): GridPoint => ({
      gx: Math.floor(x), gz: Math.floor(z), vx: Math.floor(x * VOXELS_PER_TILE), vz: Math.floor(z * VOXELS_PER_TILE),
    });
    const syncAqueductTool = () => {
      const next = data.current.aqueductTool;
      if (next !== lastAqueductTool) {
        if (!next || !lastAqueductTool || next.aqueductAnchor !== lastAqueductTool.aqueductAnchor)
          aqueductAnchor = next?.aqueductAnchor;
        lastAqueductTool = next;
        liveAqueductDraft = releasedAqueductDraft = null;
      }
      if (data.current.pendingAqueduct) releasedAqueductDraft = null;
      return next;
    };
    const makeAqueductDraft = (tool: InfrastructureTool, points: GridPoint[]): AqueductMapDraft => ({
      tool, points, plan: planInfrastructureStroke(data.current.state, tool, points),
    });
    const pickAqueduct = (point: { x: number; z: number }): GridPoint | null => {
      const ducts = data.current.state.infrastructure?.conduits;
      if (!ducts) return null;
      const gx = Math.floor(point.x), gz = Math.floor(point.z);
      // Follow the drawn channel and its connected arms, with a modest touch target at low zoom.
      let nearest: GridPoint | null = null, best = Math.min(0.5, Math.max(0.2, 7 / zoom));
      for (let z = gz - 1; z <= gz + 1; z++) for (let x = gx - 1; x <= gx + 1; x++) {
        if (!ducts[tileKey(x, z)]) continue;
        const dx = point.x - (x + .5), dz = point.z - (z + .5);
        const ports = aqueductPorts(ducts, x, z);
        let distance = Math.hypot(dx, dz);
        for (const [side, [dirX, dirZ]] of DIRECTIONS.entries()) {
          if (!(ports & (1 << side))) continue;
          const along = Math.max(0, Math.min(.5, dx * dirX + dz * dirZ));
          distance = Math.min(distance, Math.hypot(dx - along * dirX, dz - along * dirZ));
        }
        if (distance < best) { nearest = { gx: x, gz: z }; best = distance; }
      }
      return nearest;
    };
    const addPoint = (event: PointerEvent) => {
      const position = worldAt(event);
      const aqueduct = syncAqueductTool();
      if (aqueduct) {
        const point = pickAqueduct(position) ?? toGrid(position);
        const previous = stroke.at(-1) ?? aqueductAnchor;
        if (!withinMap(point.gx, point.gz) || (previous?.gx === point.gx && previous.gz === point.gz)) return;
        stroke.push({ gx: point.gx, gz: point.gz });
        liveAqueductDraft = makeAqueductDraft(aqueduct, aqueductAnchor ? [aqueductAnchor, ...stroke] : [...stroke]);
        return;
      }
      const point = toGrid(position);
      if (!withinMap(point.gx, point.gz)) return;
      const previous = stroke.at(-1);
      if (previous?.vx !== point.vx || previous?.vz !== point.vz) stroke.push(point);
      if (data.current.sculptRadius !== undefined) {
        const last = sculptPath.at(-1);
        if (last?.x !== position.x || last.z !== position.z) sculptPath.push(position);
      }
    };
    const paint = (time: number) => {
      const current = data.current;
      syncAqueductTool();
      const { state, focus, following, buildingPulse } = current;
      const dt = Math.min(.06, (time-last)/1000);
      last = time;
      focusSeen = focus;
      const lines = state.mobility?.lines ?? [];
      const voyages = state.mobility?.voyages ?? {};
      const vehicle = following && (lines.find(line=>line.id===following)?.position ?? voyages[following]?.position);
      const target = vehicle || (focus !== suspendedFocus ? focus : undefined);
      if (target && !drag && touches.size < 2) {
        const factor = 1 - Math.exp(-dt * 6);
        gx += (target[0] + .5 - gx) * factor;
        gz += (target[1] + .5 - gz) * factor;
      }
      const pulseAge = buildingPulse ? Math.max(0, time - buildingPulse.startedAt) : Infinity;
      const pulseSite = pulseAge < 2400 && state.elements.find(el => el.id === buildingPulse?.id);
      if (pulseSite && pulseSeen !== buildingPulse) {
        pulseSeen = buildingPulse;
        gx = pulseSite.gx + pulseSite.spanX / 2;
        gz = pulseSite.gz + pulseSite.spanZ / 2;
        zoom = Math.min(36, Math.min(canvas.clientWidth, canvas.clientHeight) / (Math.max(pulseSite.spanX, pulseSite.spanZ) + 4));
      }
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const scale = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(w * scale), height = Math.round(h * scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = "hsl(192 62% 36%)";
      ctx.fillRect(0, 0, w, h);
      const left = w / 2 - gx * zoom, top = h / 2 - gz * zoom;
      ctx.imageSmoothingEnabled = false;
      terrain.draw(ctx, state, Math.floor(left + GRID_MIN * zoom), Math.floor(top + GRID_MIN * zoom), zoom, w, h, scale);
      for (const tile of current.layer) {
        const x = left + tile.gx * zoom, y = top + tile.gz * zoom;
        if (x+zoom < 0 || y+zoom < 0 || x > w || y > h) continue;
        ctx.fillStyle = tile.score < 0
          ? `rgba(244,90,63,${.2 + Math.abs(tile.score)*.45})`
          : `rgba(85,225,194,${.2 + tile.score*.45})`;
        ctx.fillRect(x,y,zoom+1,zoom+1);
      }
      for (const el of state.elements) {
        const def = ELEMENT_BY_ID[el.defId];
        if (!def) continue;
        const footprint = visualFootprint(el, voyages[el.id]);
        const x = left + footprint.gx * zoom, y = top + footprint.gz * zoom;
        const ew = footprint.spanX * zoom, eh = footprint.spanZ * zoom;
        if (x + ew < 0 || y + eh < 0 || x > w || y > h) continue;
        const span = state.infrastructure?.spans[`${el.gx},${el.gz}`];
        if (def.isRoadNetwork || span || def.isRailNetwork) {
          const { minX, minZ, maxX, maxZ } = roadBounds(el);
          ctx.fillStyle = span ? "#e1c494" : def.isRailNetwork ? "#735b47" : "#4c5661";
          ctx.fillRect(left + minX*zoom, top + minZ*zoom, (maxX-minX)*zoom + 1, (maxZ-minZ)*zoom + 1);
          ctx.fillStyle = span ? "#635c55" : "#e7d1a6";
          const horizontal = span ? span.axis === "x" : el.roadAxis === "x";
          if (span || el.roadAxis) {
            if (horizontal) ctx.fillRect(x + ew*.3, y + eh*.48, ew*.42, Math.max(1, eh*.06));
            else ctx.fillRect(x + ew*.48, y + eh*.3, Math.max(1, ew*.06), eh*.42);
          }
        } else {
          const inset = Math.max(1, zoom * .12);
          const lift = Math.min(eh*.3, (el.level+1)*zoom*.08);
          ctx.fillStyle = "rgba(21,42,42,.32)";
          ctx.fillRect(x+inset+lift, y+inset+lift, Math.max(1,ew-inset*2), Math.max(1,eh-inset*2));
          ctx.fillStyle = def.accentHex;
          ctx.fillRect(x+inset, y+inset, ew-inset*2, eh-inset*2);
          ctx.strokeStyle = "rgba(255,255,255,.42)";
          ctx.strokeRect(x+inset+.5, y+inset+.5, Math.max(0,ew-inset*2-1), Math.max(0,eh-inset*2-1));
          if (el.christmasDecorated) {
            const colors = ["#bd3542", "#ffdb80", "#3ca57e"];
            const spacing = Math.max(3, zoom * .23);
            for (let i=0; i*spacing<ew-2*inset; i++) {
              ctx.fillStyle=colors[i % colors.length];
              ctx.fillRect(x+inset+i*spacing, y+eh-inset-2, 2, 2);
            }
          }
          if (el.animProgress > 0) {
            ctx.strokeStyle = `rgba(255,247,209,${el.animProgress})`;
            ctx.lineWidth = 2;
            ctx.strokeRect(x-1,y-1,ew+2,eh+2);
            ctx.lineWidth = 1;
          }
        }
        const maintenance = maintenanceStatus(state, el);
        if (maintenance === "soon" || maintenance === "due" || maintenance === "overdue") {
          const size = Math.max(3, zoom * .24);
          ctx.fillStyle = "#ffc457";
          ctx.strokeStyle = "#4d3109";
          ctx.fillRect(x + ew - size, y, size, size);
          ctx.strokeRect(x + ew - size, y, size, size);
        }
      }
      if (pulseSite) {
        const progress = (pulseAge % 1200) / 1200;
        const pad = 2 + progress * zoom * 0.4;
        ctx.save();
        ctx.lineWidth = 3;
        ctx.strokeStyle = `rgba(255, 205, 92, ${1 - progress})`;
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 9;
        ctx.strokeRect(left + pulseSite.gx * zoom - pad, top + pulseSite.gz * zoom - pad,
          pulseSite.spanX * zoom + pad * 2, pulseSite.spanZ * zoom + pad * 2);
        ctx.restore();
      }
      const drawVehicle = (id:string,x:number,z:number,rail=false) => {
        const selected=id===following;
        const size=Math.max(2,zoom*(selected ? .28 : .17));
        ctx.beginPath();
        ctx.arc(left+(x+.5)*zoom,top+(z+.5)*zoom,size,0,Math.PI*2);
        ctx.fillStyle=rail ? "#fbbf24" : "#8ee9f5";
        ctx.fill();
        ctx.strokeStyle=selected ? "#fff" : "#23434d";
        ctx.stroke();
      };
      for(const line of lines) if (line.position && line.enabled) drawVehicle(line.id,...line.position,line.mode==="rail");
      const drawChannel = (gx: number, gz: number, ports: number, shell: string, bed: string, width: number) => {
        const x = left + (gx + .5) * zoom, y = top + (gz + .5) * zoom;
        if (x < -zoom || y < -zoom || x > w + zoom || y > h + zoom) return;
        ctx.beginPath();
        if (!ports) {
          ctx.moveTo(x - width * .18, y);
          ctx.lineTo(x + width * .18, y);
        }
        for (const [side, [dx, dz]] of DIRECTIONS.entries()) {
          if (!(ports & (1 << side))) continue;
          ctx.moveTo(x, y);
          ctx.lineTo(x + dx * zoom * .5, y + dz * zoom * .5);
        }
        ctx.lineCap = "round";
        ctx.lineWidth = width;
        ctx.strokeStyle = shell;
        ctx.stroke();
        ctx.lineWidth = Math.max(.8, width - 2);
        ctx.strokeStyle = bed;
        ctx.stroke();
        ctx.lineWidth = 1;
      };
      for (const { key, gx, gz, ports, flowing } of current.channels) {
        const marked = current.selectedAqueducts.has(key);
        drawChannel(gx, gz, ports, marked ? markerPing : markerInk, flowing ? "#78d9ed" : markerOutline,
          Math.max(marked ? 6 : 4, zoom * (marked ? .28 : .21)));
      }
      const draft = current.pendingAqueduct ?? releasedAqueductDraft ?? liveAqueductDraft;
      if (draft) {
        const { points, aqueduct, valid } = draft.plan;
        for (const [index, point] of points.entries()) {
          drawChannel(point.gx, point.gz, aqueduct?.ports[index] ?? 0, markerInk,
            valid ? mapWarning : mapInvalid, Math.max(5, zoom * .28));
        }
      } else if (aqueductAnchor) {
        drawChannel(aqueductAnchor.gx, aqueductAnchor.gz, 0, markerInk, mapWarning, Math.max(5, zoom * .28));
      }
      const activeSculpt = drag?.drawing && drag.tool === current.drawTool && current.sculptRadius !== undefined;
      if (activeSculpt && sculptPath.length) {
        ctx.beginPath();
        for (const [i, point] of sculptPath.entries()) {
          const x = left + point.x * zoom, y = top + point.z * zoom;
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.strokeStyle = markerOutline;
        ctx.stroke();
        const tip = sculptPath.at(-1)!;
        ctx.beginPath();
        ctx.arc(left + tip.x * zoom, top + tip.z * zoom, (current.sculptRadius! + .5) * zoom / VOXELS_PER_TILE, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = markerInk;
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = markerOutline;
        ctx.stroke();
        ctx.lineWidth = 1;
      } else if (stroke.length && !sculptPath.length && !current.aqueductTool) {
        ctx.beginPath();
        for (const [i, point] of stroke.entries()) {
          const x = left + ((point.vx ?? 0)+.5)/VOXELS_PER_TILE*zoom;
          const z = top + ((point.vz ?? 0)+.5)/VOXELS_PER_TILE*zoom;
          if (i) ctx.lineTo(x,z);
          else ctx.moveTo(x,z);
        }
        ctx.lineWidth = Math.max(3, zoom*.35);
        ctx.lineCap = "round";
        ctx.strokeStyle = "#e9fcaa";
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      for (const marker of current.sharedMarkers ?? []) {
        const x = left + (marker.gx + 0.5) * zoom;
        const y = top + (marker.gz + 0.5) * zoom;
        if (x < 0 || y < 0 || x > w || y > h) continue;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, marker.ping ? 8 : 5, 0, Math.PI * 2);
        ctx.fillStyle = marker.ping ? markerPing : markerInk;
        ctx.strokeStyle = markerOutline;
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      const ring = current.ringTarget;
      if (ring) {
        const rect = canvas.getBoundingClientRect();
        const x = left + (ring.gx + ring.spanX / 2) * zoom;
        const y = top + (ring.gz + ring.spanZ / 2) * zoom;
        const radiusPx = Math.min(84, Math.max(56, Math.max(ring.spanX, ring.spanZ) * zoom / 2 + 27));
        current.onRingProjection({
          x: rect.left + Math.min(w - radiusPx - 20, Math.max(radiusPx + 20, x)),
          y: rect.top + Math.min(h - radiusPx - 20, Math.max(radiusPx + 20, y)),
          radiusPx,
          visible: x >= 0 && x <= w && y >= 0 && y <= h,
        });
      }
      if (firstPaint) {
        firstPaint = false;
        window.dispatchEvent(new Event("pixelciv:first-frame"));
      }
      frame = requestAnimationFrame(paint);
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      changeZoom.current(Math.exp(-event.deltaY*.0015));
    };
    const outsideTouch = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || event.target === canvas || !drag?.drawing || !touches.size) return;
      stroke = [];
      sculptPath = [];
      liveAqueductDraft = null;
      drag = { ...drag, moved: true, drawing: false };
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0 && event.button !== 2) return;
      if (event.pointerType === "touch") {
        if (!event.isPrimary && !touches.size) return;
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size > 1) {
          canvas.setPointerCapture(event.pointerId);
          cancelDrawing();
          return;
        }
      }
      if (drag) return;
      canvas.setPointerCapture(event.pointerId);
      suspendedFocus = focusSeen;
      const drawing = data.current.draw && !data.current.pendingAqueduct && !releasedAqueductDraft && event.button === 0 && !event.shiftKey;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, drawing,
        tool: data.current.drawTool, islandId: data.current.state.islandId };
      if (drawing) addPoint(event);
    };

    const pinch = () => {
      const [a, b] = touches.values();
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    const move = (event: PointerEvent) => {
      if (touches.has(event.pointerId)) {
        const before = touches.size > 1 ? pinch() : undefined;
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (before) {
          const after = pinch(), rect = canvas.getBoundingClientRect();
          const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
          const oldZoom = zoom;
          if (before.distance > 6 && after.distance > 6) changeZoom.current(after.distance / before.distance);
          gx = Math.max(GRID_MIN, Math.min(GRID_MAX, gx + (before.x - cx) / oldZoom - (after.x - cx) / zoom));
          gz = Math.max(GRID_MIN, Math.min(GRID_MAX, gz + (before.y - cy) / oldZoom - (after.y - cy) / zoom));
          return;
        }
      }
      if (drag?.id !== event.pointerId) return;
      if (drag.drawing) {
        if (data.current.sculptRadius !== undefined) for (const point of event.getCoalescedEvents?.() ?? []) addPoint(point);
        addPoint(event);
        return;
      }
      const dx=event.clientX-drag.x, dy=event.clientY-drag.y;
      if (!drag.moved && Math.abs(dx)+Math.abs(dy)<4) return;
      gx = Math.max(GRID_MIN,Math.min(GRID_MAX,gx-dx/zoom));
      gz = Math.max(GRID_MIN,Math.min(GRID_MAX,gz-dy/zoom));
      drag = {...drag,x:event.clientX,y:event.clientY,moved:true};
    };
    const releaseTouch = (id: number) => {
      if (!touches.delete(id) || touches.size !== 1 || drag) return;
      const [remaining, point] = touches.entries().next().value!;
      drag = { id: remaining, ...point, moved: true, drawing: false };
    };
    const up = (event: PointerEvent) => {
      releaseTouch(event.pointerId);
      if (drag?.id !== event.pointerId) return;
      if (drag.drawing) {
        const { draw, drawTool, state, onStroke } = data.current;
        if (draw && drawTool === drag.tool && state.islandId === drag.islandId) {
          const tool = syncAqueductTool();
          if (tool) {
            // Review the same route that was visible before the finger lifted.
            const points = aqueductAnchor ? [aqueductAnchor, ...stroke] : stroke;
            if (points.length === 1 && !aqueductAnchor) aqueductAnchor = points[0];
            else if (points.length && data.current.onAqueductDraft) {
              const draft = liveAqueductDraft?.points.length === points.length ? liveAqueductDraft : makeAqueductDraft(tool, points);
              releasedAqueductDraft = draft;
              aqueductAnchor = tool.aqueductAnchor;
              data.current.onAqueductDraft(draft);
            }
          } else {
            addPoint(event);
            if (stroke.length) onStroke(stroke);
          }
        }
      } else if (!drag.moved && event.button === 0 && !data.current.pendingAqueduct && !releasedAqueductDraft && !data.current.onTap()) {
        const position = worldAt(event);
        const point = pickAqueduct(position);
        if (!point || !data.current.onSelectAqueduct?.(point.gx, point.gz)) {
          const tile = toGrid(position);
          if (withinMap(tile.gx, tile.gz)) data.current.onInspect(tile);
        }
      }
      cancelDrawing();
    };
    const cancel = (event: PointerEvent) => {
      if (drag?.id === event.pointerId) cancelDrawing();
      releaseTouch(event.pointerId);
    };
    const contextMenu = (event: Event) => event.preventDefault();
    frame = requestAnimationFrame(paint);
    canvas.addEventListener("wheel", wheel, {passive:false});
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", cancel);
    canvas.addEventListener("lostpointercapture", cancel);
    canvas.addEventListener("contextmenu", contextMenu);
    window.addEventListener("pointerdown", outsideTouch, true);
    window.addEventListener("blur", cancelInput);
    document.addEventListener("visibilitychange", documentVisibility);
    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("wheel",wheel);
      canvas.removeEventListener("pointerdown",down);
      canvas.removeEventListener("pointermove",move);
      canvas.removeEventListener("pointerup",up);
      canvas.removeEventListener("pointercancel",cancel);
      canvas.removeEventListener("lostpointercapture", cancel);
      canvas.removeEventListener("contextmenu",contextMenu);
      window.removeEventListener("pointerdown", outsideTouch, true);
      window.removeEventListener("blur", cancelInput);
      document.removeEventListener("visibilitychange", documentVisibility);
    };
  }, []);

  return <>
    <canvas ref={canvasRef} className={`absolute inset-0 block h-full w-full touch-none ${draw ? "cursor-crosshair" : "cursor-grab"}`}
      aria-label="Pixel Civilization island map" />
    <div className="pc-map-controls" role="group" aria-label="Island map controls">
      {following && <Button small className="pc-map-wide" label="Stop following" onClick={onStopFollowing} />}
      <Button small className="pc-map-wide" variant="primary" icon={<Box size={16} aria-hidden="true" />}
        label={recovering3D ? "Starting 3D…" : "Retry 3D"} disabled={recovering3D} onClick={onRetry3D} />
      <IconButton aria-label="Zoom out" icon={<Minus size={18} aria-hidden="true" />} onClick={() => changeZoom.current(.72)} />
      <IconButton aria-label="Zoom in" icon={<Plus size={18} aria-hidden="true" />} onClick={() => changeZoom.current(1.38)} />
    </div>
  </>;
}
