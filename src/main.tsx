import { startOpening, type OpeningController } from "./opening/opening";
import { StartupIssue } from "./startupIssue";
import "./startup.css";

const feedback = document.getElementById("startup-recovery")!;
const reload = feedback.querySelector("a")!;
reload.href = location.href;
reload.addEventListener("click", event => {
  event.preventDefault();
  location.reload();
});

let opening: OpeningController | undefined;
function failed(error: unknown) {
  console.error("Pixel Civilization could not start.", error);
  opening?.dispose();
  feedback.querySelector("p")!.textContent = error instanceof StartupIssue
    ? error.message
    : "Pixel Civilization couldn’t open. Reload to try again.";
  feedback.classList.add("startup-failed");
  feedback.hidden = false;
}

async function start() {
  opening = startOpening();
  const { boot } = await import("./boot");
  await boot(opening, {
    ready: () => { feedback.hidden = true; },
    loading: () => { feedback.hidden = false; },
    failed,
  });
}

void start().catch(failed);
