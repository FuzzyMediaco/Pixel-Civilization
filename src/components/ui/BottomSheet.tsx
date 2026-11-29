import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";

export type SheetHeight = "peek" | "half" | "full";
const ORDER: SheetHeight[] = ["peek", "half", "full"];
const ANIM_MS = 210;
const SCROLL_GESTURE_DISTANCE = 12;
const NATIVE_DRAG_CONTROL = "input:is([type=range], [type=color], [type=number]), select, textarea, [contenteditable]:not([contenteditable=false]), [role=slider]";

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
 * Compact, gesture-driven floating bottom sheet:
 * - No bulky opaque header bar: slim integrated drag grip + subtle shadowed title above dock.
 * - Direct DOM-ref drag tracking (zero React re-renders during pointermove).
 * - Scroll toward more content to expand, or drag the handle to resize or dismiss.
 * - Accessible keyboard resizing (ArrowUp / ArrowDown / Escape) and screen-reader close button.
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
  onHeightChange: (h: SheetHeight) => void;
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
  const bodyRef = useRef<HTMLDivElement>(null);
  const suppressGripClick = useRef(false);
  const suppressScrollClick = useRef(false);
  const scrollStart = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [scrollKey]);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastY: number;
    lastT: number;
    velY: number;
    startH: number;
    fromScroll: boolean;
    dragging: boolean;
  } | null>(null);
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

  // Escape goes back from a submenu and dismisses the top-level sheet.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      const target = e.target;
      if (target instanceof HTMLInputElement && target.value) return;
      e.preventDefault();
      (onBack ?? onClose)();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBack, onClose]);

  const startScrollGesture = (event: React.TouchEvent) => {
    scrollStart.current = null;
    const target = event.target as Element;
    if (height === "full" || event.touches.length !== 1 || target.closest(NATIVE_DRAG_CONTROL) ||
      !target.closest(".ui-sheet-body, .ui-sheet-dock-wrap")) return;
    const touch = event.touches[0];
    scrollStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const expandOnTouchScroll = (event: React.TouchEvent) => {
    const start = scrollStart.current;
    if (!start || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const up = start.y - touch.clientY;
    const across = Math.abs(start.x - touch.clientX);
    if (Math.max(Math.abs(up), across) < SCROLL_GESTURE_DISTANCE) return;
    scrollStart.current = null;
    if (height === "full" || up <= across) return;
    // Let the browser continue the pan. Only disarm the click from this touch.
    suppressScrollClick.current = true;
    onHeightChange("full");
  };

  const resetDragVisuals = () => {
    const el = sheetRef.current;
    if (!el) return;
    el.classList.remove("is-dragging");
    el.style.removeProperty("transform");
    el.style.removeProperty("opacity");
    el.style.removeProperty("height");
  };

  const beginDrag = (e: React.PointerEvent, fromScroll: boolean) => {
    if (!e.isPrimary || (e.button !== 0 && e.pointerType === "mouse")) return;
    suppressGripClick.current = false;
    const el = sheetRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastY: e.clientY,
      lastT: performance.now(),
      velY: 0,
      startH: rect.height,
      fromScroll,
      dragging: !fromScroll,
    };
    if (!fromScroll) {
      el.classList.add("is-dragging");
      try {
        const grip = (e.target as Element).closest(".ui-sheet-grip-btn");
        (grip ?? e.currentTarget).setPointerCapture(e.pointerId);
      } catch {
        // ignore capture issues
      }
    }
  };

  const moveDrag = (e: React.PointerEvent) => {
    const d = dragRef.current;
    const el = sheetRef.current;
    if (!d || !el || d.pointerId !== e.pointerId) return;

    const dy = e.clientY - d.startY;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    d.velY = (e.clientY - d.lastY) / dt; // px/ms
    d.lastY = e.clientY;
    d.lastT = now;

    if (d.fromScroll && !d.dragging) {
      const body = bodyRef.current;
      // Only hijack downward pull from scroll top
      if (dy > 8 && dy > Math.abs(e.clientX - d.startX) && (!body || body.scrollTop <= 1)) {
        d.dragging = true;
        d.startY = e.clientY;
        el.classList.add("is-dragging");
      } else {
        return;
      }
    }

    const effDy = e.clientY - d.startY;
    const vh = window.innerHeight || 800;
    const maxH = Math.min(vh * 0.78, 680);

    if (effDy > 0) {
      el.style.transform = `translate3d(0, ${effDy}px, 0)`;
      el.style.opacity = String(Math.max(0.2, 1 - effDy / Math.max(140, d.startH * 0.9)));
    } else {
      // Dragging upward: grow toward half/full smoothly
      const nextH = Math.min(maxH, d.startH - effDy);
      el.style.height = `${Math.round(nextH)}px`;
      el.style.transform = "translate3d(0, 0, 0)";
      el.style.opacity = "1";
    }
  };

  const endDrag = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    const wasDragging = d.dragging;
    const dy = e.clientY - d.startY;
    const vel = d.velY; // positive = downward px/ms
    resetDragVisuals();

    if (!wasDragging) return;

    if (Math.abs(dy) < 10) return;
    suppressGripClick.current = true;
    const i = ORDER.indexOf(height);
    if (dy > 42 || (dy > 18 && vel > 0.55)) {
      onClose();
      return;
    }

    // Fast flick up or dragged up
    if (vel < -0.55 || dy < -120) {
      onHeightChange(dy < -180 || vel < -1.0 ? "full" : ORDER[Math.min(2, i + 1)]);
      return;
    }
    if (dy < -40) {
      onHeightChange(ORDER[Math.min(2, i + 1)]);
    }
  };

  const cancelDrag = () => {
    dragRef.current = null;
    resetDragVisuals();
  };

  const onGripKeyDown = (e: React.KeyboardEvent) => {
    const i = ORDER.indexOf(height);
    if (e.key === "ArrowUp") {
      e.preventDefault();
      onHeightChange(ORDER[Math.min(2, i + 1)]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (i === 0) onClose();
      else onHeightChange(ORDER[i - 1]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onHeightChange(height === "peek" ? "half" : height === "half" ? "full" : "peek");
    }
  };

  const grip = (
    <button
      type="button"
      className="ui-sheet-grip-btn"
      aria-label={`${title} sheet height: ${height}. Scroll or swipe up to expand. Arrow keys resize`}
      title="Swipe up/down to resize or close"
      onKeyDown={onGripKeyDown}
      onClick={e => {
        if (e.detail > 0 && suppressGripClick.current) return;
        onHeightChange(height === "peek" ? "half" : "peek");
      }}
    >
      <span className="ui-sheet-grip" aria-hidden="true" />
    </button>
  );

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
      onPointerDownCapture={() => { suppressScrollClick.current = false; }}
      onTouchStartCapture={startScrollGesture}
      onTouchMoveCapture={expandOnTouchScroll}
      onTouchEndCapture={() => { scrollStart.current = null; }}
      onTouchCancelCapture={() => { scrollStart.current = null; }}
      onWheelCapture={event => {
        if (height !== "full" && !event.ctrlKey && !event.shiftKey && event.deltaY > Math.abs(event.deltaX) &&
          !(event.target as Element).closest(NATIVE_DRAG_CONTROL)) onHeightChange("full");
      }}
      onClickCapture={event => {
        if (!suppressScrollClick.current || event.detail === 0) return;
        suppressScrollClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {/* Slim floating header + drag handle (no bulky card box) */}
      <div
        className={"ui-sheet-rail" + (header ? " has-custom-header" : "")}
        onPointerDown={(e) => {
          const control = (e.target as Element).closest("button, input, a, select");
          if (control && !control.matches(".ui-sheet-grip-btn")) return;
          beginDrag(e, false);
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
          className={header ? "ui-sheet-icon-btn" : "ui-sheet-sr-close"}
          aria-label={closeLabel}
          onClick={onClose}
        >
          {header ? <X size={18} aria-hidden="true" /> : closeLabel}
        </button>
      </div>

      {dock && (
        <div
          className="ui-sheet-dock-wrap"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button, input, a, select, [role='slider']")) return;
            beginDrag(e, false);
          }}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={cancelDrag}
        >
          {dock}
        </div>
      )}

      <div
        ref={bodyRef}
        className="ui-sheet-body"
        onScroll={event => {
          if (height !== "full" && event.currentTarget.scrollTop > 0) onHeightChange("full");
        }}
        onPointerDown={(e) => {
          if ((e.target as Element).closest("input, select, button, summary, a, textarea")) return;
          beginDrag(e, true);
        }}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={cancelDrag}
      >
        {children}
      </div>
    </section>
  );
}
