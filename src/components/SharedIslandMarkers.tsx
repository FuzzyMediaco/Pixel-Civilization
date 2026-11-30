import { useEffect, useRef, type RefObject } from "react";
import { MapPin } from "lucide-react";
import type { SharedMapMarker } from "../game/useSharedIsland";
import type { PixelWorldRenderer } from "../game/worldRenderer";

export function SharedIslandMarkers({ markers, renderer }: {
  markers: SharedMapMarker[];
  renderer: RefObject<PixelWorldRenderer | null>;
}) {
  const nodes = useRef(new Map<string, HTMLSpanElement>());
  const current = useRef(markers);
  current.current = markers;
  useEffect(() => {
    let frame = 0;
    const position = () => {
      for (const marker of current.current) {
        const node = nodes.current.get(marker.id);
        if (!node) continue;
        const point = renderer.current?.projectSharedTile(marker.gx, marker.gz);
        node.hidden = !point;
        if (point) node.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -100%)`;
      }
      frame = requestAnimationFrame(position);
    };
    position();
    return () => cancelAnimationFrame(frame);
  }, [renderer]);

  return <div className="pc-shared-markers" aria-hidden="true">
    {markers.map(marker => <span key={marker.id} ref={node => {
      if (node) nodes.current.set(marker.id, node);
      else nodes.current.delete(marker.id);
    }} hidden className={"pc-shared-marker" + (marker.ping ? " is-pin" : "")}>
      {marker.ping && <MapPin size={15} />}{marker.label}
    </span>)}
  </div>;
}
