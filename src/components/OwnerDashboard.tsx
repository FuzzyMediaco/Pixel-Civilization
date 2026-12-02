import { StudioWorkspace } from "./StudioWorkspace";
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Activity, Briefcase, ChevronRight, ClipboardList, Download, Gamepad2, Link, LogOut, RefreshCw, ShieldOff, Users, Wrench } from "lucide-react";
import { operations, type StaffRole } from "../game/operationsClient";
import { AccountControls } from "./AccountControls";
import { GameDialog } from "./GameDialog";
import { OperationsHouse, OperationsLoading, playOperationsRipple } from "./OperationsFeedback";
import "./operations.css";
import { Button, ConfirmDialog, DialogHeader, ListRow, Tabs } from "./ui";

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
  {id:"players",label:"Players",description:"Find accounts, islands, and gifts",icon:<Users size={16}/>},
  {id:"activity",label:"Activity",description:"Read reports and recent changes",icon:<Activity size={16}/>},
  {id:"team",label:"Team",description:"Invite staff and review access",icon:<Briefcase size={16}/>},
  {id:"applications",label:"Applications",description:"Review developer applications",icon:<ClipboardList size={16}/>},
  {id:"affiliates",label:"Affiliates",description:"Manage referral links and shares",icon:<Link size={16}/>},
  {id:"studio",label:"Studio",description:"Edit game menus and voxel models",icon:<Wrench size={16}/>},
] as const;
type Tab = typeof ownerTabs[number]["id"];
type Exit = "dashboard" | "pix" | "downloads";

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
  const [loading,setLoading] = useState(!readOnly), [busy,setBusy] = useState(false);
  const [attempt,retry] = useState(0);
  const pending=useRef(false);
  useEffect(()=>{
    if (readOnly) return;
    let active=true;
    setLoading(true);
    setError("");
    void operations<{link:Referral|null}>("my-referral",account,{}).then(result=>{
      if(active) setLink(result.link);
    }).catch(e=>{ if(active) setError(err(e)); }).finally(()=>{ if(active) setLoading(false); });
    return ()=>{ active=false; };
  },[account,readOnly,attempt]);

  async function generate() {
    if (pending.current) return;
    pending.current=true;
    setBusy(true);setError("");
    try {
      const result=await operations<{link:Referral|null}>("generate-referral",account,{});
      setLink(result.link);
    } catch (e) { setError(err(e)); }
    finally { pending.current=false;setBusy(false); }
  }

  return <div className="ui-list">
    <ListRow icon={<Briefcase size={16}/>} title={roleName[role]} subtitle="Staff workspace"/>
    {loading ? <OperationsLoading label="Loading referral…"/> : <>
      <ListRow icon={<Link size={16}/>} title="Referral link" subtitle={link
        ? link.signups + " attributed signups" + (link.active ? "" : " · Disabled by owner")
        : readOnly ? "Account details are hidden in the role preview." : undefined}/>
      {link && <Field label="Referral URL"><input value={urlWith("ref",link.code)} readOnly onFocus={event=>event.currentTarget.select()}/></Field>}
      {!link && !error && <Button label={busy?"Generating…":"Generate link"} icon={<Link size={16}/>}
        disabled={readOnly||busy} onClick={()=>void generate()}/>}
    </>}
    <ListRow icon={<Activity size={16}/>} title="Earnings" subtitle="Payment provider setup pending"/>
    {error && <><p role="alert">{error}</p>
      <Button label="Retry referral" icon={<RefreshCw size={16}/>} onClick={()=>retry(value=>value+1)}/>
    </>}
  </div>;
}

