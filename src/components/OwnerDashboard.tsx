import { StudioWorkspace } from "./StudioWorkspace";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Activity, Briefcase, ClipboardList, Gamepad2, Link, Users, Wrench } from "lucide-react";
import { operations, type StaffRole } from "../game/operationsClient";
import { AccountControls } from "./AccountControls";
import { GameDialog } from "./GameDialog";
import { Button, DialogHeader, ListRow, Tabs } from "./ui";

const roles = ["support","developer","senior","affiliate"] as const;
const roleName = {owner:"Owner",support:"Support",developer:"Developer",senior:"Senior developer",affiliate:"Affiliate"};
type TeamRow = {id:string; email:string; role:StaffRole; active:number};
type AppRow = {user_id:string; email:string; portfolio:string; statement:string; status:string; setup_url:string | null};
type Referral = {code:string; active:number; signups:number; user_id:string; email:string};
type Audit = {kind:string; detail:string; created_at:number; player_id:string|null};
type Rule = {id:string; scope:string; affiliate_basis_points:number; total_basis_points:number; effective_at:number};
const err = (e: unknown) => e instanceof Error ? e.message : "Could not finish this action.";
const ownerTabs = [
  {id:"overview",label:"Overview",icon:<Gamepad2 size={16}/>},
  {id:"players",label:"Players",icon:<Users size={16}/>},
  {id:"activity",label:"Activity",icon:<Activity size={16}/>},
  {id:"team",label:"Team",icon:<Briefcase size={16}/>},
  {id:"applications",label:"Applications",icon:<ClipboardList size={16}/>},
  {id:"affiliates",label:"Affiliates",icon:<Link size={16}/>},
  {id:"studio",label:"Studio",icon:<Wrench size={16}/>},
] as const;
type Tab = typeof ownerTabs[number]["id"];

