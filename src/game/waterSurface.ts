import * as THREE from "three";
import { GRID_SIZE } from "./mapBounds";
import { maskOceanFragment } from "./oceanColumnMask";
import { SEA, type TerrainCell } from "./terrain";
import { TILE_SIZE, VOXEL_SIZE } from "./voxelCore";

export const WATER_SURFACE_MIN_DEPTH = 0.02;
export const atSeaLevel = (level: number) => Math.abs(level - SEA) < 0.035;

/** Coastal accounting already puts the parcel at the tide. Older river columns can still retain the brush's lower grade. */
export const riverReachesTide = (cell: TerrainCell) => atSeaLevel(cell.waterLevel) && cell.depth > WATER_SURFACE_MIN_DEPTH &&
  (cell.water === "salt" || cell.water === "fresh" && cell.form === "river");

export function drawWaterLevel(wet: boolean, ground: number, level: number, seaPlane: boolean, tidalRiver: boolean) {
  if (tidalRiver) level = Math.max(SEA, level);
  if (!wet || level - ground <= WATER_SURFACE_MIN_DEPTH) return -Infinity;
  return seaPlane && ground < SEA - 0.01 && atSeaLevel(level) ? SEA : level;
}

export interface WaterSurfaceUniforms {
  uTime: THREE.IUniform<number>;
  uDaylight: THREE.IUniform<number>;
  uCoast: THREE.IUniform<THREE.Texture | null>;
  uBeachSurf: THREE.IUniform<THREE.Texture | null>;
  uWorksMask: THREE.IUniform<THREE.Texture>;
  uOceanColumnMask: THREE.IUniform<THREE.Texture>;
}

/** Both water meshes sample the same world-space wave, shore distance and lighting. */
export function createWaterSurfaceMaterial(uniforms: WaterSurfaceUniforms, seaPlane = false) {
  const size = GRID_SIZE * TILE_SIZE;
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms },
    transparent: true,
    forceSinglePass: true,
    side: seaPlane ? THREE.FrontSide : THREE.DoubleSide,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uWorksMask;
      uniform sampler2D uOceanColumnMask;
      uniform float uTime;
      uniform float uDaylight;
      varying vec3 vWorldPos;

      uniform sampler2D uCoast;
      uniform sampler2D uBeachSurf;
      float islandMargin(vec2 p){
        vec2 uv=p/${size.toFixed(1)}+.5;
        if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return -36.;
        return texture2D(uCoast,uv).r*48.-36.;
      }

      void main() {
        vec2 water = vWorldPos.xz;
        vec2 vWorksXZ = water;
        ${seaPlane ? maskOceanFragment : `
          vec2 previewUV = water / ${size.toFixed(1)} + 0.5;
          float oceanPreview = texture2D(uWorksMask, previewUV).a;
        `}
        float m = islandMargin(water);

        float offshore = -(m + 2.2);
        float shallows = 1.0 - smoothstep(0.0, 8.0, offshore);
        vec3 col = vec3(0.15, 0.53, 0.80) + shallows * vec3(0.065, 0.124, 0.090);

        // Long wind-driven ripples. Fade unresolved crests at island-wide zoom.
        float along = dot(water, vec2(0.63, 0.12));
        float across = dot(water, vec2(-0.42, 2.16));
        float bend = sin(along * 0.78 + across * 0.43);
        float phase = across + bend * 0.68 - uTime * 1.5;
        float resolved = 1.0 - smoothstep(0.4, 2.6, fwidth(phase));
        float crest = smoothstep(0.56, 1.0, sin(phase)) * smoothstep(0.05, 0.92, sin(along + bend + uTime * 0.29));
        col += resolved * crest * vec3(0.045, 0.053, 0.044);

        float shoreBand = abs(m + 1.85 + sin(uTime * 1.55 + dot(water, vec2(0.2, 0.17))) * 0.55);
        float baseAA = clamp(fwidth(m) * 0.5, 0.12, 2.5);
        float surf = (1.0 - oceanPreview) * (1.0 - smoothstep(0.035, 0.11, abs(vWorldPos.y - (${SEA.toFixed(2)}))));
        float foam = surf * (1.0 - smoothstep(max(0.0, 0.67 - baseAA), 0.67 + baseAA, shoreBand)) / max(1.0, baseAA);
        vec3 naturalShore = mix(col, vec3(0.90, 0.97, 1.0), foam * 0.46);
        float beach = surf * texture2D(uBeachSurf, water / ${size.toFixed(1)} + 0.5).r;
        float opacity = 1.0;
        float shoreAA = clamp(fwidth(m) * 0.55, 0.045, 1.25);
        if (beach > 0.0) {
          // Signed distance to the actual wet/dry boundary in world metres. Both
          // the swash and the intermittent outer breaker bend around the same bank.
          const float pitch = ${VOXEL_SIZE.toFixed(2)};
          float gridFade = 1.0 - smoothstep(pitch * 0.40, pitch, max(fwidth(water.x), fwidth(water.y)));
          vec2 centre = (floor(water / pitch) + 0.5) * pitch;
          offshore = mix(offshore, -(islandMargin(centre) + 2.2), gridFade);
          float shoal = 1.0 - smoothstep(0.0, 7.5, offshore);
          col = mix(col, vec3(0.44, 0.80, 0.79), shoal * 0.43);
          col = mix(col, vec3(0.67, 0.83, 0.73), 0.26 * (1.0 - smoothstep(0.15, 1.75, offshore)));
          float drift = dot(water, vec2(0.32, -0.21));
          float wave = sin(uTime * 1.18 + drift * 0.69 + 0.55 * sin(drift));
          float scallop = 0.13 * sin(dot(water, vec2(1.03, 0.76)) + uTime * 0.65);
          float lip = 0.38 + 0.34 * wave + scallop;
          float aa = shoreAA;
          float lace = sin(dot(water, vec2(1.7, 1.13)) + 0.36 * sin(water.y * 2.5) - uTime * 0.38);
          float line = (1.0 - smoothstep(0.025, 0.18 + aa, abs(offshore - lip)))
                       * (0.68 + 0.32 * smoothstep(-0.8, 0.55, lace));
          float swell = abs(offshore - (2.05 + 0.57 * wave + 0.27 * sin(drift * 1.4)));
          float breaking = smoothstep(0.12, 0.84, sin(drift + uTime * 0.33) + 0.27 * sin(drift * 3.7));
          float crestFoam = breaking * (1.0 - smoothstep(0.035, 0.20 + aa, swell));
          line *= 0.62 + 0.38 * smoothstep(-0.5, 0.55, lace);
          crestFoam *= 0.52;
          col = mix(col, vec3(0.94, 0.985, 0.95), max(line * 0.88, crestFoam * 0.68) / max(1.0, aa * 2.0));
          // Hide the submerged end of the sand mesh while showing the bed in the wash.
          float bed = 0.17 * (1.0 - smoothstep(0.5, 3.0, offshore)) * (1.0 - line * 0.8);
          opacity -= bed * beach;
          col = mix(naturalShore, col, beach);
        } else col = naturalShore;

        float distFade = clamp(length(vWorldPos.xz) / 620.0, 0.0, 1.0);
        col = mix(col, vec3(0.80, 0.93, 1.0), distFade * 0.75);

        vec3 moonlit = col * vec3(0.22, 0.34, 0.48);
        gl_FragColor = vec4(mix(moonlit, col, uDaylight), opacity);
      }
    `,
  });
}
