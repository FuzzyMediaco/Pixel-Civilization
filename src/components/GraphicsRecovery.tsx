import { useId, useLayoutEffect, useRef } from "react";
import { Box, LoaderCircle, RefreshCw, RotateCw } from "lucide-react";
import { Button } from "./ui";
import "./GraphicsRecovery.css";

export type GraphicsRecoveryPhase = "starting" | "recovering" | "failed";

const COPY: Record<GraphicsRecoveryPhase, { title: string; detail: string }> = {
  starting: { title: "Starting 3D", detail: "Preparing your island." },
  recovering: { title: "Restoring 3D", detail: "Reconnecting to your device’s graphics." },
  failed: { title: "3D graphics unavailable", detail: "Reload the game to try starting 3D again." },
};

export function GraphicsRecovery({ phase, detail, onReload, onRetry, reloading, reloadDisabled }: {
  phase: GraphicsRecoveryPhase;
  detail?: string;
  onReload: () => void;
  onRetry?: () => void;
  reloading?: boolean;
  reloadDisabled?: boolean;
}) {
  const titleId = useId();
  const { title, detail: defaultDetail } = COPY[phase];
  const failed = phase === "failed";
  const modal = phase !== "starting";
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!modal || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [modal]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !failed || reloading || reloadDisabled) return;
    const active = document.activeElement;
    if (active === dialog || !dialog.contains(active)) {
      dialog.querySelector<HTMLButtonElement>("[data-reload-graphics]")?.focus({ preventScroll: true });
    }
  }, [failed, reloading, reloadDisabled]);

  const card = (
      <div className="ui-graphics-recovery-card">
        <span className="ui-graphics-recovery-icon" aria-hidden="true">
          {failed ? <Box size={20} /> : <LoaderCircle size={20} className="ui-graphics-recovery-spinner" />}
        </span>
        <div className="ui-graphics-recovery-message" role={failed ? "alert" : "status"} aria-atomic="true">
          <h1 id={titleId}>{title}</h1>
          <p>{detail || defaultDetail}</p>
        </div>
        {failed && (
          <div className="ui-graphics-recovery-actions">
            <Button label={reloading ? "Saving before reload…" : "Reload game"} icon={<RefreshCw size={17} aria-hidden="true" />}
              variant="primary" data-reload-graphics disabled={reloading || reloadDisabled} onClick={onReload} />
            {onRetry && <Button label="Retry 3D" icon={<RotateCw size={17} aria-hidden="true" />} disabled={reloading} onClick={onRetry} />}
          </div>
        )}
      </div>
  );

  // First-frame loading has no focusable controls and leaves the opening screen's focus alone.
  if (!modal) return <section className="ui-graphics-recovery" aria-labelledby={titleId}>{card}</section>;

  // Graphics loss must sit above any game dialog that was already open.
  return (
    <dialog ref={dialogRef} className="ui-graphics-recovery" aria-labelledby={titleId} onCancel={event => event.preventDefault()}>
      {card}
    </dialog>
  );
}
