'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),{setTimeout:delay}=require('node:timers/promises');
const {createHash}=require('node:crypto'),{spawn,execFile}=require('node:child_process'),{promisify}=require('node:util');
const {_electron}=require('playwright-core');const U=require('./updater-helper-candidate.cjs');
const run=promisify(execFile);
if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||!process.env.RUNNER_TEMP)throw Error('Disposable runner required');
const exe=path.resolve(process.argv[2]),candidate=path.resolve(process.argv[3]);if(!exe.startsWith(path.resolve(process.env.RUNNER_TEMP)+path.sep)||!exe.includes('AIHUB Helper Smoke ')||path.basename(exe)!=='AIHUB Secure.exe'||!candidate.endsWith('AIHUB-Secure-Setup-0.1.8-x64.exe'))throw Error('Refusing nonfixture app');
const appData=path.join(process.env.APPDATA,'AIHUB-Secure-Personal'),log=path.join(appData,'update-status.log');
const hash=async f=>createHash('sha256').update(await fs.readFile(f)).digest('hex');
let app;
async function until(fn,reason,ms=60000){const end=Date.now()+ms;let e;while(Date.now()<end){try{const r=await fn();if(r)return r;}catch(err){e=err;}await delay(400);}throw Error(reason+(e?': '+e.message:''));}
const psQuote=x=>"'"+String(x).replaceAll("'","''")+"'";
async function ps(src){return run('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(src,'utf16le').toString('base64')],{timeout:40000,maxBuffer:1024*1024});}
(async()=>{
 app=await _electron.launch({executablePath:exe,cwd:path.dirname(exe),args:[],timeout:60000});
 const page=await app.firstWindow();await page.locator('#accountForm').waitFor({state:'visible'});assert.equal(await app.evaluate(({app})=>app.getVersion()),'0.1.7');
 await page.locator('#themeSelect').selectOption('dark');await page.locator('#platform').selectOption('muse');await page.locator('#accountName').fill('CI helper account');await page.locator('#accountForm button[type=submit]').click();
 const a=await until(async()=>(await page.evaluate(()=>window.hub.state())).accounts.find(a=>a.name==='CI helper account'),'fixture account missing');
 await page.locator('#newTask').click();await page.locator('#title').fill('CI helper task');await page.locator('#assignee').selectOption(a.id);await page.locator('#taskForm button[type=submit]').click();await until(async()=>(await page.evaluate(()=>window.hub.state())).tasks.length===1,'fixture task missing');
 const domain='https://aihub-ci.invalid/',name='upgrade_helper_probe';await app.evaluate(async({session},p)=>{const s=session.fromPartition('persist:aihub-secure-'+p.id);await s.cookies.set({url:p.url,name:p.name,value:'verified-before',secure:true,expirationDate:Math.floor(Date.now()/1000)+86400});await s.cookies.flushStore();},{id:a.id,url:domain,name});
 const stateHash=await hash(path.join(appData,'tasks.json'));
 const temp=await fs.mkdtemp(path.join(process.env.TEMP,'aihub-update-test-')),file=path.join(temp,path.basename(candidate));await fs.copyFile(candidate,file);
 const sha256=await hash(file);
 const childPid=app.process().pid;
 console.log('HELPER_START',childPid,sha256);
 const script=U.upgradeScript({dir:temp,file,sha256,exe,pid:childPid,logPath:log,readyPath:path.join(temp,'ready')});await ps('[void][ScriptBlock]::Create('+psQuote(script)+'); Write-Output PARSE_OK').then(r=>console.log(r.stdout));await U.launchUpgrade({dir:temp,file,sha256,exe,pid:childPid,logPath:log});console.log('HELPER_READY');
 await app.close();app=null;
 await until(async()=> (await fs.readFile(log,'utf8')).includes('update complete'),'helper did not complete',180000);
 console.log('HELPER_LOG',await fs.readFile(log,'utf8'));
 assert.equal(await hash(path.join(appData,'tasks.json')),stateHash);
 // Check an actual new process was relaunched and gracefully close it before
 // opening with the external inspector to verify fixture data and cookies.
 const running=await until(async()=>{
 const {stdout}=await ps('$target='+psQuote(exe)+'; Get-Process -Name "AIHUB Secure" -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $target -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1 -ExpandProperty Id');return Number(stdout.trim())||null;},'auto restart not observed',60000);
 await ps('$p=Get-Process -Id '+running+'; if($p.Path -ne '+psQuote(exe)+'){throw "Wrong test process"}; if(-not $p.CloseMainWindow()){throw "Close failed"}; $p.WaitForExit(30000)');
 await delay(1500);
 app=await _electron.launch({executablePath:exe,cwd:path.dirname(exe),args:[],timeout:60000});
 const p2=await app.firstWindow();await p2.locator('#accountForm').waitFor({state:'visible'});assert.equal(await app.evaluate(({app})=>app.getVersion()),'0.1.8');
 const st=await p2.evaluate(()=>window.hub.state());assert.ok(st.accounts.some(x=>x.id===a.id));assert.ok(st.tasks.some(x=>x.title==='CI helper task'));assert.equal(await p2.locator('html').getAttribute('data-theme'),'dark');
 const cookies=await app.evaluate(async({session},p)=>(await session.fromPartition('persist:aihub-secure-'+p.id).cookies.get({url:p.url,name:p.name})).map(c=>c.value),{id:a.id,url:domain,name});assert.deepEqual(cookies,['verified-before']);
 console.log('CANDIDATE_HELPER_REAL_UPGRADE_OK v0.1.7 -> v0.1.8; separately invoked production helper, not end-to-end update button');
})().catch(async e=>{console.error(String(e.stack||e));for(const name of [log,log+'.process.log',log+'.process-error.log',log+'.bootstrap.log']){try{console.log('HELPER_DIAGNOSTIC '+name,await fs.readFile(name,'utf8'));}catch(err){console.log('HELPER_DIAGNOSTIC_MISSING',name,err.code);}}process.exitCode=1;}).finally(async()=>{if(app)try{await app.close();}catch{}});
