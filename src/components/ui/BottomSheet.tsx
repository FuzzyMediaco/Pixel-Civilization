import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";

type ResizableHeight = "peek" | "half" | "full";
export type SheetHeight = ResizableHeight | "fit" | "content" | "viewport";
const ORDER: readonly ResizableHeight[] = ["peek", "half", "full"];
const ANIM_MS = 190;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

/**
 * Keeps an exiting bottom sheet mounted long enough for its smooth slide-down
 * compositor animation while immediately disabling pointer/keyboard interaction
 * on the outgoing sheet, and restores focus cleanly when dismissed.
 */
export function AnimatedSheetHost({
  activeKey,
  navigationPanel,
  children,
}: {
  activeKey: string | null;
  navigationPanel?: string;
  children: React.ReactNode;
}) {
  const [renderedKey, setRenderedKey] = useState<string | null>(activeKey);
  const [renderedNode, setRenderedNode] = useState<React.ReactNode>(children);
  const [exiting, setExiting] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (activeKey) {
      const focused = document.activeElement;
      const toggle = navigationPanel
        ? document.querySelector<HTMLButtonElement>(`button[data-panel-toggle="${navigationPanel}"]`)
        : null;
      if (toggle && (renderedKey || focused === document.body || focused?.closest("[data-panel-toggle]"))) {
        openerRef.current = toggle;
      } else if (!renderedKey && focused instanceof HTMLElement) {
        openerRef.current = focused;
      }
      setRenderedKey(activeKey);
      setRenderedNode(children);
      setExiting(false);
    } else if (renderedKey) {
      if (prefersReducedMotion()) {
        setRenderedKey(null);
        setRenderedNode(null);
        setExiting(false);
        const opener = openerRef.current;
        openerRef.current = null;
        if (opener && opener.isConnected) opener.focus({ preventScroll: true });
      } else {
        setExiting(true);
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          setRenderedKey(null);
          setRenderedNode(null);
          setExiting(false);
          const opener = openerRef.current;
          openerRef.current = null;
          if (opener && opener.isConnected) opener.focus({ preventScroll: true });
        }, ANIM_MS);
      }
    }
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [activeKey, navigationPanel]);

  // Keep live children props fresh whenever activeKey is present
  useEffect(() => {
    if (activeKey && activeKey === renderedKey) {
      setRenderedNode(children);
    }
  }, [activeKey, renderedKey, children]);

  if (!renderedKey || !renderedNode) return null;

  return (
    <div
      className={"ui-sheet-stage" + (exiting ? " is-exiting" : "")}
      data-exiting={exiting ? "true" : "false"}
      aria-hidden={exiting || undefined}
      inert={exiting}
    >
      {renderedNode}
    </div>
  );
}

/**
 * Transparent sheet with native scrolling and an independently sized body.
 * With a height handler, the grip also offers manual resizing. Otherwise it dismisses.
 * Content-sized sheets measure their rail, dock and body so height can animate on mobile browsers.
 */
