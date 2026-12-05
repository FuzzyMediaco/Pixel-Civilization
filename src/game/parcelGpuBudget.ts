import type { BufferGeometry } from "three";
import { geometryBufferBytes } from "./voxelAssetBuffers";

interface ResidentGeometry {
  bytes: number;
  drawnAt: number;
  release: () => void;
}

/** Three can release a geometry's GL buffers without giving up its CPU attributes.
 * A parcel that returns to view uploads those same buffers again. */
export class ParcelGpuBudget {
  private readonly resident = new Map<BufferGeometry, ResidentGeometry>();
  private bytes = 0;
  private evictions = 0;
  private now = 0;

  constructor(private budget: number) {}

  beginFrame(now: number) { this.now = now; }

  drew(geometry: BufferGeometry) {
    const resident = this.resident.get(geometry);
    if (resident) {
      resident.drawnAt = this.now;
      return;
    }
    const bytes = geometryBufferBytes(geometry);
    const release = () => {
      if (this.resident.delete(geometry)) this.bytes -= bytes;
      geometry.removeEventListener("dispose", release);
    };
    this.resident.set(geometry, { bytes, drawnAt: this.now, release });
    this.bytes += bytes;
    geometry.addEventListener("dispose", release);
  }

  trim() {
    if (this.bytes <= this.budget) return;
    // Leave recent views warm during a gesture and never evict a geometry used by
    // the current camera or shadow draw. Spread deletes over subsequent frames.
    const idle = this.bytes > this.budget * 1.3 ? 500 : 1400;
    let removed = 0;
    for (const [geometry, entry] of this.resident) {
      if (this.now - entry.drawnAt < idle) continue;
      geometry.dispose();
      this.evictions++;
      if (this.bytes <= this.budget || ++removed >= 8) break;
    }
  }

  lowerBudget(bytes: number) { this.budget = Math.min(this.budget, bytes); }

  reset() {
    for (const entry of this.resident.values()) entry.release();
  }

  stats() { return { bytes: this.bytes, geometries: this.resident.size, budget: this.budget, evictions: this.evictions }; }
}
