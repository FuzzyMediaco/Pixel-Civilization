import { useEffect, useRef, useState } from "react";
import { ArrowRight, Compass, Globe2, LogIn, Plus, Users } from "lucide-react";
import { currentPlayer } from "../game/deviceSaves";
import { islandProductAvailable } from "../game/islandLicenses";
import { productForEra, productForMode } from "../game/storeCatalog.mjs";
import { SharedRequestError, sharedRequest } from "../game/sharedClient";
import { SHARED_MODES, sharedMode, type SharedMode } from "../game/sharedIsland";
import { type SharedAccess } from "../game/sharedProtocol";
import { readSharedInvitation, type SharedRoute } from "../game/sharedNavigation";
import type { CivilizationSaveSlot } from "../game/saveSlots";
import type { GameState } from "../game/simulation";
import { GameDialog } from "./GameDialog";
import { PlayerAccount } from "./PlayerAccount";
import { Button, DialogHeader, ListRow } from "./ui";
import "./sharedIslands.css";

export const sharedModeName: Record<SharedMode, string> = { god: "God", real: "Real", survival: "Survival" };
export const sharedRoleName = { owner: "Owner", builder: "Builder", visitor: "Visitor" };
type LobbyView = "rooms" | "create" | "join";
type Invitation = { id: string; name: string; mode: SharedMode; host: string; role: "builder" | "visitor"; expires: number; era?: string };

const message = (error: unknown) => error instanceof Error ? error.message : "Shared Islands could not be reached.";

