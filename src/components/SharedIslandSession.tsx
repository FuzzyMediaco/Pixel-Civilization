import { useEffect, useRef, useState, type ReactNode } from "react";
import { Globe2 } from "lucide-react";
import { readSharedRoute, sharedDestination, type SharedRoute } from "../game/sharedNavigation";
import { sharedRequest } from "../game/sharedClient";
import { useSharedIsland, type SharedIslandConnection } from "../game/useSharedIsland";
import { SharedInvitationDialog } from "./SharedIslandsLobby";
import { GameDialog } from "./GameDialog";
import { Button, DialogHeader } from "./ui";

export type SharedIslandNavigation = {
  enabled: boolean;
  regionEnabled: boolean;
  open: (route: SharedRoute) => void;
  leave: () => void;
};

type RenderIsland = (navigation: SharedIslandNavigation, connection?: SharedIslandConnection) => ReactNode;

export function SharedIslandSession({ children }: { children: RenderIsland }) {
  const [access, setAccess] = useState<"loading" | "enabled" | "disabled">("loading");
  const [regionEnabled, setRegionEnabled] = useState(false);
  const [route, setRoute] = useState(() => readSharedRoute(location.hash));
  const soloHash = useRef(route ? "" : location.hash);

  useEffect(() => {
    const controller = new AbortController();
    if (location.protocol === "file:" || navigator.userAgent.includes("PixelCivilizationOffline")) {
      setAccess("disabled");
    } else {
      sharedRequest<{ enabled: boolean; regionEnabled?: boolean }>("status", undefined, controller.signal)
        .then(result => {
          if (controller.signal.aborted) return;
          setAccess(result.enabled ? "enabled" : "disabled");
          setRegionEnabled(result.regionEnabled === true);
        })
        .catch(() => { if (!controller.signal.aborted) setAccess("disabled"); });
    }

    const follow = () => {
      const next = readSharedRoute(location.hash);
      if (next) window.dispatchEvent(new Event("pixel-save-before-switch"));
      else soloHash.current = location.hash;
      setRoute(next);
    };
    window.addEventListener("hashchange", follow);
    return () => { controller.abort(); window.removeEventListener("hashchange", follow); };
  }, []);

  function open(next: SharedRoute) {
    window.dispatchEvent(new Event("pixel-save-before-switch"));
    history.pushState(null, "", sharedDestination(next));
    setRoute(next);
  }

  function leave() {
    history.replaceState(null, "", soloHash.current || location.pathname + location.search);
    setRoute(null);
  }

  const navigation = { enabled: access === "enabled", regionEnabled, open, leave };
  if (!route) return children(navigation);
  if (access === "enabled" && !route.token) return <LiveSharedIsland key={route.id} routeId={route.id} navigation={navigation}>{children}</LiveSharedIsland>;
  return <>
    {children(navigation)}
    {access === "enabled" && route.token && <SharedInvitationDialog key={route.id + route.token} route={{ id: route.id, token: route.token }}
      onDismiss={leave} onAccept={() => {
        history.replaceState(null, "", sharedDestination({ id: route.id }));
        setRoute({ id: route.id });
      }} />}
    {access === "disabled" && <GameDialog label="Shared Islands unavailable" className="ui-dialog pc-shared-dialog" onDismiss={leave}>
      <DialogHeader title="Shared Islands" icon={<Globe2 size={20} />} closeLabel="Return to your island" onClose={leave} />
      <div className="ui-dialog-body pc-shared-content"><p role="status">Shared Islands are unavailable on this connection.</p>
        <Button label="Return to my island" onClick={leave} /></div>
    </GameDialog>}
  </>;
}

function LiveSharedIsland({ routeId, navigation, children }: {
  routeId: string;
  navigation: SharedIslandNavigation;
  children: RenderIsland;
}) {
  const connection = useSharedIsland(routeId);
  if (connection.snapshot) return children(navigation, connection);
  return <>
    {children(navigation)}
    <GameDialog label="Opening shared island" className="ui-dialog pc-shared-dialog" onDismiss={navigation.leave}>
      <DialogHeader title={connection.room?.name ?? "Shared island"} icon={<Globe2 size={20} />}
        closeLabel="Return to your island" onClose={navigation.leave} />
      <div className="ui-dialog-body pc-shared-content">
        <p role="status">{connection.notice || "Opening the latest island revision…"}</p>
        {connection.status === "closed" && <Button label="Retry" variant="primary" onClick={connection.retry} />}
      </div>
    </GameDialog>
  </>;
}