export function OwnerDashboard({account,role,canGiveFunds,close}: {
  account:string;role:StaffRole;canGiveFunds:boolean;close:()=>void;
}) {
  const [tab,setTab] = useState<Tab>("overview"), [notice,setNotice] = useState(""), [busy,setBusy] = useState(false);
  const [team,setTeam] = useState<TeamRow[]>([]), [applications,setApplications] = useState<AppRow[]>([]);
  const [audit,setAudit] = useState<Audit[]>([]), [referrals,setReferrals] = useState<Referral[]>([]), [rules,setRules] = useState<Rule[]>([]);
  const [view,setView] = useState<TeamRow>(), [invite,setInvite] = useState("");
  const [revokeTarget,setRevokeTarget] = useState<TeamRow>();
  const [reportsOnly,setReportsOnly] = useState(false);
  const [refresh,reload] = useState(0);
  const [request,setRequest] = useState<{tab:Tab;refresh:number;error?:string}>();
  const [studioOpened,setStudioOpened] = useState(false);
  const [studioDirty,setStudioDirty] = useState(false);
  const [exitMode,setExitMode] = useState<Exit>();
  const previewTrigger=useRef<HTMLElement|null>(null);
  const lock=useRef(false);
  const tabId=useId();
  const headingId=useId();
  const scrollArea=useRef<HTMLDivElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const mobileSections=useRef<HTMLSelectElement>(null);
  useLayoutEffect(()=>{
    if(scrollArea.current) scrollArea.current.scrollTop=0;
  },[tab,view]);
  const pending = ["activity","team","applications","affiliates"].includes(tab);
  const ready = request?.tab===tab && request.refresh===refresh;
  const sectionError = ready ? request.error : undefined;
  const loading = pending && request?.tab!==tab;
  const rows = reportsOnly ? audit.filter(row=>row.kind==="report") : audit;
  const owner=role==="owner";
  useEffect(()=>{
    if (!owner || !["activity","team","applications","affiliates"].includes(tab)) return;
    let active=true;
    const actions={activity:"activity",team:"team",applications:"applications",affiliates:"referrals"} as const;

    const run=async () => {
      if (tab==="activity") { const x=await operations<{rows:Audit[]}>(actions.activity,account,{}); if(active)setAudit(x.rows); }
      if (tab==="team") { const x=await operations<{rows:TeamRow[]}>(actions.team,account,{}); if(active)setTeam(x.rows); }
      if (tab==="applications") { const x=await operations<{rows:AppRow[]}>(actions.applications,account,{}); if(active)setApplications(x.rows); }
      if (tab==="affiliates") {
        const [links,members]=await Promise.all([
          operations<{rows:Referral[];rules:Rule[]}>(actions.affiliates,account,{}),
          operations<{rows:TeamRow[]}>(actions.team,account,{}),
        ]);
        if(active){ setReferrals(links.rows);setRules(links.rules);setTeam(members.rows); }
      }
      if(active)setRequest({tab,refresh});
    };
    void run().catch(e=>{if(active)setRequest({tab,refresh,error:err(e)});});
    return ()=>{active=false;};
  },[account,owner,tab,refresh]);
  async function action<T>(route:string, payload:object, after?:(value:T)=>void) {
    if (lock.current || view) return;
    lock.current=true;setBusy(true);setNotice("");
    try {const result=await operations<T>(route,account,payload);after?.(result);reload(n=>n+1);}
    catch (e) {setNotice(err(e));} finally {lock.current=false;setBusy(false);}
  }
  function submit(e:FormEvent<HTMLFormElement>, handler:(fields:FormData)=>void) {
    e.preventDefault();
    handler(new FormData(e.currentTarget));
  }
  function selectSection(next:Tab) {
    if (next===tab) return;
    setRequest(undefined);
    setNotice("");
    if(next==="studio") setStudioOpened(true);
    setTab(next);
  }
  function openSection(next:Tab) {
    selectSection(next);
    requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}));
  }
  function leave(mode:Exit) {
    if(studioDirty && mode!==exitMode) {
      setExitMode(mode);
      return;
    }
    close();
    if(mode!=="dashboard") window.dispatchEvent(new Event("pixel-open-"+mode));
  }
  function exitPreview() {
    setView(undefined);
    requestAnimationFrame(()=>{
      if(previewTrigger.current?.isConnected) previewTrigger.current.focus({preventScroll:true});
      else if(mobileSections.current?.getClientRects().length) mobileSections.current.focus({preventScroll:true});
      else document.getElementById(tabId+"-tab-team")?.focus({preventScroll:true});
    });
  }

  const title = owner ? "Owner Dashboard" : "Staff workspace";
  const selected = ownerTabs.find(item=>item.id===tab)!;
  const showSections = owner && !view;
  const terrain = !showSections || tab==="activity" || tab==="affiliates" ? "is-water"
    : tab==="studio" || tab==="applications" ? "is-earth" : "";
  return <GameDialog label={title} className={"ui-dialog pc-owner-dashboard "+terrain} onDismiss={()=>leave("dashboard")}
    onClickCapture={playOperationsRipple}>
    <DialogHeader icon={<OperationsHouse/>} title={title} closeText="Back to game" closeLabel="Back to game"
      onClose={()=>leave("dashboard")} focusClose/>
    <div className={"pc-operations-layout"+(showSections?" has-sections":"")}>
      {showSections && <div className="pc-operations-nav">
        <Tabs className="pc-owner-tabs-grid" label="Dashboard sections" orientation="vertical" idPrefix={tabId}
          items={[...ownerTabs]} value={tab} onChange={selectSection}/>
        <label className="ui-field pc-operations-picker">Section
          <select ref={mobileSections} value={tab} onChange={event=>selectSection(event.target.value as Tab)}>
            {ownerTabs.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
      </div>}
      <div className="pc-operations-scroll" ref={scrollArea}>
        <div className="pc-operations-content">
      {view ? <>
        <div className="pc-operations-heading pc-operations-preview">
          <div><h3 id={headingId}>Role preview</h3><p>{view.email}</p></div>
          <Button label="Exit preview" icon={<LogOut size={16}/>} autoFocus onClick={exitPreview}/>
        </div>
        <StaffView account={account} role={view.role} readOnly/>
      </> : !owner ? <>
        <div className="pc-operations-heading"><h3>Referrals &amp; earnings</h3></div>
        <StaffView account={account} role={role}/>
      </> : <>
        <div className={"pc-operations-heading"+(tab==="overview"?" is-overview":"")}>
          <div>
            <h3 id={headingId} ref={heading} tabIndex={-1}>{selected.label}</h3>
            {tab==="overview" && <p>Manage players, staff access, and the game.</p>}
          </div>
          {tab==="overview" && <img src="/opening/island.webp" alt="" draggable={false}/>}
        </div>
        {notice && <p className="pc-operations-notice" role="alert">{notice}</p>}
        {pending && !ready && !loading && <span className="pc-operations-status" role="status">Refreshing…</span>}
        {tab!=="studio" && <div className="ui-list pc-operations-panel" id={tabId+"-panel-"+tab} role="tabpanel"
          aria-labelledby={headingId} aria-busy={pending&&!ready}>
        {loading ? <OperationsLoading label={"Loading "+selected.label.toLowerCase()+"…"}/>
          : sectionError ? <div className="pc-operations-section">
            <p role="alert">{sectionError}</p>
            <Button icon={<RefreshCw size={16}/>} label="Retry section" onClick={()=>{setRequest(undefined);reload(value=>value+1);}}/>
          </div> : <>
        {tab==="overview" && <>
          <div className="pc-operations-destinations">
            {ownerTabs.filter(item=>item.id!=="overview").map(item=>
              <ListRow key={item.id} icon={item.icon} title={item.label} subtitle={item.description}
                trailing={<ChevronRight size={16} aria-hidden="true"/>} onClick={()=>openSection(item.id)}/>)}
          </div>
          <ListRow icon={<Download size={16}/>} title="Windows pilot" subtitle="Check installer availability"
            onClick={()=>leave("downloads")}/>
        </>}
        {tab==="players" && <AccountControls issuer={account} canGiveFunds={canGiveFunds} embedded/>}
        {tab==="activity" && <>
          <div className="pc-operations-actions" role="group" aria-label="Activity filter">
            <Button label="All activity" icon={<Activity size={16}/>} aria-pressed={!reportsOnly}
              variant={!reportsOnly?"primary":"secondary"} onClick={()=>setReportsOnly(false)}/>
            <Button label="Support reports" icon={<ClipboardList size={16}/>} aria-pressed={reportsOnly}
              variant={reportsOnly?"primary":"secondary"} onClick={()=>setReportsOnly(true)}/>
          </div>
          {rows.length ? rows.map((row,index)=><ListRow key={row.created_at+"-"+index} icon={<Activity size={16}/>}
            title={row.kind.charAt(0).toUpperCase()+row.kind.slice(1)} subtitle={new Date(row.created_at).toLocaleString()+" · "+row.detail}/>)
            : <p className="pc-operations-empty">{reportsOnly?"No support reports yet.":"No activity yet."}</p>}
        </>}
        {tab==="team" && <>
          <div className="pc-operations-section">
          <h4>Invite staff</h4>
          <form className="player-auth pc-operations-invite" onSubmit={e=>submit(e,f=>void action<{token:string}>("invite",{email:f.get("email"),role:f.get("role")},x=>setInvite(urlWith("staff-invite",x.token))))}>
            <Field label="Game account email"><input name="email" type="email" required maxLength={254}/></Field>
            <Field label="Role"><select name="role">{roleOptions}</select></Field>
            <Button label="Create invite" type="submit" disabled={busy} icon={<Link size={16}/>}/>
          </form>
          {invite && <Field label="Single-use invite link · 24 hours"><input readOnly value={invite} onFocus={event=>event.currentTarget.select()}/></Field>}
          </div>
          <h4>Staff access</h4>
          {!team.length && <p className="pc-operations-empty">No staff accounts yet.</p>}
          {team.map(row=><ListRow key={row.id} icon={<Users size={16}/>} title={row.email}
            subtitle={roleName[row.role]+(row.active?"":" · Revoked")} trailing={!!row.active && <>
              <Button label="View as" icon={<Users size={16}/>} onClick={event=>{previewTrigger.current=event.currentTarget;setView(row);}}/>
              <Button label="Revoke" icon={<ShieldOff size={16}/>} disabled={busy} onClick={()=>setRevokeTarget(row)}/>
            </>}/>)}
        </>}
        {tab==="applications" && (applications.length ? applications.map(row=><form key={row.user_id} className="player-auth pc-operations-section"
          onSubmit={e=>submit(e,f=>void action("review",{recipientId:row.user_id,status:f.get("status"),setup:f.get("setup")}))}>
          <ListRow icon={<ClipboardList size={16}/>} title={row.email} subtitle={row.statement}/>
          <a href={row.portfolio} target="_blank" rel="noreferrer">Open portfolio</a>
          <Field label="Status"><select name="status" defaultValue={row.status}>
            {["submitted","review","setup","approved","declined"].map(status=><option key={status}>{status}</option>)}
          </select></Field>
          <Field label="Setup call link"><input name="setup" type="url" defaultValue={row.setup_url??""}/></Field>
          <Button label="Save review" type="submit" disabled={busy} icon={<ClipboardList size={16}/>}/>
        </form>) : <p className="pc-operations-empty">No developer applications yet.</p>)}
        {tab==="affiliates" && <>
          <ListRow icon={<Link size={16}/>} title="Payout provider" subtitle="Setup pending"/>
          {referrals.map(row=><ListRow key={row.code} icon={<Link size={16}/>} title={row.email} subtitle={row.signups+" signups · "+row.code}
            trailing={<Button label={row.active?"Disable":"Enable"} disabled={busy} onClick={()=>void action("referral-active",{code:row.code,active:!row.active})}/>}/>)}
          <form className="player-auth pc-operations-section" onSubmit={e=>submit(e,f=>void action("share-rule",{
            scope:f.get("scope"),affiliate:Math.round(Number(f.get("affiliate"))*100),total:Math.round(Number(f.get("total"))*100),
            capCents:f.get("cap")===""?null:Math.round(Number(f.get("cap"))*100),effectiveAt:f.get("date")?Date.parse(String(f.get("date"))):Date.now(),
          }))}>
            <h4>New share rule</h4>
            <Field label="Applies to"><select name="scope">{roleOptions}{team.filter(member=>member.active).map(member=><option key={member.id} value={member.id}>{member.email}</option>)}</select></Field>
            <Field label="Affiliate share (%)"><input name="affiliate" type="number" min="0" max="100" step=".01" required/></Field>
            <Field label="Total share (%)"><input name="total" type="number" min="0" max="100" step=".01" required/></Field>
            <Field label="Monthly cap (USD)"><input name="cap" type="number" min="0" step=".01"/></Field>
            <Field label="Effective date"><input name="date" type="date"/></Field>
            <Button label="Save rule" type="submit" disabled={busy} icon={<Link size={16}/>}/>
          </form>
          <h4>Share rules</h4>
          {!rules.length && <p className="pc-operations-empty">No share rules yet.</p>}
          {rules.map(row=><ListRow key={row.id} title={team.find(member=>member.id===row.scope)?.email ?? roleName[row.scope as StaffRole] ?? row.scope}
            icon={<Link size={16}/>} subtitle={row.affiliate_basis_points/100+"% affiliate · "+row.total_basis_points/100+"% total · "+new Date(row.effective_at).toLocaleDateString()}/>)}
        </>}
        </>}
        </div>}
      </>}
        {studioOpened && <div id={tabId+"-panel-studio"} role="tabpanel" aria-labelledby={headingId} hidden={tab!=="studio" || !!view}>
          <StudioWorkspace account={account} onDirtyChange={setStudioDirty} openPix={()=>leave("pix")}/>
        </div>}
        </div>
      </div>
    </div>
      {revokeTarget && <ConfirmDialog title="Revoke staff access?" message={"Remove staff permissions for "+revokeTarget.email+"."}
        confirmLabel="Revoke access" onCancel={()=>setRevokeTarget(undefined)}
        onConfirm={()=>{void action("revoke",{recipientId:revokeTarget.id});setRevokeTarget(undefined);}}/>}
      {exitMode && <ConfirmDialog title="Discard Studio edits?" message="Your unsaved edits will be discarded."
        confirmLabel="Discard edits" onConfirm={()=>leave(exitMode)} onCancel={()=>setExitMode(undefined)}/>}
  </GameDialog>;
}

