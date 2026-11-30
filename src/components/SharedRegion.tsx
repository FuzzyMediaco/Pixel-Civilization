import { useEffect, useState, type FormEvent } from "react";
import { Check, Clock3, Copy, Link2, MapPin, RefreshCw, Ship, X } from "lucide-react";
import { sharedError, sharedRequest } from "../game/sharedClient";
import type { SharedRoom } from "../game/sharedProtocol";
import type { RegionRoute, RegionState, RegionTerminal } from "../game/sharedRegion";
import { Button, ListRow, Tag } from "./ui";

const timeLabel = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" });

function statusText(route: RegionRoute) {
  if (route.status === "inviting") return "Waiting for the other owner to choose a landing.";
  if (route.status === "blocked") return "A landing moved or lost access to open sea.";
  if (route.status === "active") return "Both island owners approved.";
  return route.approved ? "Waiting for the other owner to approve." :
    route.remoteApproved ? "The other owner approved. Your approval is next." : "Both owners need to approve.";
}

export function SharedRegion({ room, onFocus }: { room: SharedRoom; onFocus: (point: RegionTerminal) => void }) {
  const [view, setView] = useState<RegionState>();
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [terminal, setTerminal] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [offerCode, setOfferCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [making, setMaking] = useState<"offer" | "link" | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [showTimetable, setShowTimetable] = useState(false);
  const route = view?.routes[0];
  const isOwner = room.role === "owner";

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const reply = await sharedRequest<RegionState>(
          "region?roomId=" + encodeURIComponent(room.id), undefined, controller.signal,
        );
        if (controller.signal.aborted) return;
        setView(reply);
        setError("");
        if (reply.routes[0]?.status !== "inviting") setOfferCode("");
      } catch (err) {
        if (!controller.signal.aborted) setError(sharedError(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    const wait = window.setInterval(() => { if (!document.hidden) void load(); }, 20_000);
    return () => {
      controller.abort();
      window.clearInterval(wait);
    };
  }, [room.id, revision]);

  async function act(action: "offer" | "link" | "approve" | "close", fields: object) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const reply = await sharedRequest<{ code?: string }>("region/" + action, { roomId: room.id, ...fields });
      if (reply.code) setOfferCode(reply.code);
      if (action === "close") setConfirmClose(false);
      setMaking(null);
      setRevision(n => n + 1);
    } catch (err) {
      setError(sharedError(err));
    } finally {
      setBusy(false);
    }
  }

  function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!making || !terminal) return;
    void act(making, making === "offer" ? { terminalId: terminal } : { terminalId: terminal, code: joinCode });
  }

  return <section className="ui-list" aria-label="Regional ferry">
    {loading && <p role="status">Checking the regional ferry…</p>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {route && <>
      <ListRow icon={<Ship size={18} />} title={route.remote ? `${route.local.name} ↔ ${route.remote.name}` : "Ferry invitation"}
        subtitle={statusText(route)}
        trailing={route.status === "active" ? <Tag>Active</Tag> :
          route.status === "blocked" ? <Tag tone="warn">Blocked</Tag> : <Tag tone="info">Pending</Tag>} />
      <ListRow icon={<MapPin size={18} />} title={route.local.terminal.name} subtitle="Local landing"
        onClick={() => onFocus(route.local.terminal)} />
      {route.remote && <ListRow icon={<MapPin size={18} />} title={route.remote.terminal.name} subtitle="Other landing" />}
      {route.status === "inviting" && offerCode && <>
        <label className="ui-field-block">Private connection code<input className="ui-select" readOnly value={offerCode}
          onFocus={event => event.currentTarget.select()} /></label>
        <Button icon={<Copy size={18} />} label="Copy code" onClick={() => {
          const write = navigator.clipboard?.writeText(offerCode);
          if (!write) { setNotice("Select and copy the connection code above."); return; }
          void write.then(
            () => setNotice("Code copied."), () => setNotice("Select and copy the connection code above."),
          );
        }} />
      </>}
      {route.status === "inviting" && !offerCode && isOwner &&
        <div className="ui-muted">To replace a lost code, close this proposal and create a new one.</div>}
      {route.timetable && <>
        <Button icon={<Clock3 size={18} />} label="Timetable" onClick={() => setShowTimetable(open => !open)} aria-expanded={showTimetable} />
        {showTimetable && <>
          <ListRow icon={<Ship size={18} />} title="Next departure" subtitle={timeLabel.format(route.timetable.nextDeparture)} />
          <ListRow icon={<Clock3 size={18} />} title="Next arrival"
            subtitle={`${timeLabel.format(route.timetable.nextArrival)} · Every ${route.timetable.intervalMinutes} min`} />
        </>}
      </>}
      {isOwner && <>
        {route.status === "pending" && !route.approved &&
          <Button variant="primary" icon={<Check size={18} />} label="Approve ferry" disabled={busy}
            onClick={() => void act("approve", { routeId: route.id })} />}
        <Button variant={confirmClose ? "danger" : "quiet"} icon={<X size={18} />}
          label={confirmClose ? "Confirm closure" : "Close route"} disabled={busy}
          onClick={() => { if (confirmClose) void act("close", { routeId: route.id }); else setConfirmClose(true); }} />
        {confirmClose && <Button label="Keep route" onClick={() => setConfirmClose(false)} disabled={busy} />}
      </>}
    </>}
    {view && !route && (isOwner ? <>
      {view.terminals.length === 0 ? <ListRow icon={<Ship size={18} />} title="Add a ferry landing"
        subtitle="Choose a dock or landing with a clear route to open sea." /> : making ? <form className="ui-list" onSubmit={connect}>
        <label className="ui-field">Landing<select required value={terminal} onChange={event => setTerminal(event.target.value)}>
          <option value="">Choose a landing</option>
          {view.terminals.map(site => <option key={site.id} value={site.id}>{site.name} · {site.gx}, {site.gz}</option>)}
        </select></label>
        {making === "link" && <label className="ui-field-block">Connection code<input className="ui-select" required value={joinCode}
          onChange={event => setJoinCode(event.target.value)} maxLength={48} /></label>}
        <Button type="submit" variant="primary" label={making === "offer" ? "Create code" : "Link landing"}
          icon={<Link2 size={18} />} disabled={busy || !terminal} />
        <Button label="Back" onClick={() => setMaking(null)} disabled={busy} />
      </form> : <>
        <Button variant="primary" icon={<Ship size={18} />} label="Request ferry" onClick={() => setMaking("offer")} />
        <Button icon={<Link2 size={18} />} label="Enter code" onClick={() => setMaking("link")} />
      </>}
    </> : <ListRow icon={<Ship size={18} />} title="No regional departures" />)}
    {!loading && <Button small icon={<RefreshCw size={17} />} label="Refresh" variant="quiet" onClick={() => setRevision(n => n + 1)} />}
  </section>;
}
