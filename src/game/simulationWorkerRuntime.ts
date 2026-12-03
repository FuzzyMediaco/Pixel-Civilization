import { editIsland } from "./islandEdit";
import { IslandSnapshotDecoder } from "./islandAutosaveProtocol";
import { makeSimulationPatch, runSimulationEdit, type SimulationAdvance, type SimulationResponse, type SimulationWireMessage } from "./simulationWorkerProtocol";
import { stepSimulation, type GameState } from "./simulation";

/** Only one candidate is computed at a time. A subsequent request either acknowledges its
 * predecessor by revision or supplies the explicitly newer, authoritative edited world. */
export class SimulationWorkerRuntime {
  private snapshots = new IslandSnapshotDecoder();
  private world?: GameState;
  private generation = 0;
  private revision = 0;
  private request = 0;

  constructor(private step = stepSimulation, private runEdit = runSimulationEdit) {}

  receiveWire(data: SimulationWireMessage): SimulationResponse | undefined {
    if (!("checkpoint" in data)) return this.receive(data);
    const { generation, request, revision, work } = data;
    if (generation <= this.generation || request <= this.request || data.checkpoint.sequence !== request) {
      return { kind: "rejected", generation, request, revision };
    }
    const received = this.snapshots.receive(data.checkpoint);
    if (!received) return;
    return received.kind === "snapshot" && work
      ? this.receive({ generation, request, revision, ...work, snapshot: received.snapshot.state })
      : { kind: "rejected", generation, request, revision };
  }

  receive(command: SimulationAdvance): SimulationResponse {
    const { generation, request, revision, snapshot, steps, edit } = command;
    const reject: SimulationResponse = { kind: "rejected", generation, request, revision };
    if (request <= this.request || !Number.isSafeInteger(request) || !Number.isSafeInteger(revision) ||
        !Number.isSafeInteger(generation) || generation < this.generation || revision < 0 ||
        (!edit && (!steps?.length || steps.length > 4 || steps.some(({ elapsed }) => !Number.isFinite(elapsed) || elapsed <= 0)))) return reject;
    if (snapshot) {
      if (generation === this.generation && this.world) return reject;
    } else if (!this.world || generation !== this.generation || revision !== this.revision) return reject;
    this.request = request;
    try {
      const before = snapshot ?? this.world!;
      if (edit) {
        const { state, delta, result } = this.runEdit(before, edit);
        const patch = makeSimulationPatch(before, state);
        this.commit(state, generation, revision);
        return { kind: "edited", generation, request, revision: this.revision, patch, delta, result };
      }
      let changed = false;
      const { state: next, delta } = editIsland(before, draft => {
        for (const { elapsed, visible } of steps!) changed = this.step(draft, elapsed, visible) || changed;
      });
      const patch = makeSimulationPatch(before, next);
      this.commit(next, generation, revision);
      return { kind: "advanced", generation, request, revision: this.revision, patch, delta, changed };
    } catch {
      return reject;
    }
  }

  private commit(state: GameState, generation: number, revision: number) {
    this.world = state;
    this.generation = generation;
    this.revision = revision + 1;
  }
}
