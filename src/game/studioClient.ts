import { emptyStudio, studioModelKey, validateStudio } from "./studioContent.mjs";

export type VoxelEdit = [number, number, number, string | null];
export interface StudioContent {
  labels: Record<string,string>;
  columns: 4 | 5 | 6;
  tapSize: 44 | 48;
  models: Record<string,VoxelEdit[]>;
}
const cacheKey = "pixelciv-published-studio";
const empty = emptyStudio() as StudioContent;
let content = empty;
try {
  const saved=localStorage.getItem(cacheKey);
  if(saved) content=validateStudio(JSON.parse(saved)) as StudioContent;
} catch {}
export const studioLayout = content;
export const studioLabel = (key: string, fallback: string) => content.labels[key] ?? fallback;
export const studioVoxels = (id: string, level: number, variant: number) => content.models[studioModelKey(id,level,variant)] ?? [];
export async function cacheStudioForNextLaunch() {
  try {
    const reply = await fetch("/api/studio/catalog",{signal:AbortSignal.timeout(3500)});
    if (!reply.ok) return;
    const received=await reply.json();
    localStorage.setItem(cacheKey,JSON.stringify(validateStudio(received.content)));
  } catch { /* A local copy is available offline. */ }
}
