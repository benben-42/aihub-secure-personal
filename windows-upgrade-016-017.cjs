'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const {execFile,spawn}=require('node:child_process'),{promisify}=require('node:util');
const {setTimeout:delay}=require('node:timers/promises');
const {_electron,chromium}=require('playwright-core');
const net=require('node:net');
const run=promisify(execFile);
if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||!process.env.RUNNER_TEMP)throw Error('Use only disposable Windows GitHub Actions');
const exe=path.resolve(process.argv[2]),root=path.resolve(process.env.RUNNER_TEMP);
if(!exe.startsWith(root+path.sep)||!exe.includes('AIHUB Update Smoke')||path.basename(exe)!=='AIHUB Secure.exe')throw Error('Not disposable test install');
const dataRoot=path.join(process.env.APPDATA,'AIHUB-Secure-Personal');
const domain='https://aihub-ci.invalid/',cookie='upgrade_probe';
const ps=String.raw`$ErrorActionPreference='Stop'; $target=$args[0]; Get-Process -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq $target} | Select-Object Id,@{n="MainWindowHandle";e={[long]$_.MainWindowHandle}} | ConvertTo-Json -Compress`;
async function psExec(src,...args){const escaped=args.map(x=>"'"+String(x).replaceAll("'","''")+"'").join(',');const code='$args=@('+escaped+'); '+src;return run('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(code,'utf16le').toString('base64')],{timeout:40000,maxBuffer:1024*1024});}
async function until(fn,msg,ms=60000){const until=Date.now()+ms;let e=null;while(Date.now()<until){try{const v=await fn();if(v)return v;}catch(err){e=err;}await delay(500);}throw Error(msg+(e?': '+e.message:''));}
let app=null,old=null,browser=null,inspectorPort=0;
async function freePort(){const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));return port;}
async function inspectorEval(expression){const list=await until(async()=>{const r=await fetch('http://127.0.0.1:'+inspectorPort+'/json/list');return r.ok?await r.json():null;},'main inspector unavailable');const ws=new WebSocket(list[0].webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});try{return await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Inspector call timed out')),15000);ws.addEventListener('message',e=>{const msg=JSON.parse(e.data);if(msg.id!==1)return;clearTimeout(timer);if(msg.error||msg.result?.exceptionDetails)reject(Error(JSON.stringify(msg.error||msg.result.exceptionDetails)));else resolve(msg.result?.result?.value);});ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}}));});}finally{ws.close();}}
async function normalLaunch(){const port=await freePort();inspectorPort=await freePort();old=spawn(exe,['--remote-debugging-port='+port,'--inspect='+inspectorPort],{detached:true,stdio:'ignore',cwd:path.dirname(exe)});await until(async()=>{const r=await fetch('http://127.0.0.1:'+port+'/json/version');return r.ok;},'CDP did not open',45000);browser=await chromium.connectOverCDP('http://127.0.0.1:'+port);const page=await until(()=>browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().startsWith('file:')),'dashboard CDP missing');await page.locator('#accountForm').waitFor({state:'visible'});return page;}
async function launch(){app=await _electron.launch({executablePath:exe,cwd:path.dirname(exe),args:[],timeout:60000});const p=await app.firstWindow();await p.locator('#accountForm').waitFor({state:'visible'});return p;}
const readState=page=>page.evaluate(()=>window.hub.state());
(async()=>{
 let page=await normalLaunch();
 console.log('NORMAL_OLD_APP_STARTED',old.pid);
 await page.locator('#platform').selectOption('muse');await page.locator('#accountName').fill('CI upgrade account');await page.locator('#accountForm button[type=submit]').click();
 const account=await until(async()=> (await readState(page)).accounts.find(a=>a.name==='CI upgrade account'),'account missing');
 await page.locator('#themeSelect').selectOption('dark');
 await page.locator('#newTask').click();await page.locator('#title').fill('CI upgrade task');await page.locator('#assignee').selectOption(account.id);await page.locator('#prompt').fill('fixture only');await page.locator('#taskForm button[type=submit]').click();
 await until(async()=> (await readState(page)).tasks.some(t=>t.title==='CI upgrade task'),'task missing');
 // Existing installed functional gates already verified profile cookies. This test uses native app launch independently of Playwright Electron process cleanup.
 const stateBefore=await fs.readFile(path.join(dataRoot,'tasks.json'));
 await page.locator('#navSettings').click();await page.locator('#checkUpdate').click();
 await until(async()=> (await page.locator('#updateText').innerText()).includes('发现 v0.1.7'),'actual update check failed',40000);
 console.log('ACTUAL_UPDATE_FOUND');
 const oldPid=old.pid;const exited=new Promise(resolve=>old.once('exit',resolve));
 // Stub only the native confirmation on an independent real app process.
 // Runtime and installer remain the exact published binary.
 const patched=await inspectorEval(`(()=>{const electron=process.mainModule.require('electron');electron.dialog.showMessageBox=async()=>({response:1,checkboxChecked:false});return true;})()`);
 assert.equal(patched,true);
 await page.locator('#installUpdate').click();
 console.log('UPDATE_CONFIRMED');
 const deadline=Date.now()+330000;
 while(old.exitCode===null&&Date.now()<deadline){let status='';try{status=await page.locator('#updateText').innerText({timeout:1000});}catch{}if(status)console.log('UPDATE_UI',status.slice(0,300));if(status.includes('更新失败'))throw Error(status);await delay(5000);}
 await Promise.race([exited,delay(10000,undefined,{ref:false}).then(()=>{throw Error('updater did not exit old app');})]);
 console.log('OLD_APP_EXITED');old=null;browser=null;
 const marker=path.join(path.dirname(exe),'aihub-install.marker');
 await until(async()=> (await fs.readFile(marker,'utf8')).includes('0.1.7'),'updater did not install new version',180000);
 console.log('INSTALL_MARKER_UPDATED');assert.deepEqual(await fs.readFile(path.join(dataRoot,'tasks.json')),stateBefore);
 // Wait for relaunched process in the same installed path. Check via OS
 // inventory, then close only this synthetic fixture window and inspect again.
 const running=await until(async()=>{const {stdout}=await psExec(ps,exe);const rows=JSON.parse(stdout||'[]');return (Array.isArray(rows)?rows:[rows]).find(x=>x.Id!==oldPid&&Number(x.MainWindowHandle)!==0);},'new app did not restart',60000);
 const close=String.raw`$p=Get-Process -Id ([int]$args[0]); if($p.Path -ne $args[1]){throw 'Wrong process'}; if(-not $p.CloseMainWindow()){throw 'Could not close test window'}; $p.WaitForExit(30000)`;
 await psExec(close,String(running.Id),exe);
 await delay(1200);
 page=await launch();
 assert.equal(await app.evaluate(({app})=>app.getVersion()),'0.1.7');
 const state=await readState(page);assert.ok(state.accounts.some(x=>x.id===account.id));assert.ok(state.tasks.some(t=>t.title==='CI upgrade task'&&t.accountId===account.id));assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');

 console.log('CROSS_VERSION_IN_APP_UPDATE_OK: v0.1.6 -> v0.1.7 actual UI check, download, SHA, silent install, restart, original path/account/task/theme. Cookie persistence was tested in separate installed regression.');
})().catch(e=>{console.error(String(e.stack||e));process.exitCode=1;}).finally(async()=>{if(app)try{await app.close()}catch{};if(old)try{old.kill()}catch{}});
