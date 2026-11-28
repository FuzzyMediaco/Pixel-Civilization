import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

function prepareOfflineAssets(): Plugin {
  return {
    name: "prepare-offline-assets",
    writeBundle(options) {
      const output = path.resolve(options.dir ?? "dist");
      const strayDir = path.join(output, "assets/aistudio");
      if (fs.existsSync(strayDir)) {
        fs.rmSync(strayDir, { recursive: true, force: true });
      }
      // The first visit must cache the code needed to open an island offline.
      const assets = fs.readdirSync(path.join(output, "assets")).sort();
      // The five starter civic comparisons also work on a first offline visit to a different era.
      // Additional catalog sheets and interactive geometry keep the existing on-demand caching.
      const civicSheet = /^era-sheet-(public_library|post_offices|courthouses|city_offices|banks)-.+\.webp$/;
      const compiled = assets.filter(name => /\.(js|css|woff2)$/.test(name) || civicSheet.test(name));
      const optionalArt = new Set(compiled.filter(name => /^(romePilot-|pack-|periodArchitecture-)/.test(name)));
      const opening = ["opening/title.webp", "opening/island.webp", "opening/island.json", "opening/house.json"];
      const urls = (files: Iterable<string>, prefix = "/assets/") => Array.from(files, name => JSON.stringify(prefix + name)).join(",");
      const hash = createHash("sha256").update(compiled.join("\n"));
      for (const page of fs.readdirSync(output).filter(name => name.endsWith(".html")).sort()) {
        hash.update(fs.readFileSync(path.join(output, page)));
      }
      for (const asset of ["sw.js", "ui/typography.css", "ui/dm-sans-latin.woff2", ...opening]) {
        hash.update(fs.readFileSync(path.join(output, asset)));
      }
      const edition = hash.digest("hex").slice(0, 16);
      const workerPath = path.join(output, "sw.js");
      const worker = fs.readFileSync(workerPath, "utf8")
        .replace('"pixel-civ-shell-dev"', JSON.stringify("pixel-civ-shell-" + edition))
        .replace("/* optional art */", urls(optionalArt))
        .replace("/* opening art */", urls(opening, "/"))
        .replace("/* compiled files */", urls(compiled.filter(name => !optionalArt.has(name))));
      fs.writeFileSync(workerPath, worker);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), prepareOfflineAssets()],
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
    watch: {
      ignored: ["**/dist/**", "**/.aistudio/**", "**/public/assets/aistudio/**"],
    },
  },
  build: {
    outDir: "dist",
    target: "es2022",
    sourcemap: false,
    rolldownOptions: { input: { island: "index.html", guide: "field-guide.html", handbook: "handbook.html", gallery: "gallery.html", downloads: "downloads.html", privacy:"privacy.html", support:"support.html", accountDeletion:"account-deletion.html", periodLibrary:"eras.html", romeReview: "rome-review.html" } },
    emptyOutDir: true,
  },
});
