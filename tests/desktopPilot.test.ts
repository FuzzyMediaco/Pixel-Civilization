import assert from "node:assert/strict";
import test from "node:test";
import { desktopPilot } from "../worker/desktop-pilot.mjs";

test("only a server-authorized game owner can see or retrieve the private Windows pilot", async () => {
  let get = 0, head = 0;
  const env = {
    GAME_ACCOUNTS:{prepare:()=>({bind:(id:string)=>({first:async()=>id==="owner"?{ok:1}:null})})},
    DESKTOP_DOWNLOADS:{head:async()=>{head++; return {size:8};},get:async()=>{get++;return{size:8,body:"installer"};}},
  };
  const request = new Request("https://pixelcivilization.app/api/account/desktop/access");
  for (const user of [undefined,{id:"player"}]) {
    assert.deepEqual(await (await desktopPilot(request,env,user,"access")).json(),{eligible:false,ready:false,bytes:null});
    await assert.rejects(desktopPilot(request,env,user,"download"),{status:403});
  }
  assert.equal(head+get,0);
  assert.equal((await (await desktopPilot(request,env,{id:"owner"},"access")).json()).ready,true);
  const file=await desktopPilot(request,env,{id:"owner"},"download");
  assert.equal(file.headers.get("Cache-Control"),"private, no-store");
  assert.equal(await file.text(),"installer");
});
