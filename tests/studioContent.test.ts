import assert from "node:assert/strict";
import test from "node:test";
import { emptyStudio, validateStudio } from "../src/game/studioContent.mjs";
test("Studio accepts registered surface tokens and bounded unique voxel edits",()=>{
  const data={...emptyStudio(),labels:{nature:"Landscape"},columns:4,
    models:{"log_cabin/1/0":[[0,1,2,"#366148"],[0,2,2,null]]}};
  assert.deepEqual(validateStudio(data),data);
  assert.throws(()=>validateStudio({...data,labels:{billing:"New price"}}),/range/);
  assert.throws(()=>validateStudio({...data,models:{"log_cabin/1/0":[[0,129,0,null]]}}),/range/);
  assert.throws(()=>validateStudio({...data,models:{"log_cabin/1/0":[[0,2,0,null],[0,2,0,"#ffffff"]]}}),/once/);
});
