const labelCodes = new Set(["home","roads","food","utilities","trade","civic","safety","maritime","nature","faith","projects","holiday","hud-sync","downloads-title","account-title"]);
export const emptyStudio = () => ({ labels:{}, columns:6, tapSize:44, models:{} });
export const studioModelKey = (id, level, variant) => id + "/" + level + "/" + variant;

export function validateStudio(input) {
  const plain = value => value && typeof value === "object" && !Array.isArray(value);
  if (!plain(input) || !plain(input.labels) || !plain(input.models) ||
    ![4,5,6].includes(input.columns) || ![44,48].includes(input.tapSize)) throw Error("Invalid Studio layout.");
  const next = {...emptyStudio(),columns:input.columns,tapSize:input.tapSize};
  for (const [key,value] of Object.entries(input.labels)) {
    if (!labelCodes.has(key) || typeof value !== "string" || value.trim().length<1 || value.length>28 ||
      /[<>\u0000-\u001f]/.test(value)) throw Error("The label is outside its allowed range.");
    next.labels[key]=value.trim();
  }
  const models=Object.entries(input.models);
  if (models.length>24) throw Error("This edition supports up to 24 model overrides.");
  for (const [key,patch] of models) {
    if (!/^[a-z0-9_]{1,64}\/([1-9]|1[0-5])\/[0-4]$/.test(key) || !Array.isArray(patch) || patch.length>1200) throw Error("Invalid model override.");
    const seen=new Set();
    next.models[key]=patch.map(edit=>{
      if (!Array.isArray(edit) || edit.length!==4) throw Error("Invalid voxel edit.");
      const [x,y,z,color]=edit;
      if (![x,y,z].every(Number.isSafeInteger) || Math.abs(x)>127 || Math.abs(z)>127 || y<0 || y>127 ||
        (color!==null && (typeof color!=="string" || !/^#[a-f0-9]{6}$/i.test(color)))) throw Error("A voxel is outside its editable range.");
      const at=[x,y,z].join(",");
      if (seen.has(at)) throw Error("Each voxel can appear once in an override.");
      seen.add(at);
      return [x,y,z,color];
    });
  }
  return next;
}
