import { useState } from "react";
import { Activity, Copy, Download, Flag, Globe2, Link2, MapPin, Plus, UserMinus, UserRound, Users } from "lucide-react";
import type { SharedGoal } from "../game/sharedProtocol";
import { sharedRequest } from "../game/sharedClient";
import { sharedDestination } from "../game/sharedNavigation";
import type { SharedIslandConnection, SharedPoint } from "../game/useSharedIsland";
import { GameDialog } from "./GameDialog";
import { Button, DialogHeader, ListRow, Tabs } from "./ui";
import { SharedRegion } from "./SharedRegion";
import { sharedRoleName } from "./SharedIslandsLobby";

export function SharedIslandCrew({ connection, point, onFocus, onLeave, onClose, regionEnabled, showPlayerMarkers, onTogglePlayerMarkers }: {
  connection: SharedIslandConnection;
  regionEnabled: boolean;
  showPlayerMarkers: boolean;
  onTogglePlayerMarkers: () => void;
  point: SharedPoint | null;
  onFocus: (point: SharedPoint) => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"crew" | "activity" | "projects" | "region">("crew");
  const [invite, setInvite] = useState(false);
  const [role, setRole] = useState<"builder" | "visitor">("builder");
  const [link, setLink] = useState("");
  const [inviteToken, setInviteToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [confirmRemoval, setConfirmRemoval] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [projectGoal, setProjectGoal] = useState<SharedGoal | "">("");
  const [projectTarget, setProjectTarget] = useState("");
  const { room, snapshot, online, status, points, pending } = connection;
  if (!room) return null;
  const roomRoute = `rooms/${room.id}`;
  const isOwner = room.role === "owner";
  const canAct = status === "live" && room.role !== "visitor" && !pending;

  async function request(path: string, body: object, done?: () => void) {
    if (busy) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const reply = await sharedRequest<{ token?: string }>(roomRoute + path, body);
      if (reply.token) {
        setInviteToken(reply.token);
        setLink(new URL(sharedDestination({ id: room!.id, token: reply.token }), location.href).href);
      }
      done?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The request could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return <GameDialog className="ui-dialog pc-shared-dialog" label="Shared island crew" onDismiss={onClose}>
    <DialogHeader title={room.name} subtitle={sharedRoleName[room.role]} icon={<Users size={20} />} onClose={onClose} closeLabel="Close crew" />
    <div className="ui-dialog-body pc-shared-content">
      <Tabs label="Shared island" value={tab} onChange={setTab} items={[
        { id: "crew", label: "Crew", icon: <Users size={18} /> },
        { id: "activity", label: "Activity", icon: <Activity size={18} /> },
        { id: "projects", label: "Projects", icon: <Flag size={18} /> },
        ...(regionEnabled ? [{ id: "region" as const, label: "Region", icon: <Globe2 size={18} /> }] : []),
      ]} />
      {status !== "live" && <ListRow icon={<Globe2 size={18} />} title={status === "reconnecting" ? "Reconnecting" : "Connection unavailable"}
        subtitle="You can inspect the last saved revision while you wait." onClick={connection.retry} />}
      {tab === "crew" && <>
        <div className="ui-list">
          {room.members.map(member => {
            const position = showPlayerMarkers ? points.find(marker => marker.user === member.id) : undefined;
            return <div key={member.id} className="ui-list">
              <ListRow icon={<UserRound size={18} />} title={member.name}
                subtitle={`${sharedRoleName[member.role]} · ${online.includes(member.id) ? "Online" : "Away"}`}
                trailing={position && <MapPin size={17} />}
                onClick={position ? () => { onFocus(position); onClose(); } : undefined} />
              {position?.ping && <small>Map ping · {position.gx}, {position.gz}</small>}
              {isOwner && member.role !== "owner" && (
                <div className="pc-shared-actions">
                  <label className="ui-field">Role<select value={member.role} disabled={busy || status !== "live"}
                    onChange={event => void request("/member", { user: member.id, role: event.target.value })}>
                    <option value="builder">Builder</option><option value="visitor">Visitor</option>
                  </select></label>
                  <Button small label={confirmRemoval === member.id ? "Confirm removal" : "Remove"} icon={<UserMinus size={17} />}
                    variant={confirmRemoval === member.id ? "danger" : "quiet"} disabled={busy || status !== "live"}
                    onClick={() => {
                      if (confirmRemoval !== member.id) setConfirmRemoval(member.id);
                      else void request("/member", { user: member.id, role: "remove" }, () => setConfirmRemoval(""));
                    }} />
                </div>
              )}
            </div>;
          })}
        </div>
        <div className="pc-shared-actions">
          {isOwner && <Button label="Invite" icon={<Link2 size={17} />} aria-expanded={invite} onClick={() => setInvite(value => !value)} />}
          <Button label="Ping tile" icon={<MapPin size={17} />} disabled={!point || status !== "live"}
            onClick={() => { if (point && connection.broadcastPoint(point, true)) setFeedback("Ping sent."); }} />
          <Button label="Player markers" variant="quiet" aria-pressed={showPlayerMarkers} onClick={onTogglePlayerMarkers} />
        </div>
        {isOwner && invite && <div className="ui-list pc-shared-form">
          <label className="ui-field">Invite role<select value={role} onChange={event => setRole(event.target.value as typeof role)}>
            <option value="builder">Builder</option><option value="visitor">Visitor</option>
          </select></label>
          <Button label="Create invite" variant="primary" disabled={busy || status !== "live"} icon={<Link2 size={17} />}
            onClick={() => void request("/invite", { role })} />
          {link && <>
            <label className="ui-field-block">Invitation link<input readOnly value={link} onFocus={event => event.currentTarget.select()} /></label>
            <div className="pc-shared-actions">
              <Button label="Copy link" icon={<Copy size={17} />} onClick={() => {
                void navigator.clipboard.writeText(link).then(() => setFeedback("Link copied."), () => setFeedback("Select and copy the link above."));
              }} />
              {typeof navigator.share === "function" && <Button label="Share link" icon={<Link2 size={17} />} onClick={() => {
                void navigator.share({ title: room.name, url: link }).catch(() => {});
              }} />}
              <Button label="Revoke invite" variant="quiet" disabled={busy}
                onClick={() => void request("/invite", { revoke: inviteToken }, () => { setLink(""); setInviteToken(""); })} />
            </div>
          </>}
        </div>}
        <div className="pc-shared-actions">
          {isOwner && <a className="ui-btn" href={`/api/shared/${roomRoute}/export`} download={room.name + ".pixel.json"}>
            <Download size={17} aria-hidden="true" /> Export island
          </a>}
          <Button label="Leave this session" variant="quiet" onClick={onLeave} />
        </div>
      </>}
      {tab === "activity" && <div className="ui-list">
        {snapshot?.history.length ? snapshot.history.slice(0, 40).map((entry, i) =>
          <ListRow key={entry.at + "-" + i} icon={<Activity size={18} />} title={entry.label}
            subtitle={`${entry.by} · ${new Date(entry.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`} />)
          : <p role="status">Edits will appear here.</p>}
        {snapshot?.undoActor === room.self && <Button label="Undo last edit" disabled={!canAct} onClick={() => connection.edit({ kind: "undo" })} />}
      </div>}
      {tab === "projects" && <div className="ui-list pc-shared-form">
        {room.projects?.map(project => <div className="ui-list" key={project.id}>
          <ListRow icon={<Flag size={18} />} title={project.title} subtitle={project.completedAt ? "Complete" :
            project.target ? `${project.progress ?? 0} of ${project.target}` : "In progress"}
            onClick={() => { onFocus(project); onClose(); }} />
          {canAct && !project.completedAt && (!project.target || (project.progress ?? 0) >= project.target) &&
            <Button label="Complete project" small onClick={() => connection.edit({ kind: "project", action: "complete", id: project.id })} />}
        </div>)}
        {!room.projects?.length && <p role="status">Choose a tile on the map to pin a project.</p>}
        {isOwner && <form className="ui-list pc-shared-form" onSubmit={event => {
          event.preventDefault();
          const metric = projectGoal ? { goal: projectGoal, target: Number(projectTarget) } : {};
          if (point && projectTitle.trim() && connection.edit({ kind: "project", action: "create", title: projectTitle.trim(), ...point, ...metric })) {
            setProjectTitle("");
          }
        }}>
          <label className="ui-field-block">Project title<input required value={projectTitle} maxLength={64} onChange={event => setProjectTitle(event.target.value)} /></label>
          <label className="ui-field">Goal<select value={projectGoal} onChange={event => setProjectGoal(event.target.value as typeof projectGoal)}>
            <option value="">Mark complete manually</option>
            <option value="population">Population</option><option value="waterSupply">Water supply</option><option value="jobs">Jobs</option>
          </select></label>
          {projectGoal && <label className="ui-field-block">Target<input required type="number" min={1} max={10000000} value={projectTarget}
            onChange={event => setProjectTarget(event.target.value)} /></label>}
          <Button type="submit" label="Pin project" icon={<Plus size={17} />} disabled={!canAct || !point} />
        </form>}
      </div>}
      {regionEnabled && tab === "region" && <SharedRegion room={room} onFocus={position => { onFocus(position); onClose(); }} />}
      {feedback && <p role="status">{feedback}</p>}
      {error && <p className="pc-shared-error" role="alert">{error}</p>}
    </div>
  </GameDialog>;
}
