import { mergeConfig } from "vite";
import appConfig from "../../vite.config.ts";

export default mergeConfig(appConfig, {
  plugins: [{
    name: "sculpt-check-starting-city",
    enforce: "pre",
    transform(source, id) {
      if (!id.endsWith("/src/App.tsx")) return;
      const initial = /useState<GameState>\(\(\) => ((?:shared \? initialIsland\.city : )?unlockSky\(initialIsland\.city\))\)/;
      if (!initial.test(source)) throw new Error("Could not set the Sculpt check's starting city");
      return source.replace(initial, (_match, startNormally) => `useState<GameState>(() => {
        const flags = new URLSearchParams(location.search);
        const mode = flags.has("godtest") ? "god" : flags.has("realtest") ? "real" : undefined;
        if (!mode) return ${startNormally};
        const city = unlockSky(loadModeState(mode, initialIsland.city.exampleWorldId));
        city.timeOfDay = 11;
        city.timeLocked = true;
        city.weather = "clear";
        city.weatherLocked = true;
        return city;
      })`);
    },
  }],
});
