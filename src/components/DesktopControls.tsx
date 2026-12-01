import { GameDialog } from "./GameDialog";
import { useState, useSyncExternalStore } from "react";
import { Cloud, Monitor, RefreshCw, Sliders, X } from "lucide-react";
import { desktopSyncNow, openCloudChanges, syncState, watchSync } from "../game/accountSync";
import { currentPlayer, deviceIssue, flushDevice } from "../game/deviceSaves";
import { desktopPreferences, setDesktopPreferences, watchDesktopPreferences, type DesktopPreferences } from "../game/desktopPreferences";
import { Button, DialogHeader, ListRow } from "./ui";

export function DesktopControls({ close }: {close: () => void}) {
  const prefs = useSyncExternalStore(watchDesktopPreferences, desktopPreferences);
  const status = useSyncExternalStore(watchSync, syncState);
  const [message, setMessage] = useState("");
  const [checking, setChecking] = useState(false);
  const [saved, setSaved] = useState(false);
  const preference = <K extends keyof DesktopPreferences>(key: K, value: DesktopPreferences[K]) => {
    try { setDesktopPreferences({ [key]: value }); setMessage(""); }
    catch { setMessage("This computer could not save the settings."); }
  };
  async function run(download = false) {
    setChecking(true);
    try {
      if (!window.dispatchEvent(new Event("pixel-save-before-switch", { cancelable: true }))) throw Error("Could not save this island.");
      await flushDevice();
      setSaved(true);
      if (download) await openCloudChanges();
      else {
        const ok = await desktopSyncNow("manual");
        setMessage(ok ? syncState().message : syncState().message || "Cloud sync is unavailable. Your changes are saved locally.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save this island.");
    } finally {
      setChecking(false);
    }
  }
  const ready = !!currentPlayer() && prefs.sync !== "off" && !checking && !status.busy;
  return <GameDialog label="Desktop settings" className="ui-dialog" onDismiss={close}>
    <DialogHeader icon={<Monitor size={20}/>} title="Desktop settings" onClose={close} closeLabel="Close desktop settings"/>
    <div className="ui-dialog-body ui-list">
      <ListRow icon={<Monitor size={16}/>} title="Local saves" subtitle={deviceIssue() || (saved ? "Changes saved on this computer." : "Island edits are saved on this computer.")}/>
      <ListRow icon={<Cloud size={16}/>} title="Cloud saves"
        subtitle={!currentPlayer() ? "Sign in under Account to sync." : status.lastSync ? "Last checked " + new Date(status.lastSync).toLocaleTimeString() : "No cloud sync this session."}/>
      <label className="ui-field">Sync schedule
        <select value={prefs.sync} onChange={e=>preference("sync", e.target.value as DesktopPreferences["sync"])}>
          <option value="hourly">Every hour</option><option value="manual">Manual only</option><option value="off">Off</option>
        </select>
      </label>
      <label className="ui-field">Graphics
        <select value={prefs.graphics} onChange={e=>preference("graphics", e.target.value as DesktopPreferences["graphics"])}>
          <option value="balanced">Balanced</option><option value="low">Low Impact</option>
        </select>
      </label>
      <label className="ui-field">Cloud visuals
        <select value={prefs.clouds} onChange={e=>preference("clouds", e.target.value as DesktopPreferences["clouds"])}>
          <option value="full">Full</option><option value="simplified">Simplified</option><option value="off">Off</option>
        </select>
      </label>
      <label className="ui-field">Shadows
        <select value={String(prefs.shadows)} onChange={e=>preference("shadows", e.target.value==="true")}>
          <option value="true">On</option><option value="false">Off</option>
        </select>
      </label>
      <label className="ui-field">Foreground frame limit
        <select value={prefs.frameCap} onChange={e=>preference("frameCap", e.target.value === "30" ? 30 : 60)}>
          <option value="30">30 FPS</option><option value="60">60 FPS</option>
        </select>
      </label>
      {(message || status.message) && <p role="status">{message || status.message}</p>}
      {status.conflicts.length > 0 && <p>Open Account to compare the conflicting copies.</p>}
    </div>
    <footer className="ui-dialog-foot">
      <Button icon={<RefreshCw size={16}/>} label={checking || status.busy ? "Syncing" : "Sync now"} variant="primary" disabled={!ready} onClick={()=>void run()}/>
      {status.updates && <Button icon={<Sliders size={16}/>} label="Open cloud saves" disabled={!ready} onClick={()=>void run(true)}/>}
      <Button icon={<X size={16}/>} label="Done" onClick={close}/>
    </footer>
  </GameDialog>;
}
