import { SimulationWorkerRuntime } from "./simulationWorkerRuntime";
import type { SimulationWireMessage } from "./simulationWorkerProtocol";

const runtime = new SimulationWorkerRuntime();
self.onmessage = ({ data }: MessageEvent<SimulationWireMessage>) => {
  const reply = runtime.receiveWire(data);
  if (reply) self.postMessage(reply);
};