export function BottomSheet({
  id,
  title,
  subtitle,
  height,
  onHeightChange,
  onClose,
  onBack,
  closeLabel = "Close",
  context,
  header,
  headerLead,
  headerTrail,
  dock,
  hideTitle,
  scrollKey,
  children,
}: {
  id: string;
  title: string;
  subtitle?: string;
  height: SheetHeight;
  onHeightChange?: (h: ResizableHeight) => void;
  onClose: () => void;
  onBack?: () => void;
  closeLabel?: string;
  context?: boolean;
  header?: React.ReactNode;
  headerLead?: React.ReactNode;
  headerTrail?: React.ReactNode;
  dock?: React.ReactNode;
  hideTitle?: boolean;
  scrollKey?: string;
  children: React.ReactNode;
}) {
  const sheetRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const suppressGripClick = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    lastT: number;
    velY: number;
    startH: number;
  } | null>(null);
  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [scrollKey]);

  useLayoutEffect(() => {
    const sheet = sheetRef.current, rail = railRef.current, dock = dockRef.current;
    const body = bodyRef.current, content = body?.firstElementChild;
    if ((height !== "fit" && height !== "content") || !sheet || !rail || !body || !(content instanceof HTMLElement)) return;

    const measure = () => {
      const bodyStyle = getComputedStyle(body);
      const padding = parseFloat(bodyStyle.paddingBlockStart) + parseFloat(bodyStyle.paddingBlockEnd);
      const gaps = parseFloat(getComputedStyle(sheet).rowGap) * (dock ? 2 : 1);
      const measured = rail.offsetHeight + (dock?.offsetHeight ?? 0) + content.offsetHeight + padding + gaps;
      sheet.style.setProperty("--ui-sheet-fit-height", measured + "px");
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    if (dock) observer.observe(dock);
    observer.observe(content);
    return () => {
      observer.disconnect();
      sheet.style.removeProperty("--ui-sheet-fit-height");
    };
  }, [height, Boolean(dock)]);

  const [entered, setEntered] = useState(prefersReducedMotion);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) {
      setEntered(true);
      return;
    }
    setEntered(false);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [id]);

  const onSectionKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
    const target = e.target;
    if (target instanceof HTMLInputElement && target.value) return;
    e.preventDefault();
    (onBack ?? onClose)();
  };

  const resetDragVisuals = () => {
    const el = sheetRef.current;
    if (!el) return;
    el.classList.remove("is-dragging");
    el.style.removeProperty("transform");
    el.style.removeProperty("opacity");
    el.style.removeProperty("height");
  };

  const beginDrag = (e: React.PointerEvent) => {
    if (!e.isPrimary || (e.button !== 0 && e.pointerType === "mouse")) return;
    suppressGripClick.current = false;
    const el = sheetRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      lastY: e.clientY,
      lastT: performance.now(),
      velY: 0,
      startH: rect.height,
    };
    el.classList.add("is-dragging");
    const grip = (e.target as Element).closest(".ui-sheet-grip-btn");
    const target = grip ?? e.currentTarget;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // The pointer may already have been cancelled by the browser.
    }
  };

  const moveDrag = (e: React.PointerEvent) => {
    const d = dragRef.current;
    const el = sheetRef.current;
    if (!d || !el || d.pointerId !== e.pointerId) return;

    const dy = e.clientY - d.startY;
    const now = performance.now();
    d.velY = (e.clientY - d.lastY) / Math.max(1, now - d.lastT);
    d.lastY = e.clientY;
    d.lastT = now;

    if (dy > 0) {
      el.style.transform = `translate3d(0, ${dy}px, 0)`;
      el.style.opacity = String(Math.max(0.2, 1 - dy / Math.max(140, d.startH * 0.9)));
    } else {
      el.style.removeProperty("transform");
      el.style.removeProperty("opacity");
      if (onHeightChange) {
        const maxH = Math.min(window.innerHeight * 0.76, 660);
        el.style.height = `${Math.round(Math.min(maxH, d.startH - dy))}px`;
      }
    }
  };

  const endDrag = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    const dy = e.clientY - d.startY;
    const vel = d.velY; // positive = downward px/ms
    resetDragVisuals();

    if (Math.abs(dy) < 10) return;
    suppressGripClick.current = true;
    const i = ORDER.findIndex(step => step === height);
    if (dy > 42 || (dy > 18 && vel > 0.55)) {
      onClose();
      return;
    }

    const next = ORDER[i + 1];
    if (next && (dy < -40 || vel < -0.55)) {
      onHeightChange?.(dy < -180 || vel < -1.0 ? "full" : next);
    }
  };

  const cancelDrag = () => {
    dragRef.current = null;
    resetDragVisuals();
  };

  const onGripKeyDown = (e: React.KeyboardEvent) => {
    if (!onHeightChange) return;
    const i = ORDER.findIndex(step => step === height);
    if (e.key === "ArrowUp") {
      e.preventDefault();
      const next = ORDER[i + 1];
      if (next) onHeightChange(next);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const previous = ORDER[i - 1];
      if (previous) onHeightChange(previous);
      else onClose();
    }
  };

  const grip = onHeightChange ? (
    <button
      type="button"
      className="ui-sheet-grip-btn"
      aria-label={`${title} details. Arrow keys resize`}
      title="Swipe up to resize or swipe down to close"
      onKeyDown={onGripKeyDown}
      onClick={e => {
        if (e.detail > 0 && suppressGripClick.current) return;
        onHeightChange(height === "peek" ? "half" : "peek");
      }}
    >
      <span className="ui-sheet-grip" aria-hidden="true" />
    </button>
  ) : <span className="ui-sheet-grip" aria-hidden="true" />;

  return (
    <section
      ref={sheetRef}
      id={id}
      role="region"
      aria-label={title}
      className={
        "ui-sheet" +
        (context ? " is-context" : "") +
        (entered ? " is-entered" : " is-entering")
      }
      data-height={height}
      onKeyDown={onSectionKeyDown}
    >
      <div
        ref={railRef}
        className={"ui-sheet-rail" + (header ? " has-custom-header" : "")}
        onPointerDown={(e) => {
          const control = (e.target as Element).closest("button, input, a, select");
          if (control && !control.matches(".ui-sheet-grip-btn")) return;
          beginDrag(e);
        }}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={cancelDrag}
      >
        {header && grip}
        {headerLead && <div className="ui-sheet-rail-lead">{headerLead}</div>}

        {header ? (
          <div className="ui-sheet-custom-head">{header}</div>
        ) : (
          <div className="ui-sheet-rail-center">
            {grip}
            {!hideTitle && (
              <div className="ui-sheet-shadow-title">
                <h2>{title}</h2>
                {subtitle && <span className="ui-sheet-shadow-sub">{subtitle}</span>}
              </div>
            )}
          </div>
        )}

        {headerTrail && <div className="ui-sheet-rail-trail">{headerTrail}</div>}

        <button
          type="button"
          className="ui-sheet-icon-btn ui-sheet-close"
          aria-label={closeLabel}
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {dock && <div ref={dockRef} className="ui-sheet-dock-wrap">{dock}</div>}

      <div ref={bodyRef} className="ui-sheet-body">
        {height === "content" ? <div className="ui-sheet-content">{children}</div> : children}
      </div>
    </section>
  );
}
