// Run against a local development server with the developed fixture from architecture-fixtures.ts.
// CHROME_PATH=/path/to/chromium PROFILE_ORIGIN=http://127.0.0.1:5450 node scripts/review/device-checkpoint-browser.mjs /tmp/worlds/developed.json
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "./ui-lib.mjs";

const origin = new URL(process.env.PROFILE_ORIGIN ?? "http://127.0.0.1:5450");
assert(["localhost", "127.0.0.1"].includes(origin.hostname), "Use a local development server");
assert(process.argv[2], "Supply the developed synthetic fixture");
const developed = JSON.parse(readFileSync(process.argv[2], "utf8"));
assert(developed.mode === "god" && !developed.exampleWorldId, "Use a synthetic sandbox fixture");
const cases = process.env.CHECKPOINT_CASES?.split(',') ??
  ['routine', 'explicit-first', 'worker-first', 'other-tab', 'unreadable', 'lost-reply', 'failed-before-write',
    'retry-foreign-head', 'retry-paused-storage', 'cloud-ack', 'cloud-row-isolation', 'cloud-download-cache'];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-gpu']});
 try {
  const reports=[];
  for (const name of cases) {
   const context=await browser.newContext();
   const page=await context.newPage();
   const workers=[],errors=[];
   page.on('worker',worker=>workers.push(worker.url()));
   page.on('pageerror',error=>errors.push(error.message));
   try {
    await page.goto(new URL('/privacy.html', origin).href);
    const report=await page.evaluate(async({state,name})=>{
      const api=Object.assign({}, ...await Promise.all([
        import('/src/game/islandAutosave.ts'), import('/src/game/islandAutosaveProtocol.ts'),
        import('/src/game/deviceSaves.ts'), import('/src/game/deviceCheckpoint.ts'), import('/src/game/accountSync.ts'),
      ]));
      await api.openDeviceSaves();
      const db=await api.openPlayerDatabase();
      const key='pixel_civ_save_v1_god', pointer='pixel_civ_last_mode';
      const profile='guest';
      const assert=(value,message)=>{if(!value)throw Error(message);};
      const until=async(fn)=>{const stop=performance.now()+8500; while (!await fn()){ assert(performance.now()<stop,'wait timed out'); await new Promise(r=>setTimeout(r,15)); }};
      const disk=async()=> (await api.readRecords(profile)).find(row=>row.key===key);
      const allTickets=()=>new Promise((resolve,reject)=>{const q=db.transaction('meta').objectStore('meta').getAllKeys();q.onsuccess=()=>resolve(q.result.filter(key=>String(key).startsWith('autosave/')));q.onerror=()=>reject(q.error);});
      const external=async(row)=>new Promise((resolve,reject)=>{const t=db.transaction('saves','readwrite');t.objectStore('saves').put(row);t.oncomplete=resolve;t.onerror=()=>reject(t.error);});
      const authored=api.encodeIslandCheckpoint({state}).data;
      if (name==='cloud-download-cache') {
        await api.writePlayerItems([[key,authored]],key);
        await api.flushDevice();
        const original=await disk();
        const downloaded=api.encodeIslandCheckpoint({state:{...state,money:state.money+10}}).data;
        assert(await api.acceptCloud(profile,key,5,downloaded,original.rev,true),'cloud revision did not commit');
        const opened=api.readPlayerItem(key);
        assert((await disk()).data===downloaded,'cloud download did not reach IndexedDB');
        assert(opened===downloaded,'resume opened the old island immediately after a successful download');
        assert((await api.listRecovery()).some(copy=>copy.data===authored),'superseded device island was not preserved');
        await api.writePlayerItems([[key,authored]],key);
        await api.flushDevice();
        await api.acknowledgeUpload(await disk(),6);
        assert(!api.isCloudSavePending(key),'cloud acknowledgment returned before updating the cache');
        db.close();
        return {name,bytes:authored.length,mainSavePuts:0};
      }
      if (name==='cloud-row-isolation') {
        const player={id:'save-checks',email:'save-checks@example.test'};
        const preferences='pixel_civ_build_habits_v1';
        await api.activateEntryProfile(player);
        await api.writePlayerItems([[preferences,'{"recent":true}'],[key,authored],[pointer,'god']],key);
        await api.flushDevice();
        const received=new Map();
        let shouldFail=true;
        window.fetch=async (url, options={})=>{
          const path=String(url).split('/api/account/saves')[1];
          const item=path?.slice(1);
          if(path==='') {
            // An unrelated preference fails before the island's turn.
            return Response.json({saves:[{key:preferences,version:received.get(preferences)?.version ?? 0},
              ...[...received.values()].filter(row=>row.key!==preferences)]});
          }
          assert(options.method==='PUT','unexpected account request');
          if(item===preferences && shouldFail)
            return Response.json({code:'storage_unavailable',error:'One account record is temporarily unavailable.'},{status:503});
          const {baseVersion,data}=JSON.parse(options.body);
          const row={key:item,version:baseVersion+1,data};
          received.set(item,row);
          return Response.json({key:item,version:row.version});
        };
        await api.autosync();
        assert(received.has(key),'an unrelated error prevented the island from syncing');
        assert(await api.decodeSave(received.get(key).data)===authored,'cloud did not save the exact world');
        assert(api.syncState().failures.some(row=>row.key===preferences),'individual failure was hidden');
        shouldFail=false;
        await api.autosync();
        assert(received.has(preferences) && api.syncState().failures.length===0,'failed row never recovered');
        db.close();
        return {name,bytes:authored.length,mainSavePuts:0};
      }
      const actualMainPuts=[];
      const oldPut=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(...values){ const start=performance.now(); try{return oldPut.apply(this,values);} finally{actualMainPuts.push({store:this.name,ms:performance.now()-start});} };
      const Native=Worker;
      let send,deliver,instance;
      let simulatedFailure = false;
      const posts=[];
      window.Worker=class extends Native {
        constructor(...args){super(...args);instance=this;}
        set onmessage(listener){ super.onmessage=event=>{
          if(event.data?.kind==='durable' && ['worker-first','lost-reply','cloud-ack'].includes(name)) {
            deliver=()=>listener.call(this,event); return;
          }
          listener.call(this,event);
        };}
        postMessage(message,...args){
          if(message.kind==='persist' && name==='explicit-first') { send=()=>Native.prototype.postMessage.call(this,message,...args); return; }
          if(message.kind==='persist' && ['failed-before-write','retry-foreign-head'].includes(name)) throw Error('simulated lost transport');
          if(message.kind==='persist' && name==='retry-paused-storage' && !simulatedFailure) {
            simulatedFailure = true;
            setTimeout(()=>this.dispatchEvent(new MessageEvent('message', {data:{kind:'durable',sequence:message.sequence}})),0);
            return;
          }
          const now=performance.now();
          try{return super.postMessage(message,...args);}finally{posts.push({kind:message.kind,ms:performance.now()-now});}
        }
      };
      const old='old saved revision';
      if(name!=='routine'){
        api.writePlayerItems([[key,old],[pointer,'god']],key);
        await api.flushDevice();
      }
      if(name==='unreadable') api.reportUnreadableIsland(key,old);
      if(name==='other-tab'){
        const row=await disk();
        await external({...row,rev:'another-tab-id',data:'external newer branch',version:7});
      }
      let result;
      const autosave=new api.IslandAutosave(()=>({state}), ok=>{result=ok;});
      const before=actualMainPuts.length;
      autosave.queue();
      if(name==='explicit-first'){
        await until(()=>send);
        const pending=api.flushDevice();
        let flushed=false; void pending.then(()=>{flushed=true;});
        assert(api.readPlayerItem(key)===authored,'candidate missing from the synchronous cache');
        autosave.cancel();
        api.writePlayerItems([[key,old],[pointer,'slot-0']],key);
        await until(async()=>(await disk()).data===old && (await api.readRecords(profile)).find(row=>row.key===pointer)?.data==='slot-0');
        assert(!flushed,'flush returned before older worker was reconciled');
        send();
        await pending;
        await api.flushDevice();
        assert((await disk()).data===old,'worker overwrote explicit save equal to earlier content');
        assert((await api.readRecords(profile)).find(row=>row.key===pointer)?.data==='slot-0','stale resume pointer');
        assert((await api.listRecovery()).length===0,'own old job manufactured a conflict');
        assert(result===undefined,'cancelled save invoked completion callback');
      }else if(name==='worker-first'){
        await until(()=>deliver);
        assert((await disk()).data===authored,'native worker write missing before its reply');
        autosave.cancel();
        api.writePlayerItems([[key,'latest explicit revision'],[pointer,'slot-1']],key);
        deliver();
        await api.flushDevice();
        assert((await disk()).data==='latest explicit revision','write after worker lost');
        assert((await api.listRecovery()).length===0,'own completed worker became a conflict');
        assert(result===undefined,'cancelled save invoked completion callback');
      }else if(name==='lost-reply'){
        await until(()=>deliver);
        const prior=await disk();
        instance.onerror(new Event('error'));
        await until(()=>result!==undefined);
        await api.flushDevice();
        assert(result===true && (await disk()).rev===prior.rev,'lost reply rewrote or missed the committed revision');
      }else if(name==='cloud-ack'){
        await until(()=>deliver);
        const row=await disk();
        await api.acknowledgeUpload(row,9);
        deliver();
        await api.flushDevice();
        assert((await disk()).version===9 && !(await disk()).dirty,'durable cloud acknowledgment was lost');
        assert(api.readPlayerItem(key)===authored,'cloud write corrupted page cache');
      }else if(name==='retry-paused-storage'){
        await until(()=>result===false);
        assert((await disk()).data===old,'failed transaction changed disk');
        await until(()=>result===true);
        assert((await disk()).data===authored,'a paused island never retried its pending edit');
      }else if(['failed-before-write','retry-foreign-head'].includes(name)){
        await until(()=>result!==undefined);
        assert(result===false,'transport failure was reported as saved');
        let error=false; try{await api.flushDevice();}catch{error=true;}
        assert(error && /Saving to this device failed/.test(api.deviceIssue()),'tracked save failure missing');
        assert((await disk()).data===old,'failed write changed durable data');
        if(name==='retry-foreign-head'){
          const row=await disk();
          await external({...row,rev:'foreign-after-failure',data:'foreign durable revision',version:8});
        }
        const outcome=await api.writePlayerItems([[key,'retry successful'],[pointer,'slot-1']],key);
        await api.flushDevice();
        if(name==='retry-foreign-head'){
          assert((await disk()).data==='foreign durable revision','retry overwrote the newer durable branch');
          assert((await api.listRecovery()).some(row=>row.data==='retry successful'),'local retry was not preserved in Recovery');
          assert(outcome==='recovery' && api.readPlayerItem(pointer)==='god','archived save took over the active slot');
        }else{
          assert((await disk()).data==='retry successful','canonical retry after failure did not save');
          assert(outcome==='saved','committed retry was not acknowledged');
        }
      }else{
        await until(()=>result!==undefined);
        assert(result===true,'routine IndexedDB save failed');
        await api.flushDevice();
        if(name==='other-tab'){
          assert((await disk()).data==='external newer branch','lost genuine other-tab copy');
          assert((await api.listRecovery()).some(row=>row.label.startsWith('Other tab ') && row.data===authored),'worker branch missing from Recovery copies');
          assert(/Another tab/.test(api.deviceIssue()),'conflict notice missing');
        }else{
          assert((await disk()).data===authored && (await disk()).encodedIsland,'durable data differs from canonical JSON');
          if(name==='routine'){
            const prior=await disk();
            const tile=Object.keys(state.infrastructure.voxels)[0];
            const patch=state.infrastructure.voxels[tile];
            state.infrastructure.voxels[tile]={...patch,cols:{...patch.cols,0:{y:1.25,m:'rock',w:'dry'}}};
            state.activePlaySec+=.25;
            result=undefined;
            autosave.queue();
            await until(()=>result!==undefined);
            await api.flushDevice();
            const latest=await disk();
            assert(result===true && latest.rev!==prior.rev && latest.data===api.encodeIslandCheckpoint({state}).data,'second checkpoint differs from the edited snapshot');
          }
          if(name==='unreadable'){
            assert((await disk()).recoveryPending===true,'replacement missing Recovery flag');
            assert((await api.listRecovery()).some(row=>row.kind==='unreadable-island' && row.data===old),'unreadable original not archived');
          }
        }
      }
      assert((await allTickets()).length===0,'durable tickets were not reclaimed');
      const mainWrites=actualMainPuts.slice(before).filter(put=>put.store==='saves');
      if(['routine','other-tab','unreadable','lost-reply'].includes(name)) assert(mainWrites.length===0,'routine save put ran on the page');
      autosave.dispose(); db.close();
      return {name,bytes:authored.length,mainSavePuts:mainWrites.length,largestPageWorkerPostMs:Math.max(0,...posts.map(post=>post.ms)),posts:posts.filter(post=>post.kind==='persist')};
    },{state:developed,name});
    assert.deepEqual(errors,[]);
    if (!['cloud-row-isolation','cloud-download-cache'].includes(name)) assert(workers.some(url=>url.includes('islandAutosave.worker')));
    reports.push({...report,workers});
    console.error('PASS',name,report.mainSavePuts);
   } finally {await context.close();}
  }
  console.log(JSON.stringify(reports,null,2));
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
