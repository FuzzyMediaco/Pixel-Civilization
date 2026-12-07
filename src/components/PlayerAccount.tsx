import { isIslandSaveKey } from "../game/islandGifts.mjs";
import { desktopPreferences, isWindowsDesktop } from "../game/desktopPreferences";
import { downloadWorld } from "../game/worldTransfer";
import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  autosync,
  cloudAvailable,
  desktopSyncNow,
  openCloudChanges,
  resolveSave,
  saveLabel,
  signIn,
  signOut,
  syncState,
  watchSync,
} from "../game/accountSync";
import {
  currentPlayer,
  deviceIssue,
  deviceReady,
  hasGuestData,
  hasUnreadableIslands,
  hasUsedAccount,
  freezeWrites,
  listRecovery,
  onDeviceChange,
  restoreRecovery,
  type Recovery,
} from "../game/deviceSaves";

import { IslandGiftPanel } from "./IslandGiftPanel";
import { StartupIssue } from "../startupIssue";

function watchConnection(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}

function downloadOriginal(copy: Recovery) {
  const url = URL.createObjectURL(new Blob([copy.data], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `pixel-civilization-${copy.key.slice("pixel_civ_".length)}-original.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadRecovery(copy: Recovery) {
  if (copy.kind !== "unreadable-island" && isIslandSaveKey(copy.key)) {
    try {
      const saved = JSON.parse(copy.data);
      const world = saved?.state ?? saved;
      if (Array.isArray(world?.elements)) {
        downloadWorld((saved.name ?? saveLabel(copy.key)).slice(0, 23) + " recovery", world);
        return;
      }
    } catch { /* The original remains available even if the world cannot be exported. */ }
  }
  downloadOriginal(copy);
}

export function PlayerAccount({ saveNow, entry = false, onEntryReady }: {
  saveNow: () => boolean; entry?: boolean; onEntryReady?: () => void | Promise<void>;
}) {
  const progress = useRef<HTMLDialogElement>(null);
  const user = currentPlayer();
  const sync = useSyncExternalStore(watchSync, syncState);
  const device = useSyncExternalStore(onDeviceChange, deviceIssue);
  const online = useSyncExternalStore(watchConnection, () => navigator.onLine, () => true);
  const [create, setCreate] = useState(entry && !hasUsedAccount()),
    [email, setEmail] = useState(user?.email ?? ""),
    [pass, setPass] = useState("");
  const [importGuest, setImportGuest] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [login, setLogin] = useState(false),
    [backups, setBackups] = useState<Recovery[]>([]);
  const [showRecovery, setShowRecovery] = useState(false);
  const [deleteOpen,setDeleteOpen]=useState(false),[deletePassword,setDeletePassword]=useState("");
  useEffect(() => {
    const dialog = progress.current;
    if (busy && dialog && !dialog.open) dialog.showModal();
    else if (!busy && dialog?.open) dialog.close();
  }, [busy]);
  useEffect(() => {
    if (showRecovery)
      void listRecovery()
        .then(setBackups)
        .catch(() => setError("Recovery copies could not be opened."));
  }, [showRecovery, device]);
  async function act(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!saveNow())
        throw Error("Save your island to this device before switching.");
      await action();
    } catch (e) {
      if (e instanceof StartupIssue) setCreate(false);
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function recover(b: Recovery) {
    freezeWrites(true);
    try {
      await restoreRecovery(b);
      location.reload();
    } catch (e) {
      freezeWrites(false);
      throw e;
    }
  }
  const form = (entry || !user || login) && (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void act(async () => {
          await signIn(email, pass, create, importGuest, !!onEntryReady);
          await onEntryReady?.();
        });
      }}
      className="player-auth"
    >
      <div role="group" aria-label="Account action" className="player-buttons">
        <button
          type="button"
          className="ui-btn"
          aria-pressed={!create}
          onClick={() => setCreate(false)}
        >
          Sign in
        </button>
        {(entry || !user) && (
          <button
            type="button"
            className="ui-btn"
            aria-pressed={create}
            onClick={() => setCreate(true)}
          >
            Create account
          </button>
        )}
      </div>
      <label>
        Email
        <input
          type="email"
          name="username"
          autoComplete="username"
          required
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          name="password"
          autoComplete={create ? "new-password" : "current-password"}
          required
          minLength={create ? 8 : 1}
          maxLength={256}
          value={pass}
          onChange={(e) => setPass(e.target.value)}
        />
      </label>
      {create && <small>Use at least eight characters.</small>}
      {hasGuestData() && (
        <label className="player-checkbox">
          <input
            type="checkbox"
            checked={importGuest}
            onChange={(e) => setImportGuest(e.target.checked)}
          />
          Include this device’s guest islands. Existing account islands keep
          their own copy.
        </label>
      )}
      <button
        type="submit"
        className="ui-btn is-primary"
        disabled={busy || !cloudAvailable() || !online}
      >
        {busy
          ? "Connecting…"
          : create
            ? entry ? "Create account and play" : "Create account & sync"
            : entry ? "Sign in and play" : "Sign in & sync"}
      </button>
      {!online && <p role="status">Connect to the internet to sign in or create an account.</p>}
    </form>
  );
  return (
    <section className="player-account" aria-label="Player account">
      <dialog
        className="player-progress"
        ref={progress}
        onCancel={(e) => e.preventDefault()}
        aria-label="Updating your saves"
      >
        <span role="status">Updating your saves…</span>
      </dialog>
      {!entry && <h3>{user ? user.email : "Play on more than one device"}</h3>}
      <p>
        {entry ? "Your worlds save to your account and follow you between devices." : user
          ? "This device keeps its own playable copy. While online, islands and settings sync to your account."
          : "Your guest islands save on this device. Sign in to bring them to another phone or computer."}
      </p>
      {device && <p role="alert">{device}</p>}
      {!cloudAvailable() && (
        <p>
          This browser keeps a local copy. Sign in to sync islands in the installed editions or at pixelcivilization.app.
        </p>
      )}
      {!entry && user && (
        <>
          <p role="status">
            {sync.busy ? "Syncing…" : sync.message || "Local copy ready."}
            {sync.lastSync > 0 && !sync.busy && (
              <> Last checked {new Date(sync.lastSync).toLocaleTimeString()}.</>
            )}
          </p>
          <div className="player-buttons">
            <button
              className="ui-btn"
              disabled={busy || sync.busy || isWindowsDesktop() && desktopPreferences().sync === "off"}
              onClick={() => void act(async () => { if (isWindowsDesktop()) await desktopSyncNow("manual"); else await autosync(); })}
            >
              Sync now
            </button>
            {sync.updates && (
              <button
                className="ui-btn"
                disabled={busy || sync.busy || isWindowsDesktop() && desktopPreferences().sync === "off"}
                onClick={() => void act(openCloudChanges)}
              >
                Load account updates
              </button>
            )}
            <button
              className="ui-btn"
              disabled={busy}
              onClick={() => setLogin(!login)}
            >
              {login ? "Close sign in" : "Sign in again"}
            </button>
            <button
              className="ui-btn"
              disabled={busy}
              onClick={() => void act(signOut)}
            >
              Sign out
            </button>
          </div>
          <details open={deleteOpen} onToggle={e=>setDeleteOpen(e.currentTarget.open)}><summary>Delete account</summary>
            {deleteOpen && <form className="player-auth" onSubmit={e=>{e.preventDefault();void act(async()=>{
              const response=await fetch("/api/account/me",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Game-Account":user!.id},body:JSON.stringify({password:deletePassword})});
              if(!response.ok){const body=await response.json().catch(()=>({}));throw Error(body.error??"Could not delete your account.");}
              await signOut();
            });}}><p>This permanently deletes your game account and cloud saves. Export any islands you want to keep. Cancel any mobile subscription in its store. Deleting this game account permanently removes its purchases. Apple and Google purchases stay tied to this account and cannot transfer to a new one.</p>
            <label>Confirm your password<input value={deletePassword} type="password" autoComplete="current-password" required onChange={e=>setDeletePassword(e.target.value)}/></label>
            <button className="ui-btn" disabled={busy||!deletePassword}>Permanently delete my account</button></form>}
          </details>
          <IslandGiftPanel key={user.id} issuer={user.id} />
          {sync.conflicts.map((k) => (
            <div className="player-conflict" key={k}>
              <b>{saveLabel(k)}</b>
              <p>{sync.recoveryChoices.includes(k)
                ? "The original device save could not be opened. Choose which island to keep active."
                : "The device and account have different versions of this save."}</p>
              <div className="player-buttons">
                {isIslandSaveKey(k) && !sync.unreadableChoices.includes(k) && <button className="ui-btn is-primary" disabled={busy}
                  onClick={()=>void act(()=>resolveSave(k,"both"))}>Keep both</button>}
                {!sync.unreadableChoices.includes(k) && <button
                  className="ui-btn"
                  disabled={busy}
                  onClick={() => void act(() => resolveSave(k, "device"))}
                >
                  Use this device
                </button>}
                <button
                  className="ui-btn"
                  disabled={busy}
                  onClick={() => void act(() => resolveSave(k, "account"))}
                >
                  Use account save
                </button>
              </div>
            </div>
          ))}
        </>
      )}
      {form}
      {entry && <small>Your browser can remember your sign-in.</small>}
      {!entry && (deviceReady() || hasUnreadableIslands()) && (
        <button
          className="ui-btn"
          aria-expanded={showRecovery}
          onClick={() => setShowRecovery(!showRecovery)}
        >
          Recovery copies
        </button>
      )}
      {showRecovery &&
        (backups.length ? (
          backups.map((b) => (
            <div className="player-conflict" key={b.key + b.label}>
              <b>{saveLabel(b.key)}</b>
              <small>
                {b.kind === "unreadable-island" ? "Unreadable original" : b.label} · {new Date(b.saved).toLocaleString()}
              </small>
              <div className="player-buttons">
                <button className="ui-btn" disabled={busy} onClick={() => downloadRecovery(b)}>
                  {b.kind === "unreadable-island" ? "Download original" : "Download copy"}
                </button>
                {b.kind !== "unreadable-island" && (
                  <button className="ui-btn" disabled={busy} onClick={() => void act(() => recover(b))}>Restore this copy</button>
                )}
              </div>
            </div>
          ))
        ) : (
          <p>No recovery copies yet.</p>
        ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
