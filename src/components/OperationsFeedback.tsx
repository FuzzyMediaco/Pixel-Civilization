import type { MouseEvent } from "react";
// The first Modernist opening frame cropped to its opaque pixels.
import house from "../assets/operations-house.webp?inline";

export function OperationsHouse() {
  return <img className="pc-operations-house" src={house} alt="" aria-hidden="true" draggable={false}/>;
}

export function OperationsLoading({ label }: { label: string }) {
  return <div className="pc-operations-loading" role="status">
    <OperationsHouse/>
    <span>{label}</span>
    <span className="pc-operations-progress" aria-hidden="true"><i/><i/><i/></span>
  </div>;
}

export function playOperationsRipple(event: MouseEvent<HTMLDialogElement>) {
  const button = event.target instanceof Element ? event.target.closest("button") : null;
  if (!button || button.disabled || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const { left, top, width, height } = button.getBoundingClientRect();
  const origin = event.detail ? [event.clientX - left, event.clientY - top] : [width / 2, height / 2];
  button.querySelector(".pc-operations-ripple")?.remove();
  const ripple = document.createElement("span");
  ripple.className = "pc-operations-ripple";
  ripple.setAttribute("aria-hidden", "true");
  ripple.style.setProperty("--pc-press-x", origin[0] + "px");
  ripple.style.setProperty("--pc-press-y", origin[1] + "px");
  ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
  ripple.addEventListener("animationcancel", () => ripple.remove(), { once: true });
  button.append(ripple);
}
