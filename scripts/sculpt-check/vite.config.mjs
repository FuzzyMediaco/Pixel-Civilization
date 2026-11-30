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
        const city = unlockSky(initialIsland.city);
        const flags = new URLSearchParams(location.search);
        if (flags.has("godtest")) city.mode = "god";
        if (flags.has("realtest")) city.mode = "real";
        if (flags.has("godtest") || flags.has("realtest")) {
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