export function GameOperationsEntry({account,canGiveFunds=false,ownerKnown=false}: {account:string;canGiveFunds?:boolean;ownerKnown?:boolean}) {
  const [role,setRole]=useState<StaffRole|null>(ownerKnown?"owner":null);
  const [open,setOpen]=useState(false), [message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  const processing=useRef(false);
  const [entry,setEntry]=useState<string|null>(()=>{
    const route=new URL(location.href).searchParams.get("game-operations");
    return route==="report" || route==="apply" ? route : null;
  });
  const invite=new URL(location.href).searchParams.get("staff-invite");
  useEffect(()=>{
    if(ownerKnown){setRole("owner");return;}
    let active=true;
    void operations<{role:StaffRole|null}>("access",account).then(x=>{if(active)setRole(x.role);}).catch(()=>{});
    return ()=>{active=false;};
  },[account,ownerKnown]);
  async function process<T>(route:string, payload:object, done:(reply:T)=>void) {
    if(processing.current) return;
    processing.current=true;
    setBusy(true);setMessage("");
    try{done(await operations<T>(route,account,payload));}catch(e){setMessage(err(e));}
    finally{processing.current=false;setBusy(false);}
  }
  return <>
    {role && <Button label={role==="owner"?"Owner Dashboard":"Staff workspace"} icon={<Wrench size={16}/>} onClick={()=>setOpen(true)}/>}
    {open && role && <OwnerDashboard key={account+"-"+role} account={account} role={role} canGiveFunds={canGiveFunds} close={()=>setOpen(false)}/>}
    {invite && <Button label="Accept staff invite" icon={<Link size={16}/>} disabled={busy} onClick={()=>void process<{role:StaffRole}>("accept",{token:invite},x=>{
      const url=new URL(location.href);url.searchParams.delete("staff-invite");history.replaceState(history.state,"",url);
      setRole(x.role);setOpen(true);
    })}/>}
    <div className="player-buttons">
      <Button label="Report issue" icon={<Activity size={16}/>} disabled={busy} onClick={()=>setEntry("report")}/>
      <Button label="Developer application" icon={<Briefcase size={16}/>} disabled={busy} onClick={()=>setEntry("apply")}/>
    </div>
    {entry && <form className="player-auth" onSubmit={e=>{
      e.preventDefault();
      const form=new FormData(e.currentTarget);
      if(entry==="report") void process<{id:string}>("report",{message:form.get("details")},x=>{setMessage("Report received · "+x.id.slice(0,8));setEntry(null);});
      else void process("apply",{portfolio:form.get("portfolio"),statement:form.get("details")},()=>{setMessage("Application submitted.");setEntry(null);});
    }}>
      {entry==="apply"&&<Field label="Portfolio URL"><input name="portfolio" type="url" required maxLength={500}/></Field>}
      <Field label={entry==="report"?"What happened?":"Tell us about your game development work"}>
        <textarea name="details" required minLength={entry==="report"?10:20} maxLength={2000}/>
      </Field>
      <Button label={entry==="report"?"Send report":"Submit application"} type="submit" variant="primary" disabled={busy}/>
      <Button label="Cancel" disabled={busy} onClick={()=>setEntry(null)}/>
    </form>}
    {message && <p role="status">{message}</p>}
  </>;
}
