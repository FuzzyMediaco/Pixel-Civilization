const pilot = document.querySelector<HTMLElement>("#desktop-pilot");
if (pilot) void fetch("/api/account/desktop/access", { cache: "no-store", credentials: "same-origin" })
  .then(response => response.ok ? response.json() : null)
  .then(status => {
    if (!status?.eligible) return;
    pilot.hidden = false;
    const button = pilot.querySelector<HTMLAnchorElement>("a");
    if (button && status.ready) {
      button.hidden = false;
      const note = pilot.querySelector("small");
      if (note && Number.isFinite(status.bytes)) note.textContent += " · " + (status.bytes / 1e6).toFixed(1) + " MB";
    }
    const readiness = pilot.querySelector<HTMLElement>("[data-install-status]");
    if (readiness) readiness.hidden = status.ready;
  }).catch(() => {});
