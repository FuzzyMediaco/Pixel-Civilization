import { mergeConfig } from "vite";
import appConfig from "../../vite.config.ts";

export default mergeConfig(appConfig, {
  plugins: [{
    name: "sculpt-check-starting-city",
    enforce: "pre",
    transform(source, id) {
      if (!id.endsWith("/src/App.tsx")) return;
      const initial = "useState<GameState>(() => unlockSky(initialIsland.city))";
      if (!source.includes(initial)) throw new Error("Could not set the Sculpt check's starting city");
      return source.replace(initial, `useState<GameState>(() => {
        const flags = new URLSearchParams(location.search);
        const mode = flags.has("godtest") ? "god" : flags.has("realtest") ? "real" : undefined;
        const city = unlockSky(mode ? loadModeState(mode, initialIsland.city.exampleWorldId) : initialIsland.city);
        if (mode) {
          city.timeOfDay = 11;
          city.timeLocked = true;
          city.weather = "clear";
          city.weatherLocked = true;
        }
        return city;
      })`);
    },
  }],
});
