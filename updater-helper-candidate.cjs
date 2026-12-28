'use strict';
const fs=require('node:fs/promises');
const {createWriteStream}=require('node:fs');
const {createHash}=require('node:crypto');
const {Readable,Transform}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const path=require('node:path');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const run=promisify(execFile);
const REPO='benben-42/aihub-secure-personal';
const API='https://api.github.com/repos/'+REPO+'/releases?per_page=30';
const MAX=300*1024*1024;
const HOSTS=new Set(['api.github.com','github.com','release-assets.githubusercontent.com','objects.githubusercontent.com','github-releases.githubusercontent.com']);
function version(s){const m=/^v?(\d{1,5})\.(\d{1,5})\.(\d{1,5})$/.exec(s||'');return m?m.slice(1).map(Number):null;}
function compare(a,b){const x=version(a),y=version(b);if(!x||!y)throw Error('版本格式错误');for(let i=0;i<3;i++){if(x[i]!==y[i])return Math.sign(x[i]-y[i]);}return 0;}
function selectRelease(rows,current){
 if(!Array.isArray(rows)||!version(current))throw Error('版本信息无效');
 const candidates=rows.filter(r=>r&&!r.draft&&version(r.tag_name)&&compare(r.tag_name,current)>0).sort((a,b)=>compare(b.tag_name,a.tag_name));
 for(const r of candidates){
  const v=version(r.tag_name).join('.'),name='AIHUB-Secure-Setup-'+v+'-x64.exe';
  const url='https://github.com/'+REPO+'/releases/download/'+r.tag_name+'/'+name;
  const a=Array.isArray(r.assets)&&r.assets.find(x=>x.name===name&&x.state==='uploaded'&&x.browser_download_url===url&&Number.isSafeInteger(x.size)&&x.size>0&&x.size<=MAX&&/^sha256:[0-9a-f]{64}$/i.test(x.digest||''));
  if(a)return {version:v,name,url,size:a.size,sha256:a.digest.slice(7).toLowerCase()};
 }
 if(candidates.length)throw Error('检测到新版，但没有带有效 SHA-256 的安装包。暂不更新。');
 return null;
}
async function request(url,{signal,fetcher=fetch}={}){
 for(let i=0;i<6;i++){
  const u=new URL(url);if(u.protocol!=='https:'||!HOSTS.has(u.hostname)||u.username||u.password||u.port)throw Error('更新服务器地址不受信任');
  const r=await fetcher(u.href,{redirect:'manual',signal,headers:{'User-Agent':'AIHUB-Secure-Update','Accept':u.hostname==='api.github.com'?'application/vnd.github+json':'application/octet-stream'}});
  if([301,302,303,307,308].includes(r.status)){const loc=r.headers.get('location');await r.body?.cancel();if(!loc)throw Error('更新服务器返回无效跳转');url=new URL(loc,u).href;continue;}
  if(!r.ok){await r.body?.cancel();throw Error('更新服务器返回 HTTP '+r.status);}
  return r;
 }
 throw Error('更新服务器跳转过多');
}
async function check(current,fetcher=fetch){const r=await request(API,{fetcher,signal:AbortSignal.timeout(30000)});return selectRelease(await r.json(),current);}
async function download(candidate,tempRoot,{fetcher=fetch,onProgress=()=>{}}={}){
 const {name,url,size,sha256}=candidate;
 if(!/^AIHUB-Secure-Setup-\d+\.\d+\.\d+-x64\.exe$/.test(name)||!Number.isSafeInteger(size)||size<=0||size>MAX||!/^[a-f0-9]{64}$/.test(sha256))throw Error('更新文件信息无效');
 const dir=await fs.mkdtemp(path.join(tempRoot,'aihub-update-')),file=path.join(dir,name);
 try{
  const r=await request(url,{fetcher,signal:AbortSignal.timeout(300000)});
  let received=0,last=0;const hash=createHash('sha256');
  const verify=new Transform({transform(chunk,_encoding,cb){received+=chunk.length;if(received>size||received>MAX)return cb(Error('安装包大小不符'));hash.update(chunk);const now=Date.now();if(now-last>300){last=now;onProgress(Math.floor(received*100/size));}cb(null,chunk);}});
  await pipeline(Readable.fromWeb(r.body),verify,createWriteStream(file,{flags:'wx',mode:0o600}));
  if(received!==size||hash.digest('hex')!==sha256)throw Error('安装包 SHA-256 校验失败，未运行安装包');
  onProgress(100);return {dir,file};
 } catch(e){await fs.rm(dir,{recursive:true,force:true});throw e;}
}
const psQuote=x=>"'"+String(x).replaceAll("'","''")+"'";
function upgradeScript({file,dir,sha256,exe,pid,logPath,readyPath}){
 // Fixed code; only validated downloaded file and installed executable paths
 // are interpolated as escaped literals. Wait until app exits before touching it.
 return [
  '$ErrorActionPreference = "Stop"',
  '$installer = '+psQuote(file),
  '$tempDir = '+psQuote(dir),
  '$exe = '+psQuote(exe),
  '$expected = '+psQuote(sha256),
  '$target = Split-Path -Parent $exe',
  '$logPath = '+psQuote(logPath||path.join(dir,'update.log')),
  '$readyPath = '+psQuote(readyPath||path.join(dir,'ready')),
  "$commitPath = Join-Path $tempDir 'apply-approved'",
  'function Log([string]$message) { Add-Content -LiteralPath $logPath -Value ((Get-Date -Format o) + " " + $message) -Encoding UTF8 }',
  'function Get-Sha256([string]$file) { $stream = [System.IO.File]::OpenRead($file); $hasher = [System.Security.Cryptography.SHA256]::Create(); try { return ([BitConverter]::ToString($hasher.ComputeHash($stream))).Replace("-","").ToLowerInvariant() } finally { $stream.Dispose(); $hasher.Dispose() } }',
  'try {',
  '  Log "helper started"',
  '  if ((Get-Sha256 $installer) -ne $expected) { throw "SHA-256 mismatch" }',
  '  Set-Content -LiteralPath $readyPath -Value "verified" -Encoding ASCII',
  '  $approveDeadline = (Get-Date).AddSeconds(30)',
  '  while (!(Test-Path -LiteralPath $commitPath) -and (Get-Date) -lt $approveDeadline) { Start-Sleep -Milliseconds 250 }',
  '  if (!(Test-Path -LiteralPath $commitPath)) { Log "handoff not confirmed; no installation"; exit 2 }',
  '  Wait-Process -Id '+Number(pid)+' -Timeout 60 -ErrorAction SilentlyContinue',
  '  if (Get-Process -Id '+Number(pid)+' -ErrorAction SilentlyContinue) { throw "AIHUB has not exited." }',
  '  if ((Get-Sha256 $installer) -ne $expected) { throw "SHA-256 mismatch" }',
  '  Log "parent exited; waiting for remaining application processes"',
  '  $deadline = (Get-Date).AddSeconds(30)',
  '  do { $running = @(Get-Process -Name ([System.IO.Path]::GetFileNameWithoutExtension($exe)) -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq $exe}); if ($running.Count -eq 0) { break }; Start-Sleep -Milliseconds 500 } while ((Get-Date) -lt $deadline)',
  '  if ($running.Count -gt 0) { throw "Application files are still in use." }',
  '  Log "parent exited; invoking verified installer"',
  '  $p = Start-Process -FilePath $installer -WorkingDirectory $tempDir -ArgumentList ("/S /D=" + $target) -PassThru -Wait',
  '  Log ("installer exit code " + $p.ExitCode)',
  '  if ($p.ExitCode -ne 0) { throw ("Installer exit code " + $p.ExitCode) }',
  '  Start-Process -FilePath $exe -WorkingDirectory $target',
  '  Log "update complete"',
  '  Remove-Item -LiteralPath $installer -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $readyPath -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $commitPath -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $tempDir -Force -ErrorAction SilentlyContinue',
  '} catch {',
  '  Log ("update error: " + $_.Exception.Message)',
  '  if (Test-Path -LiteralPath $commitPath) {',
  '    Add-Type -AssemblyName System.Windows.Forms -ErrorAction SilentlyContinue',
  '    try { [void][System.Windows.Forms.MessageBox]::Show(("AIHUB update failed. Existing user data was not deleted. " + $_.Exception.Message), "AIHUB Secure") } catch {}',
  '    if (Test-Path -LiteralPath $exe) { Start-Process -FilePath $exe -WorkingDirectory $target }',
  '  }',
  '  exit 1',
  '}'
 ].join('\r\n');
}
async function launchUpgrade(args){
 if(process.platform!=='win32'||path.basename(args.exe).toLowerCase()!=='aihub secure.exe')throw Error('仅支持已安装的 Windows 客户端更新');
 const readyPath=path.join(args.dir,'ready');const logPath=args.logPath||path.join(args.dir,'update.log');
 const script=upgradeScript({...args,readyPath,logPath});
 const shell=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
 const encode=text=>Buffer.from(text,'utf16le').toString('base64');
 // Windows owns detachment via Start-Process. The short bootstrap captures
 // diagnostics, while the verified child waits for the original app to exit.
 const bootstrap=[
  '$ErrorActionPreference = "Stop"',
  '$p = Start-Process -FilePath '+psQuote(shell)+' -ArgumentList '+psQuote('-NoProfile -NonInteractive -EncodedCommand '+encode(script))+' -WorkingDirectory '+psQuote(args.dir)+' -WindowStyle Hidden -RedirectStandardOutput '+psQuote(logPath+'.process.log')+' -RedirectStandardError '+psQuote(logPath+'.process-error.log')+' -PassThru',
  'Write-Output ("AIHUB_HELPER_PID=" + $p.Id)'
 ].join('\r\n');
 let result;try{result=await run(shell,['-NoProfile','-NonInteractive','-EncodedCommand',encode(bootstrap)],{cwd:args.dir,windowsHide:true,timeout:25000,maxBuffer:128*1024});}catch(e){await fs.appendFile(logPath+'.bootstrap.log',String(e.stderr||e.message).slice(0,8000)).catch(()=>{});throw Error('Windows 无法启动更新助手；原程序仍在运行。');}
 await fs.appendFile(logPath+'.bootstrap.log',String(result.stdout||'')+String(result.stderr||'')).catch(()=>{});
 if(!/AIHUB_HELPER_PID=\d+/.test(result.stdout))throw Error('Windows 未返回更新助手进程编号；原程序仍在运行。');
 const deadline=Date.now()+25000;let ready=false;
 while(Date.now()<deadline){try{if((await fs.readFile(readyPath,'utf8')).trim()==='verified'){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}
 if(!ready)throw Error('更新助手未通过启动校验，原程序仍在运行。请查看更新日志。');
 await fs.writeFile(path.join(args.dir,'apply-approved'),'confirmed',{flag:'wx',mode:0o600});
}
module.exports={compare,selectRelease,request,check,download,upgradeScript,launchUpgrade};