function Field({label,children}: {label:string;children:ReactNode}) {
  return <label className="ui-field">{label}{children}</label>;
}
const roleOptions = roles.map(role=><option value={role} key={role}>{roleName[role]}</option>);
function urlWith(field:string,value:string) {
  const url=new URL("/",location.origin);
  url.searchParams.set(field,value);
  return url.href;
}
function StaffView({account,role,readOnly=false}: {account:string;role:StaffRole;readOnly?:boolean}) {
  const [link,setLink] = useState<Referral|null>(null), [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(()=>{
    if (!readOnly) void operations<{link:Referral|null}>("my-referral",account,{}).then(x=>setLink(x.link)).catch(e=>setError(err(e)));
  },[account,readOnly]);
  return <div className="ui-list">
    <ListRow icon={<Briefcase size={16}/>} title={roleName[role]} subtitle="Staff workspace"/>
    <ListRow icon={<Link size={16}/>} title="Referral link" subtitle={link ? link.signups + " attributed signups" : "Generate a link to track game signups."}/>
    {link && <Field label="Referral URL"><input value={urlWith("ref",link.code)} readOnly/></Field>}
    {!link && <Button label="Generate link" icon={<Link size={16}/>} disabled={readOnly||busy} onClick={()=>{
      setBusy(true); void operations<{link:Referral|null}>("generate-referral",account,{}).then(x=>setLink(x.link))
        .catch(e=>setError(err(e))).finally(()=>setBusy(false));
    }}/>}
    <ListRow icon={<Activity size={16}/>} title="Earnings" subtitle="Payment provider setup pending"/>
    {error && <p role="alert">{error}</p>}
  </div>;
}
export function OwnerDashboard({account,role,canGiveFunds,close}: {
  account:string;role:StaffRole;canGiveFunds:boolean;close:()=>void;
}) {
  const [tab,setTab] = useState<Tab>("overview"), [notice,setNotice] = useState(""), [busy,setBusy] = useState(false);
  const [team,setTeam] = useState<TeamRow[]>([]), [applications,setApplications] = useState<AppRow[]>([]);
  const [audit,setAudit] = useState<Audit[]>([]), [referrals,setReferrals] = useState<Referral[]>([]), [rules,setRules] = useState<Rule[]>([]);
  const [view,setView] = useState<TeamRow>(), [invite,setInvite] = useState("");
  const [refresh,reload] = useState(0);
  const owner=role==="owner";
  useEffect(()=>{
    if (!owner || !["activity","team","applications","affiliates"].includes(tab)) return;
    let active=true;
    const actions={activity:"activity",team:"team",applications:"applications",affiliates:"referrals"} as const;
    setNotice("Loading…");
    const run=async () => {
      if (tab==="activity") { const x=await operations<{rows:Audit[]}>(actions.activity,account,{}); if(active)setAudit(x.rows); }
      if (tab==="team") { const x=await operations<{rows:TeamRow[]}>(actions.team,account,{}); if(active)setTeam(x.rows); }
      if (tab==="applications") { const x=await operations<{rows:AppRow[]}>(actions.applications,account,{}); if(active)setApplications(x.rows); }
      if (tab==="affiliates") { const x=await operations<{rows:Referral[];rules:Rule[]}>(actions.affiliates,account,{}); if(active){setReferrals(x.rows);setRules(x.rules);} }
      if(active)setNotice("");
    };
    void run().catch(e=>{if(active)setNotice(err(e));});
    return ()=>{active=false;};
  },[account,owner,tab,refresh]);
  async function action<T>(route:string, payload:object, after?:(value:T)=>void) {
    if (busy || view) return;
    setBusy(true);setNotice("");
    try {const result=await operations<T>(route,account,payload);after?.(result);reload(n=>n+1);}
    catch (e) {setNotice(err(e));} finally {setBusy(false);}
  }
  function submit(e:FormEvent<HTMLFormElement>, handler:(fields:FormData)=>void) {
    e.preventDefault();
    handler(new FormData(e.currentTarget));
  }
  return <GameDialog label={owner?"Owner Dashboard":"Staff workspace"} className="ui-dialog pc-owner-dashboard" onDismiss={close}>
    <DialogHeader icon={<Gamepad2 size={20}/>} title={owner?"Owner Dashboard":"Staff workspace"} closeLabel="Close dashboard" onClose={close}/>
    <div className="ui-dialog-body ui-list">
      {view ? <>
        <ListRow icon={<Users size={16}/>} title={"Viewing as " + view.email} subtitle="Role preview · Read-only"
          trailing={<Button label="Exit view" onClick={()=>setView(undefined)}/>}/>
        <StaffView account={account} role={view.role} readOnly/>
      </> : !owner ? <StaffView account={account} role={role}/> : <>
        <Tabs className="pc-owner-tabs-grid" label="Dashboard sections" items={[...ownerTabs]} value={tab} onChange={id=>{setNotice("");setTab(id);}}/>
        {tab==="overview" && <>
          <ListRow icon={<Gamepad2 size={16}/>} title="Windows pilot" subtitle="Download availability is shown under More → Downloads."/>
          <ListRow icon={<ClipboardList size={16}/>} title="Developer applications" onClick={()=>setTab("applications")}/>
          <ListRow icon={<Activity size={16}/>} title="Support reports" onClick={()=>setTab("activity")}/>
        </>}
        {tab==="studio" && <StudioWorkspace account={account} openPix={()=>{close();window.dispatchEvent(new Event("pixel-open-pix"));}}/>}
        {tab==="players" && <AccountControls issuer={account} canGiveFunds={canGiveFunds} embedded/>}
        {tab==="activity" && (audit.length ? audit.map((row,index)=><ListRow key={row.created_at+"-"+index} icon={<Activity size={16}/>}
          title={row.kind} subtitle={new Date(row.created_at).toLocaleString()+" · "+row.detail}/>) : <p>No activity yet.</p>)}
        {tab==="team" && <>
          <form className="player-auth" onSubmit={e=>submit(e,f=>void action<{token:string}>("invite",{email:f.get("email"),role:f.get("role")},x=>setInvite(urlWith("staff-invite",x.token))))}>
            <Field label="Game account email"><input name="email" type="email" required maxLength={254}/></Field>
            <Field label="Role"><select name="role">{roleOptions}</select></Field>
            <Button label="Create invite" type="submit" disabled={busy} icon={<Link size={16}/>}/>
          </form>
          {invite && <Field label="Single-use invite link · 24 hours"><input readOnly value={invite}/></Field>}
          {team.map(row=><ListRow key={row.id} icon={<Users size={16}/>} title={row.email}
            subtitle={roleName[row.role]+(row.active?"":" · Revoked")} trailing={!!row.active && <>
              <Button label="View as" onClick={()=>setView(row)}/>
              <Button label="Revoke" disabled={busy} onClick={()=>void action("revoke",{recipientId:row.id})}/>
            </>}/>)}
        </>}
        {tab==="applications" && (applications.length ? applications.map(row=><form key={row.user_id} className="player-auth"
          onSubmit={e=>submit(e,f=>void action("review",{recipientId:row.user_id,status:f.get("status"),setup:f.get("setup")}))}>
          <ListRow icon={<ClipboardList size={16}/>} title={row.email} subtitle={row.statement}/>
          <a href={row.portfolio} target="_blank" rel="noreferrer">Open portfolio</a>
          <Field label="Status"><select name="status" defaultValue={row.status}>
            {["submitted","review","setup","approved","declined"].map(status=><option key={status}>{status}</option>)}
          </select></Field>
          <Field label="Setup call link"><input name="setup" type="url" defaultValue={row.setup_url??""}/></Field>
          <Button label="Save review" type="submit" disabled={busy} icon={<ClipboardList size={16}/>}/>
        </form>) : <p>No developer applications yet.</p>)}
        {tab==="affiliates" && <>
          <ListRow icon={<Link size={16}/>} title="Payout provider" subtitle="Setup pending"/>
          {referrals.map(row=><ListRow key={row.code} icon={<Link size={16}/>} title={row.email} subtitle={row.signups+" signups · "+row.code}
            trailing={<Button label={row.active?"Disable":"Enable"} disabled={busy} onClick={()=>void action("referral-active",{code:row.code,active:!row.active})}/>}/>)}
          <form className="player-auth" onSubmit={e=>submit(e,f=>void action("share-rule",{
            scope:f.get("scope"),affiliate:Math.round(Number(f.get("affiliate"))*100),total:Math.round(Number(f.get("total"))*100),
            capCents:f.get("cap")===""?null:Math.round(Number(f.get("cap"))*100),effectiveAt:f.get("date")?Date.parse(String(f.get("date"))):Date.now(),
          }))}>
            <Field label="Applies to"><select name="scope">{roleOptions}{referrals.map(r=><option key={r.user_id} value={r.user_id}>{r.email}</option>)}</select></Field>
            <Field label="Affiliate share (%)"><input name="affiliate" type="number" min="0" max="100" step=".01" required/></Field>
            <Field label="Total share (%)"><input name="total" type="number" min="0" max="100" step=".01" required/></Field>
            <Field label="Monthly cap (USD)"><input name="cap" type="number" min="0" step=".01"/></Field>
            <Field label="Effective date"><input name="date" type="date"/></Field>
            <Button label="Save rule" type="submit" disabled={busy} icon={<Link size={16}/>}/>
          </form>
          {rules.map(row=><ListRow key={row.id} title={referrals.find(x=>x.user_id===row.scope)?.email ?? row.scope}
            icon={<Link size={16}/>} subtitle={row.affiliate_basis_points/100+"% affiliate · "+row.total_basis_points/100+"% total · "+new Date(row.effective_at).toLocaleDateString()}/>)}
        </>}
      </>}
      {notice && <p role="status">{notice}</p>}
    </div>
  </GameDialog>;
}

export function GameOperationsEntry({account,canGiveFunds=false,ownerKnown=false}: {account:string;canGiveFunds?:boolean;ownerKnown?:boolean}) {
  const [role,setRole]=useState<StaffRole|null>(ownerKnown?"owner":null);
  const [open,setOpen]=useState(false), [message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  const [entry,setEntry]=useState<string|null>(()=>new URL(location.href).searchParams.get("game-operations"));
  const invite=new URL(location.href).searchParams.get("staff-invite");
  useEffect(()=>{
    if(ownerKnown){setRole("owner");return;}
    let active=true;
    void operations<{role:StaffRole|null}>("access",account).then(x=>{if(active)setRole(x.role);}).catch(()=>{});
    return ()=>{active=false;};
  },[account,ownerKnown]);
  async function process<T>(route:string, payload:object, done:(reply:T)=>void) {
    setBusy(true);setMessage("");
    try{done(await operations<T>(route,account,payload));}catch(e){setMessage(err(e));}finally{setBusy(false);}
  }
  return <>
    {role && <Button label={role==="owner"?"Owner Dashboard":"Staff workspace"} icon={<Wrench size={16}/>} onClick={()=>setOpen(true)}/>}
    {open && role && <OwnerDashboard account={account} role={role} canGiveFunds={canGiveFunds} close={()=>setOpen(false)}/>}
    {invite && <Button label="Accept staff invite" icon={<Link size={16}/>} disabled={busy} onClick={()=>void process<{role:StaffRole}>("accept",{token:invite},x=>{
      const url=new URL(location.href);url.searchParams.delete("staff-invite");history.replaceState(history.state,"",url);
      setRole(x.role);setOpen(true);
    })}/>}
    <div className="player-buttons">
      <Button label="Report issue" icon={<Activity size={16}/>} onClick={()=>setEntry("report")}/>
      <Button label="Developer application" icon={<Briefcase size={16}/>} onClick={()=>setEntry("apply")}/>
    </div>
    {entry && <form className="player-auth" onSubmit={e=>{
      e.preventDefault();
      const form=new FormData(e.currentTarget);
      if(entry==="report") void process<{id:string}>("report",{message:form.get("details")},x=>{setMessage("Report received · "+x.id.slice(0,8));setEntry(null);});
      else void process("apply",{portfolio:form.get("portfolio"),statement:form.get("details")},()=>{setMessage("Application submitted.");setEntry(null);});
    }}>
      {entry==="apply"&&<Field label="Portfolio URL"><input name="portfolio" type="url" required maxLength={500}/></Field>}
      <Field label={entry==="report"?"What happened?":"Tell us about your game development work"}>
        <textarea name="details" required maxLength={2000}/>
      </Field>
      <Button label={entry==="report"?"Send report":"Submit application"} type="submit" variant="primary" disabled={busy}/>
      <Button label="Cancel" onClick={()=>setEntry(null)}/>
    </form>}
    {message && <p role="status">{message}</p>}
  </>;
}