export function SharedIslandsLobby({ current, saves, onDismiss, onOpen, onSignIn }: {
  current: GameState;
  saves: (CivilizationSaveSlot | null)[];
  onDismiss: () => void;
  onOpen: (route: SharedRoute) => void;
  onSignIn: () => void;
}) {
  const [view, setView] = useState<LobbyView>("rooms");
  const [rooms, setRooms] = useState<SharedAccess[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [source, setSource] = useState("new");
  const [mode, setMode] = useState<SharedMode>("real");
  const [starter, setStarter] = useState<"starter" | "blank">("starter");
  const [invitation, setInvitation] = useState("");
  const [error, setError] = useState("");
  const [loadKey, setLoadKey] = useState(0);
  const requestId = useRef<string | undefined>(undefined);
  const signedIn = Boolean(currentPlayer());

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    sharedRequest<{ rooms: SharedAccess[] }>("rooms", undefined, controller.signal)
      .then(reply => { if (!controller.signal.aborted) setRooms(reply.rooms); })
      .catch(err => { if (!controller.signal.aborted) setError(message(err)); });
    return () => controller.abort();
  }, [signedIn, loadKey]);

  const chosen = source === "current" ? current : saves[Number(source)]?.state;
  const selectedMode = chosen?.mode ?? mode;
  const licensed = sharedMode(selectedMode) &&
    islandProductAvailable(productForMode(selectedMode)) &&
    islandProductAvailable(productForEra(chosen?.appearanceEra ?? "original"));
  const custom = chosen?.elements.filter(element => element.defId.startsWith("custom_")).length ?? 0;

  function select(next: LobbyView) {
    setView(next);
    setError("");
  }

  async function create() {
    if (busy || !name.trim() || !licensed || custom) return;
    setBusy(true);
    setError("");
    try {
      const { room } = await sharedRequest<{ room: SharedAccess }>("rooms", {
        requestId: requestId.current ??= crypto.randomUUID(),
        name: name.trim(),
        mode: selectedMode,
        starter,
        world: chosen && { ...chosen, toasts: [], constructionHistory: [] },
      });
      onOpen({ id: room.id });
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  const sorted = rooms?.slice().sort((a, b) => (b.lastActivity ?? 0) - (a.lastActivity ?? 0));
  return (
    <GameDialog label="Shared Islands" className="ui-dialog pc-shared-dialog" onDismiss={onDismiss}>
      <DialogHeader icon={<Globe2 size={20} />} title="Shared Islands" onClose={onDismiss} closeLabel="Close Shared Islands" />
      <div className="ui-dialog-body pc-shared-content">
        {!signedIn ? (
          <ListRow icon={<LogIn size={18} />} title="Sign in" subtitle="Sign in to create or join a shared island." onClick={onSignIn} />
        ) : view === "create" ? (
          <form className="ui-list pc-shared-form" onSubmit={event => { event.preventDefault(); void create(); }}>
            <label className="ui-field-block">Island name<input required maxLength={36} value={name} onChange={event => setName(event.target.value)} /></label>
            <label className="ui-field">Start with<select value={source} onChange={event => setSource(event.target.value)}>
              <option value="new">New island</option>
              {sharedMode(current.mode) && <option value="current">Copy current island</option>}
              {saves.map((save, index) => save && sharedMode(save.state.mode) && <option key={index} value={String(index)}>Copy {save.name}</option>)}
            </select></label>
            {source === "new" && <>
              <label className="ui-field">Game mode<select value={mode} onChange={event => setMode(event.target.value as SharedMode)}>
                {SHARED_MODES.map(value => <option key={value} value={value}>{sharedModeName[value]}</option>)}
              </select></label>
              <label className="ui-field">Layout<select value={starter} onChange={event => setStarter(event.target.value as typeof starter)}>
                <option value="starter">Starter island</option>
                <option value="blank">Blank island</option>
              </select></label>
            </>}
            {chosen && <p className="ui-muted">The copy has its own save and treasury.</p>}
            {!licensed && <p role="status">This island uses a mode or time period your account hasn’t unlocked.</p>}
            {custom > 0 && <p role="status">This save has {custom} custom designs. Choose another save or start a new island.</p>}
            <div className="pc-shared-actions">
              <Button label="Back" onClick={() => select("rooms")} />
              <Button type="submit" variant="primary" icon={<Plus size={17} />} label={busy ? "Creating…" : "Create island"} disabled={busy || !licensed || custom > 0} />
            </div>
          </form>
        ) : view === "join" ? (
          <form className="ui-list pc-shared-form" onSubmit={event => {
            event.preventDefault();
            const route = readSharedInvitation(invitation);
            if (route) onOpen(route);
            else setError("Paste the invitation link or enter its room ID and code.");
          }}>
            <label className="ui-field-block">Invitation link or code<input required value={invitation} onChange={event => setInvitation(event.target.value)} /></label>
            <div className="pc-shared-actions">
              <Button label="Back" onClick={() => select("rooms")} />
              <Button type="submit" variant="primary" icon={<ArrowRight size={17} />} label="Review invite" />
            </div>
          </form>
        ) : <>
          {sorted?.length ? <div className="ui-list">
            {sorted.map(({ id, name: roomName, mode: roomMode, role }, index) =>
              <ListRow key={id} icon={<Compass size={18} />} title={index === 0 ? `Continue · ${roomName}` : roomName}
                subtitle={`${sharedModeName[roomMode]} mode · ${sharedRoleName[role]}`}
                onClick={() => onOpen({ id })} />)}
          </div> : !error && <p role="status">{rooms === null ? "Loading islands…" : "Create an island or join one with an invitation."}</p>}
          {error && rooms === null && <Button label="Retry" onClick={() => { setError(""); setLoadKey(key => key + 1); }} />}
          <div className="pc-shared-actions">
            <Button icon={<Users size={17} />} label="Join" onClick={() => select("join")} />
            <Button icon={<Plus size={17} />} variant="primary" label="Create" onClick={() => { requestId.current = undefined; select("create"); }} />
          </div>
        </>}
        {error && <p className="pc-shared-error" role="alert">{error}</p>}
      </div>
    </GameDialog>
  );
}

export function SharedInvitationDialog({ route, onAccept, onDismiss }: {
  route: SharedRoute & { token: string };
  onAccept: () => void;
  onDismiss: () => void;
}) {
  const [invite, setInvite] = useState<Invitation>();
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState("");
  const [error, setError] = useState("");
  const [tryCount, setTryCount] = useState(0);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const showRequestError = (err: unknown) => {
    if (err instanceof SharedRequestError && (err.status === 401 || err.code === "account_changed")) {
      setError("");
      setInvite(undefined);
      setNeedsSignIn(true);
    } else {
      setError(message(err));
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    sharedRequest<{ invitation: Invitation }>(`rooms/${route.id}/invitation`, { token: route.token }, controller.signal)
      .then(reply => { if (!controller.signal.aborted) setInvite(reply.invitation); })
      .catch(err => { if (!controller.signal.aborted) showRequestError(err); });
    return () => controller.abort();
  }, [route.id, route.token, tryCount]);

  async function accept() {
    if (!invite || busy) return;
    setBusy(true);
    setError("");
    try {
      await sharedRequest(`rooms/${route.id}/join`, { token: route.token, profile: profile.trim() });
      onAccept();
    } catch (err) {
      showRequestError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <GameDialog label="Shared island invitation" className="ui-dialog pc-shared-dialog" onDismiss={onDismiss}>
      <DialogHeader icon={<Users size={20} />} title={invite?.name ?? "Island invitation"} onClose={onDismiss} closeLabel="Close invitation" />
      <div className="ui-dialog-body pc-shared-content">
        {needsSignIn ? <>
          <p>Sign in to review this invitation.</p>
          <PlayerAccount entry
            saveNow={() => window.dispatchEvent(new Event("pixel-save-before-switch", { cancelable: true }))}
            onEntryReady={() => location.reload()} />
        </> : invite ? <form className="ui-list pc-shared-form" onSubmit={event => { event.preventDefault(); void accept(); }}>
          <ListRow icon={<Globe2 size={18} />} title={`Invited by ${invite.host}`}
            subtitle={`${sharedModeName[invite.mode]} mode · ${sharedRoleName[invite.role]}`} />
          <label className="ui-field-block">Display name <small>Optional</small><input value={profile} onChange={event => setProfile(event.target.value)} maxLength={22} /></label>
          <Button type="submit" variant="primary" icon={<ArrowRight size={17} />} label={busy ? "Joining…" : "Join island"} disabled={busy} />
        </form> : !error && <p role="status">Checking invitation…</p>}
        {error && <p className="pc-shared-error" role="alert">{error}</p>}
        {!invite && error && <Button icon={<ArrowRight size={17} />} label="Retry" onClick={() => { setError(""); setTryCount(n => n + 1); }} />}
      </div>
    </GameDialog>
  );
}
