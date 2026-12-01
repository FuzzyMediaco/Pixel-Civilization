import assert from "node:assert/strict";
import test from "node:test";
import { ownerOperations } from "../worker/owner-operations.mjs";

function permissions(role?: string) {
  return {prepare(sql:string) {
    if (sql.includes("game_account_owner")) return {bind:()=>({first:async()=>role==="owner"?{ok:1}:null})};
    if (sql.includes("game_staff")) return {bind:()=>({first:async()=>role&&role!=="owner"?{role}:null})};
    throw Error("An unauthorized request reached database operations");
  }};
}
test("anonymous, standard and staff accounts cannot access owner snapshots or rates", async () => {
  for (const role of [undefined,"support","developer","senior","affiliate"]) {
    for (const action of ["snapshot","share-rule","activity","invite","revoke","team","applications","referrals"]) {
      const request = new Request("https://pixelcivilization.app/api/account/operations/"+action,{
        method:"POST",headers:{"Content-Type":"application/json"},body:"{}",
      });
      await assert.rejects(ownerOperations(request,permissions(role),"player",action),{status:403});
    }
  }
  await assert.rejects(ownerOperations(new Request("https://pixelcivilization.app/api/account/operations/team",{method:"POST"}),permissions(),null,"team"),{status:401});
});
