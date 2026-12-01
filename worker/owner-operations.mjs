import { editStudio } from "./owner-studio.mjs";
import { AccountError, json, readJson } from "./account-http.mjs";
import { readSaveSnapshot } from "./saves.mjs";
import { isIslandSaveKey } from "../src/game/islandGifts.mjs";

const roles = new Set(["support", "developer", "senior", "affiliate"]);
const statuses = new Set(["submitted", "review", "setup", "approved", "declined"]);
const id = () => crypto.randomUUID();
const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))),
  n=>n.toString(16).padStart(2,"0")).join("");
const bad = message => new AccountError(400,message,"invalid_input");
function field(value, min, max) {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length < min || text.length > max) throw bad("Check the length of each required field.");
  return text;
}
function https(value) {
  const url = URL.parse(field(value, 8, 500));
  if (!url || url.protocol !== "https:" || url.username || url.password) throw bad("Enter a valid HTTPS link.");
  return url.href;
}

export async function operationsRole(db, user) {
  if (!user) return null;
  if (await db.prepare("SELECT 1 AS ok FROM game_account_owner WHERE user_id=?").bind(user).first()) return "owner";
  return (await db.prepare("SELECT role FROM game_staff WHERE user_id=? AND active=1").bind(user).first())?.role ?? null;
}
function audit(db, actor, player, kind, detail) {
  return db.prepare("INSERT INTO game_operations_log(id,actor_id,player_id,kind,detail,created_at) VALUES(?,?,?,?,?,?)")
    .bind(id(),actor,player,kind,detail,Date.now());
}
export async function attributeSignup(db, player, code) {
  if (typeof code !== "string" || !/^[a-z0-9-]{22,50}$/.test(code)) return;
  await db.prepare(`INSERT OR IGNORE INTO game_referral_signups(player_id,code,attributed_at)
    SELECT ?,r.code,? FROM game_referrals r JOIN game_staff s ON s.user_id=r.user_id
    WHERE r.code=? AND r.active=1 AND s.active=1 AND r.user_id<>?`).bind(player,Date.now(),code,player).run();
}
export async function ownerOperations(request, db, user, action) {
  const role = await operationsRole(db,user);
  if (action === "access" && request.method === "GET") return json({role});
  if (!user) throw new AccountError(401,"Sign in to continue.","unauthorized");
  if (request.method !== "POST") throw new AccountError(405,"Unsupported method.","method");
  const input = await readJson(request, role === "owner" && action === "studio-draft" ? 950_000 : 12_000);
  const now = Date.now();

  if (action === "report") {
    const reference = id();
    // Restrict repeat submissions without copying entire saves or browser logs.
    const row = await db.prepare(`INSERT INTO game_operations_log(id,actor_id,player_id,kind,detail,created_at)
      SELECT ?,?,?, 'report',?,? WHERE (SELECT count(*) FROM game_operations_log
      WHERE actor_id=? AND kind='report' AND created_at>?)<5 RETURNING id`)
      .bind(reference,user,user,field(input.message,10,2000),now,user,now-3_600_000).first();
    if (!row) throw new AccountError(429,"You can send another report later.","limit");
    return json({id:reference});
  }
  if (action === "apply") {
    const [saved] = await db.batch([
      db.prepare(`INSERT INTO game_developer_applications(user_id,portfolio,statement,updated_at)
        VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET portfolio=excluded.portfolio,
        statement=excluded.statement,updated_at=excluded.updated_at WHERE status='submitted' RETURNING status`)
        .bind(user,https(input.portfolio),field(input.statement,20,2000),now),
    ]);
    if (!saved.results.length) throw new AccountError(409,"Your application is already under review.","conflict");
    return json({status:"submitted"});
  }
  if (action === "application") return json({application:await db.prepare("SELECT status,setup_url,updated_at FROM game_developer_applications WHERE user_id=?").bind(user).first()});
  if (action === "accept") {
    const token = await digest(field(input.token,36,36));
    const [grant] = await db.batch([
      db.prepare(`INSERT INTO game_staff(user_id,role,active,updated_at)
        SELECT user_id,role,1,? FROM game_staff_invites WHERE token_hash=? AND user_id=? AND expires_at>?
        ON CONFLICT(user_id) DO UPDATE SET role=excluded.role,active=1,updated_at=excluded.updated_at RETURNING role`)
        .bind(now,token,user,now),
      db.prepare(`INSERT INTO game_operations_log(id,actor_id,player_id,kind,detail,created_at)
        SELECT ?,user_id,user_id,'invite accepted',role,? FROM game_staff_invites
        WHERE token_hash=? AND user_id=? AND expires_at>?`).bind(id(),now,token,user,now),
      db.prepare("DELETE FROM game_staff_invites WHERE token_hash=? AND user_id=?").bind(token,user),
    ]);
    if (!grant.results.length) throw new AccountError(404,"Invite expired or belongs to another game account.","invite");
    return json({role:grant.results[0].role});
  }
  if (role && role !== "owner" && ["my-referral","generate-referral"].includes(action)) {
    if (action === "generate-referral") await db.prepare("INSERT OR IGNORE INTO game_referrals(code,user_id,created_at) VALUES(?,?,?)").bind(id(),user,now).run();
    return json({link:await db.prepare(`SELECT r.code,r.active,(SELECT count(*) FROM game_referral_signups s WHERE s.code=r.code)
      AS signups FROM game_referrals r WHERE r.user_id=?`).bind(user).first()});
  }
  if (role !== "owner") throw new AccountError(403,"This action requires owner access.","forbidden");
  if (action.startsWith("studio-")) return editStudio(db,user,action,input);
  if (action === "activity") {
    const rows = await db.prepare("SELECT kind,detail,created_at,player_id FROM game_operations_log ORDER BY created_at DESC LIMIT 100").all();
    return json({rows:rows.results});
  }
  if (action === "snapshot") {
    if (!isIslandSaveKey(input.key)) throw bad("Choose an island save.");
    const player = field(input.recipientId,1,100);
    const reason = field(input.reason,5,300);
    const snapshot = await readSaveSnapshot(db,player,input.key);
    if (snapshot.deleted) throw new AccountError(404,"The island was removed.","not_found");
    await audit(db,user,player,"snapshot opened",input.key + " · " + snapshot.version + " · " + reason).run();
    return json(snapshot);
  }
  if (action === "team") {
    const rows = await db.prepare("SELECT u.id,u.email,s.role,s.active FROM game_staff s JOIN game_users u ON s.user_id=u.id ORDER BY u.email LIMIT 200").all();
    return json({rows:rows.results});
  }
  if (action === "invite") {
    if (!roles.has(input.role)) throw bad("Choose a staff role.");
    const recipient = await db.prepare("SELECT id FROM game_users WHERE email=?").bind(field(input.email,3,254).toLowerCase()).first();
    if (!recipient || await operationsRole(db,recipient.id)==="owner")
      throw new AccountError(404,"Choose an existing game account eligible for a staff role.","not_found");
    const token = id();
    await db.batch([
      db.prepare("DELETE FROM game_staff_invites WHERE user_id=?").bind(recipient.id),
      db.prepare("INSERT INTO game_staff_invites(token_hash,user_id,role,expires_at) VALUES(?,?,?,?)")
        .bind(await digest(token),recipient.id,input.role,now+86400000),
      audit(db,user,recipient.id,"invite issued",input.role),
    ]);
    return json({token});
  }
  if (action === "revoke") {
    const player = field(input.recipientId,1,100);
    await db.batch([
      db.prepare("UPDATE game_staff SET active=0,updated_at=? WHERE user_id=?").bind(now,player),
      db.prepare("DELETE FROM game_staff_invites WHERE user_id=?").bind(player),
      audit(db,user,player,"access revoked","Staff access"),
    ]);
    return json({ok:true});
  }
  if (action === "applications") {
    const rows = await db.prepare(`SELECT u.email,a.* FROM game_developer_applications a JOIN game_users u ON a.user_id=u.id
      ORDER BY a.updated_at DESC LIMIT 100`).all();
    return json({rows:rows.results});
  }
  if (action === "review") {
    if (!statuses.has(input.status)) throw bad("Choose an application status.");
    const player=field(input.recipientId,1,100);
    await db.batch([
      db.prepare("UPDATE game_developer_applications SET status=?,setup_url=?,updated_at=? WHERE user_id=?")
        .bind(input.status,input.setup ? https(input.setup) : null,now,player),
      audit(db,user,player,"application updated",input.status),
    ]);
    return json({ok:true});
  }
  if (action === "referrals") {
    const [links,rules] = await db.batch([
      db.prepare(`SELECT r.code,r.user_id,r.active,u.email,s.role,s.active AS staff_active,
        (SELECT count(*) FROM game_referral_signups a WHERE a.code=r.code) AS signups FROM game_referrals r
        JOIN game_users u ON r.user_id=u.id JOIN game_staff s ON r.user_id=s.user_id ORDER BY u.email LIMIT 200`),
      db.prepare("SELECT * FROM game_share_rules ORDER BY effective_at DESC,created_at DESC LIMIT 100"),
    ]);
    return json({rows:links.results,rules:rules.results});
  }
  if (action === "referral-active") {
    const code=field(input.code,36,36);
    await db.batch([
      db.prepare("UPDATE game_referrals SET active=? WHERE code=?").bind(input.active===true?1:0,code),
      audit(db,user,null,"referral status",(input.active===true?"Enabled ":"Disabled ")+code),
    ]);
    return json({ok:true});
  }
  if (action === "share-rule") {
    const scope=field(input.scope,2,120);
    if (!roles.has(scope) && !await db.prepare("SELECT 1 AS ok FROM game_staff WHERE user_id=?").bind(scope).first())
      throw bad("Choose a staff role or account.");
    const bp = value => { if (!Number.isInteger(value) || value<0 || value>10000) throw bad("Shares must be from 0 to 100 percent."); return value; };
    const cap=input.capCents;
    if (cap!==null && (!Number.isSafeInteger(cap) || cap<0)) throw bad("Enter a positive cap or leave it blank.");
    if (!Number.isSafeInteger(input.effectiveAt) || input.effectiveAt<now-86400000) throw bad("Choose an effective date.");
    await db.batch([
      db.prepare("INSERT INTO game_share_rules VALUES(?,?,?,?,?,?,?)").bind(id(),scope,bp(input.affiliate),bp(input.total),cap,input.effectiveAt,now),
      audit(db,user,null,"share rule configured",scope),
    ]);
    return json({ok:true});
  }
  throw new AccountError(404,"Unknown dashboard action.","not_found");
}
