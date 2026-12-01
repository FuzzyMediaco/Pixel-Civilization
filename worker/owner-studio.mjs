import { AccountError, json } from "./account-http.mjs";
import { emptyStudio, validateStudio } from "../src/game/studioContent.mjs";

export async function studioEdition(db, stage) {
  const row = await db.prepare("SELECT version,content,created_at FROM game_studio_editions WHERE stage=? ORDER BY version DESC LIMIT 1").bind(stage).first();
  return row ? {...row,content:JSON.parse(row.content)} : {version:0,created_at:0,content:emptyStudio()};
}
export async function editStudio(db, actor, action, input) {
  if(action==="studio-read") {
    const [draft,live,history]=await Promise.all([studioEdition(db,"draft"),studioEdition(db,"live"),
      db.prepare("SELECT version FROM game_studio_editions WHERE stage='live' ORDER BY version DESC LIMIT 6").all()]);
    return json({draft,live,history:history.results.map(row=>row.version)});
  }
  const now=Date.now();
  if(action==="studio-draft") {
    let content;
    try { content=validateStudio(input.content); } catch(e) { throw new AccountError(400,e.message,"invalid_studio"); }
    const written=await db.prepare(`INSERT INTO game_studio_editions(actor_id,stage,content,created_at)
      SELECT ?,'draft',?,? WHERE COALESCE((SELECT max(version) FROM game_studio_editions WHERE stage='draft'),0)=?
      RETURNING version`).bind(actor,JSON.stringify(content),now,input.base).first();
    if(!written) throw new AccountError(409,"The draft changed. Reopen Studio before saving again.","conflict");
    return json(written);
  }
  if(action==="studio-publish" || action==="studio-rollback") {
    const stage=action==="studio-publish"?"draft":"live";
    const prior=await studioEdition(db,"live");
    const restore = action==="studio-rollback" && input.version===0
      ? db.prepare(`INSERT INTO game_studio_editions(actor_id,stage,content,created_at)
        SELECT ?,'live',?,? WHERE COALESCE((SELECT max(version) FROM game_studio_editions WHERE stage='live'),0)=? RETURNING version`)
        .bind(actor,JSON.stringify(emptyStudio()),now,input.live)
      : db.prepare(`INSERT INTO game_studio_editions(actor_id,stage,content,created_at)
        SELECT ?,'live',content,? FROM game_studio_editions WHERE version=? AND stage=?
        AND COALESCE((SELECT max(version) FROM game_studio_editions WHERE stage='live'),0)=? RETURNING version`)
        .bind(actor,now,input.version,stage,input.live);
    const [published] = await db.batch([restore,
      db.prepare(`INSERT INTO game_operations_log(id,actor_id,kind,detail,created_at)
        SELECT ?,?,?,?,? WHERE changes()>0`).bind(crypto.randomUUID(),actor,action,String(input.version),now),
    ]);
    if(!published.results.length) throw new AccountError(409,"The edition changed or is unavailable. Reopen Studio.","conflict");
    return json({version:published.results[0].version,previous:prior.version});
  }
  throw new AccountError(404,"Unknown Studio action.","not_found");
}
