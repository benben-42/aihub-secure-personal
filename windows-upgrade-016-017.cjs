'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const {execFile}=require('node:child_process'),{promisify}=require('node:util');
const {setTimeout:delay}=require('node:timers/promises');
const {_electron}=require('playwright-core');
const run=promisify(execFile);
if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||!process.env.RUNNER_TEMP)throw Error('Use only disposable Windows GitHub Actions');
const exe=path.resolve(process.argv[2]),root=path.resolve(process.env.RUNNER_TEMP);
if(!exe.startsWith(root+path.sep)||!exe.includes('AIHUB Update Smoke')||path.basename(exe)!=='AIHUB Secure.exe')throw Error('Not disposable test install');
const dataRoot=path.join(process.env.APPDATA,'AIHUB-Secure-Personal');
const domain='https://aihub-ci.invalid/',cookie='upgrade_probe';
const ps=String.raw`$ErrorActionPreference='Stop'; $target=$args[0]; Get-Process -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq $target} | Select-Object Id,@{n="MainWindowHandle";e={[long]$_.MainWindowHandle}} | ConvertTo-Json -Compress`;
async function psExec(src,...args){const escaped=args.map(x=>"'"+String(x).replaceAll("'","''")+"'").join(',');const code='$args=@('+escaped+'); '+src;return run('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(code,'utf16le').toString('base64')],{timeout:40000,maxBuffer:1024*1024});}
async function until(fn,msg,ms=60000){const until=Date.now()+ms;let e=null;while(Date.now()<until){try{const v=await fn();if(v)return v;}catch(err){e=err;}await delay(500);}throw Error(msg+(e?': '+e.message:''));}
let app=null;
async function launch(){app=await _electron.launch({executablePath:exe,cwd:path.dirname(exe),args:[],timeout:60000});const p=await app.firstWindow();await p.locator('#accountForm').waitFor({state:'visible'});return p;}
const readState=page=>page.evaluate(()=>window.hub.state());
(async()=>{
 let page=await launch();
 assert.equal(await app.evaluate(({app})=>app.getVersion()),'0.1.6');
 await page.locator('#platform').selectOption('muse');await page.locator('#accountName').fill('CI upgrade account');await page.locator('#accountForm button[type=submit]').click();
 const account=await until(async()=> (await readState(page)).accounts.find(a=>a.name==='CI upgrade account'),'account missing');
 await page.locator('#themeSelect').selectOption('dark');
 await page.locator('#newTask').click();await page.locator('#title').fill('CI upgrade task');await page.locator('#assignee').selectOption(account.id);await page.locator('#prompt').fill('fixture only');await page.locator('#taskForm button[type=submit]').click();
 await until(async()=> (await readState(page)).tasks.some(t=>t.title==='CI upgrade task'),'task missing');
 await app.evaluate(async({session},p)=>{const s=session.fromPartition('persist:aihub-secure-'+p.id);await s.cookies.set({url:p.url,name:p.cookie,value:'synthetic-upgrade',secure:true,expirationDate:Math.floor(Date.now()/1000)+86400});await s.cookies.flushStore();},{id:account.id,url:domain,cookie});
 const stateBefore=await fs.readFile(path.join(dataRoot,'tasks.json'));
 await page.locator('#navSettings').click();await page.locator('#checkUpdate').click();
 await until(async()=> (await page.locator('#updateText').innerText()).includes('发现 v0.1.7'),'actual update check failed',40000);
 // Test-only native confirmation stub, not a shipped hook.
 await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1,checkboxChecked:false});});
 const oldPid=app.process().pid;const exited=new Promise(resolve=>app.process().once('exit',resolve));
 await page.locator('#installUpdate').click();await Promise.race([exited,delay(360000,undefined,{ref:false}).then(()=>{throw Error('updater did not exit old app');})]);
 app=null;
 const marker=path.join(path.dirname(exe),'aihub-install.marker');
 await until(async()=> (await fs.readFile(marker,'utf8')).includes('0.1.7'),'updater did not install new version',180000);
 assert.deepEqual(await fs.readFile(path.join(dataRoot,'tasks.json')),stateBefore);
 // Wait for relaunched process in the same installed path. Check via OS
 // inventory, then close only this synthetic fixture window and inspect again.
 const running=await until(async()=>{const {stdout}=await psExec(ps,exe);const rows=JSON.parse(stdout||'[]');return (Array.isArray(rows)?rows:[rows]).find(x=>x.Id!==oldPid&&Number(x.MainWindowHandle)!==0);},'new app did not restart',60000);
 const close=String.raw`$p=Get-Process -Id ([int]$args[0]); if($p.Path -ne $args[1]){throw 'Wrong process'}; if(-not $p.CloseMainWindow()){throw 'Could not close test window'}; $p.WaitForExit(30000)`;
 await psExec(close,String(running.Id),exe);
 await delay(1200);
 page=await launch();
 assert.equal(await app.evaluate(({app})=>app.getVersion()),'0.1.7');
 const state=await readState(page);assert.ok(state.accounts.some(x=>x.id===account.id));assert.ok(state.tasks.some(t=>t.title==='CI upgrade task'&&t.accountId===account.id));assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 const got=await app.evaluate(async({session},p)=>(await session.fromPartition('persist:aihub-secure-'+p.id).cookies.get({url:p.url,name:p.cookie})).map(c=>c.value),{id:account.id,url:domain,cookie});
 assert.deepEqual(got,['synthetic-upgrade']);
 console.log('CROSS_VERSION_IN_APP_UPDATE_OK: v0.1.6 -> v0.1.7 actual UI check, download, SHA, silent install, restart, original path/account/task/theme/cookie.');
})().catch(e=>{console.error(String(e.stack||e));process.exitCode=1;}).finally(async()=>{if(app)try{await app.close()}catch{}});
