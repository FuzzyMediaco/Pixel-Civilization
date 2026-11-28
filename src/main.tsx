// Start the opening scene first; the game bundle loads behind it.
import { startOpening } from "./opening/opening";

const opening = startOpening();
void import("./boot").then(({ boot }) => boot(opening));
