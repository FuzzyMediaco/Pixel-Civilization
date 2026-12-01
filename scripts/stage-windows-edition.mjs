import { cp, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { windowsCoreAsset, writeOfflineIndex } from "./offline-index.mjs";

const source = resolve("dist");
const target = resolve("desktop-dist");
await cp(source, target, { recursive: true, filter: path => {
  const name = path.slice(source.length + 1).replaceAll("\\", "/");
  return name !== "offline-windows-index.json" && windowsCoreAsset(name);
}});
await writeOfflineIndex(target);
const {files} = JSON.parse(await readFile(resolve(target, "offline-index.json"), "utf8"));
console.log("Windows core edition: " + files.reduce((size, file)=>size+file.size,0) + " bytes");
