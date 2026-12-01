import { useCallback, useEffect, useRef, useState } from "react";
import type { SharedCommand } from "./sharedIsland";
import { sharedRequest } from "./sharedClient";
import { applySharedPatch } from "./sharedPatch";
import { SHARED_PROTOCOL, type SharedMessage, type SharedRoom, type SharedSnapshot } from "./sharedProtocol";

export type SharedConnection = "opening" | "live" | "reconnecting" | "closed";
export type SharedPoint = { gx: number; gz: number };
export type SharedMapMarker = SharedPoint & { id: string; label: string; ping?: boolean };
type PresencePoint = SharedPoint & { user: string; expires: number; ping?: boolean };
type EditSettlement = (error?: string) => void;
type OutstandingEdit = { request: string; base: number; command: SharedCommand; onSettled?: EditSettlement };

export function useSharedIsland(id: string | null) {
  const [room, setRoom] = useState<SharedRoom>();
  const [snapshot, setSnapshot] = useState<SharedSnapshot>();
  const [online, setOnline] = useState<string[]>([]);
  const [points, setPoints] = useState<PresencePoint[]>([]);
  const [status, setStatus] = useState<SharedConnection>("opening");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const current = useRef<SharedSnapshot | null>(null);
  const confirmed = useRef<number | null>(null);
  const outstanding = useRef<OutstandingEdit | null>(null);
  const cursorAt = useRef(0);
  const retry = useRef<() => void>(() => {});

  useEffect(() => {
    setRoom(undefined);
    setSnapshot(undefined);
    setOnline([]);
    setPoints([]);
    setPending(false);
    setStatus("opening");
    setNotice("");
    outstanding.current = null;
    current.current = null;
    confirmed.current = null;
    if (!id) return;
    const controller = new AbortController();
    let reconnect: number | undefined;
    let attempts = 0;
    let stopped = false;
    let established = false;

    const settle = (error?: string) => {
      const edit = outstanding.current;
      confirmed.current = null;
      outstanding.current = null;
      setPending(false);
      edit?.onSettled?.(error);
    };
    const apply = (value: SharedSnapshot) => {
      if (current.current && value.revision < current.current.revision) return;
      current.current = value;
      setSnapshot(value);
      if (confirmed.current !== null && value.revision >= confirmed.current) settle();
    };
    const begin = async () => {
      try {
        const { room: access } = await sharedRequest<{ room: SharedRoom }>(`rooms/${encodeURIComponent(id)}/room`, undefined, controller.signal);
        if (stopped) return;
        setRoom(access);
        connect();
      } catch (error) {
        if (stopped) return;
        setStatus("closed");
        setNotice(error instanceof Error ? error.message : "This island could not be opened.");
      }
    };
    const connect = () => {
      if (stopped || socket.current) return;
      window.clearTimeout(reconnect);
      const url = new URL(`/api/shared/rooms/${encodeURIComponent(id)}/socket`, location.href);
      url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      url.searchParams.set("delta", "1");
      const ws = new WebSocket(url);
      socket.current = ws;
      ws.onmessage = ({ data }) => {
        if (stopped || socket.current !== ws || typeof data !== "string") return;
        let value: SharedMessage;
        try { value = JSON.parse(data); } catch { return; }
        if (value.type === "terminated") {
          socket.current = null;
          current.current = null;
          window.clearTimeout(reconnect);
          settle(value.message);
          setSnapshot(undefined);
          setNotice(value.message);
          setStatus("closed");
          ws.close();
          return;
        }
        if (value.type === "welcome") {
          if (value.protocol !== SHARED_PROTOCOL) {
            setNotice("Refresh the game to open this shared island.");
            setStatus("closed");
            stopped = true;
            ws.close();
            return;
          }
          attempts = 0;
          established = true;
          setRoom(value.room);
          apply(value);
          setNotice("");
          setStatus("live");
          if (outstanding.current) {
            const {request, base, command} = outstanding.current;
            ws.send(JSON.stringify({type:"edit", request, base, command}));
          }
        } else if (value.type === "snapshot") apply(value);
        else if (value.type === "delta") {
          const before = current.current;
          if (!before || before.revision !== value.base) {
            ws.close(4001, "Synchronizing shared island");
            return;
          }
          try {
            apply({ revision: value.revision, history: value.history, undoActor: value.undoActor, redoActor: value.redoActor,
              undoKind: value.undoKind, redoKind: value.redoKind, undoAqueductTiles: value.undoAqueductTiles,
              world: applySharedPatch(before.world, value.patch) });
          } catch {
            ws.close(4001, "Synchronizing shared island");
          }
        } else if (value.type === "room") setRoom(value.room);
        else if (value.type === "presence") {
          setOnline(value.ids);
          setPoints(old => old.filter(point => value.ids.includes(point.user)));
        } else if (value.type === "cursor" || value.type === "ping") {
          const at = Date.now();
          const ping = value.type === "ping";
          setPoints(old => [
            ...old.filter(point => point.expires > at && (point.user !== value.user || point.ping !== ping)),
            { user: value.user, gx: value.gx, gz: value.gz, expires: at + (ping ? 8_000 : 3_000), ping },
          ]);
        } else {
          if (value.request && value.request === outstanding.current?.request) {
            if (value.type === "error") settle(value.message);
            else if ((current.current?.revision ?? -1) >= value.revision) settle();
            else confirmed.current = value.revision;
          }
          setNotice(value.type === "error" ? value.message : value.label);
        }
      };
      ws.onclose = (event) => {
        if (stopped || socket.current !== ws) return;
        socket.current = null;
        if (event.code === 1008 || (!established && attempts >= 3)) {
          setStatus("closed");
          const reason = event.reason || "Your shared island is unavailable. Check your connection and access.";
          settle(reason);
          setNotice(reason);
          return;
        }
        setStatus("reconnecting");
        reconnect = window.setTimeout(connect, Math.min(10_000, 650 * 2 ** attempts++));
      };
    };
    retry.current = () => {
      if (stopped || socket.current) return;
      attempts = 0;
      setNotice("");
      setStatus(established ? "reconnecting" : "opening");
      void begin();
    };
    const expiry = window.setInterval(() => {
      const now = Date.now();
      setPoints(old => old.some(point => point.expires <= now) ? old.filter(point => point.expires > now) : old);
    }, 1_000);
    void begin();
    return () => {
      stopped = true;
      retry.current = () => {};
      controller.abort();
      window.clearTimeout(reconnect);
      window.clearInterval(expiry);
      socket.current?.close();
      socket.current = null;
    };
  }, [id]);

  const edit = useCallback((command: SharedCommand, base?: number, onSettled?: EditSettlement) => {
    const ws = socket.current;
    if (!id || status !== "live" || ws?.readyState !== WebSocket.OPEN || outstanding.current) return false;
    const next = { request: crypto.randomUUID(), base: base ?? current.current?.revision ?? 0, command };
    try { ws.send(JSON.stringify({ type: "edit", ...next })); } catch { return false; }
    outstanding.current = {...next, onSettled};
    setPending(true);
    return true;
  }, [id, status]);

  const broadcastPoint = useCallback((point: SharedPoint, ping = false) => {
    const ws = socket.current;
    const now = performance.now();
    if (status !== "live" || ws?.readyState !== WebSocket.OPEN || (!ping && now - cursorAt.current < 180)) return false;
    try {
      ws.send(JSON.stringify({ type: ping ? "ping" : "cursor", ...point }));
      cursorAt.current = now;
      return true;
    } catch {
      return false;
    }
  }, [status]);

  return { room, snapshot, status, notice, pending, online, points, edit, broadcastPoint, retry: () => retry.current() };
}

export type SharedIslandConnection = ReturnType<typeof useSharedIsland>;
