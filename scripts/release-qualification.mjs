// SPDX-License-Identifier: Apache-2.0
// Local, exact-commit release qualification. Never tags, merges or approves.
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {openSync,closeSync,readFileSync,writeFileSync,mkdirSync,realpathSync,readdirSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,relative,dirname,basename,sep,isAbsolute,join} from 'node:path';
import {cpus,release} from 'node:os';

const baseline='9d2dc3b55510da15fffd6ef77d1783d668d201e2';
const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function git(...args){
 const r=spawnSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
 if(r.error||r.status!==0)throw Error('git '+args.join(' ')+': '+(r.error?.message??r.stderr));
 return r.stdout.trim();
}
function clean(){return git('status','--porcelain=v1','--untracked-files=all')==='';}
function inside(path){const rel=relative(root,path);return rel===''||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep));}
function options(args){
 let out=null,smoke=false,http=false,headed=false;
 for(let i=0;i<args.length;i++){
  const arg=args[i];
  if(arg==='--out'){if(out!==null||!args[i+1]||args[i+1].startsWith('--'))throw Error('Missing or duplicate --out');out=args[++i];}
  else if(arg==='--smoke'&&!smoke)smoke=true;
  else if(arg==='--standalone-http'&&!http)http=true;
  else if(arg==='--headed'&&!headed)headed=true;
  else throw Error('Unknown or duplicate option '+arg);
 }
 if(!out)throw Error('Usage: node scripts/release-qualification.mjs --out NEW_DIRECTORY [--smoke] [--standalone-http] [--headed]');
 return {out,smoke,http,headed};
}
function main(){
 const opts=options(process.argv.slice(2));
 if(Number(process.versions.node.split('.')[0])<22)throw Error('Node 22 or newer required');
 const head=git('rev-parse','HEAD^{commit}'),tree=git('rev-parse','HEAD^{tree}');
 if(!clean())throw Error('Qualification requires a clean checkout, including untracked files');
 // The output parent must already exist; resolving it prevents symlink aliases
 // from accidentally writing qualification logs into the checkout.
 const requested=resolve(opts.out),out=join(realpathSync(dirname(requested)),basename(requested));
 if(inside(out))throw Error('Evidence directory must be outside the checkout');
 mkdirSync(out,{recursive:false,mode:0o700});
 const dist=join(root,'dist/e8-pinball.html'),initial=readFileSync(dist);
 const report={kind:'e8-release-qualification',schemaVersion:1,release:'1.0.0',baseline,head,tree,
  mode:opts.smoke?'smoke':'full',startedAt:new Date().toISOString(),
  runtime:{node:process.version,platform:process.platform,arch:process.arch,kernel:release(),cpu:cpus()[0]?.model??'unknown'},
  browser:{transport:opts.http?'http-disconnected':'file-disconnected',headed:opts.headed,executable:process.env.CHROME??'google-chrome'},
  standalone:{bytes:initial.length,sha256:sha(initial)},stages:[],automatedGate:'running',ownerAcceptance:'not-assessed',releaseAuthorized:false};
 const reportPath=join(out,'qualification.json');
 const flush=()=>writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');
 flush();
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('E8_')&&!['HEADED','SCREENSHOT','LAB_SCREENSHOT','FOUNDRY_SCREENSHOT','ROUTE_SCREENSHOT','NODE_OPTIONS'].includes(k)));
 const count=opts.smoke?16:1000;
 // Preserve stage logs even when a process errors, times out or fails an assertion.
 function stage(name,args,{command=process.execPath,extra={},timeout=45*60*1000}={}){
  const log=name+'.stdout',err=name+'.stderr',stdout=openSync(join(out,log),'wx'),stderr=openSync(join(out,err),'wx');
  const row={name,command,args,stdout:log,stderr:err,startedAt:new Date().toISOString(),status:'running'};report.stages.push(row);flush();
  let result;
  try{result=spawnSync(command,args,{cwd:root,env:{...env,...extra},stdio:['ignore',stdout,stderr],timeout,killSignal:'SIGKILL'});}
  catch(e){result={error:e,status:null};}
  finally{closeSync(stdout);closeSync(stderr);}
  row.exitCode=result.status??null;row.signal=result.signal??null;
  if(result.error)row.error=result.error.message;
  row.status=result.status===0&&!result.error?'passed':'failed';row.finishedAt=new Date().toISOString();
  row.stdoutSha256=sha(readFileSync(join(out,log)));row.stderrSha256=sha(readFileSync(join(out,err)));
  flush();console.log(name+': '+row.status);
  return row.status==='passed';
 }
 try{
  // Fail closed if any released runtime source or vendored pin changed.
  // Deliberate future mechanics fixes require a separately reviewed identity decision.
  stage('released-runtime-identity',['diff','--exit-code',baseline,head,'--','game','vendor'],{command:'git',timeout:60000});
  const tests=readdirSync(join(root,'tests')).filter(n=>n.endsWith('.test.mjs')).sort().map(n=>'tests/'+n);
  if(!tests.length)throw Error('No regression tests');
  stage('regression',['--test',...tests]);
  stage('complete-matrix',['tests/release-matrix.mjs']);
  stage('multiball-activation-matrix',['tests/release-multiball.mjs']);
  for(const profile of ['precision','arcade']){
   const dir=join(out,profile);mkdirSync(dir);
   const extra={E8_FLIPPER_PROFILE:profile,E8_FAILURE_DIR:dir,E8_ROUTE_FAILURE:join(dir,'route-failure.json'),E8_CONTACT_FAILURE:join(dir,'contact-failure.json')};
   stage('games-'+profile,['--expose-gc','tests/core-stress.mjs',String(count)],{extra});
   stage('contacts-'+profile,['tests/mechanics-stress.mjs',String(count)],{extra});
   stage('routes-'+profile,['tests/route-endurance.mjs',String(count)],{extra});
  }
  stage('matches',['tests/match-stress.mjs',String(count)],{extra:{E8_MATCH_FAILURE:join(out,'match-failure.json')}});
  stage('multiball',['tests/multiball-stress.mjs',String(count)]);
  stage('collection',['tests/collection-stress.mjs',String(opts.smoke?56:1000)]);
  stage('tracker',['--expose-gc','tests/tracker-qualification.mjs',String(count)]);
  for(const mode of ['mechanical','lifecycle'])stage('audio-'+mode,['--expose-gc','tests/audio-endurance.mjs',mode,String(count)]);
  stage('audio-mix',['tests/audio-mix.mjs']);
  stage('creator-validate',['scripts/table-foundry.mjs','validate','tests/fixtures/foundry-project.json']);
  stage('creator-practice',['scripts/table-foundry.mjs','verify-practice','tests/fixtures/foundry-practice.json']);
  const packageOK=stage('standalone-first',['scripts/offline.mjs','--check'])&&stage('standalone-repeat',['scripts/offline.mjs','--check']);
  if(packageOK){
   const browserEnv={...(opts.http?{E8_STANDALONE_HTTP:'1'}:{}),...(opts.headed?{HEADED:'1'}:{})};
   stage('browser',['scripts/browser.mjs'],{extra:{...browserEnv,E8_EVIDENCE:join(out,'browser.json'),...(opts.smoke?{}:{E8_LONG_RUN:'1'})}});
   if(!opts.smoke)stage('browser-replay-matrix',['scripts/browser.mjs'],{extra:{...browserEnv,E8_REPLAY_MATRIX:join(out,'browser-replay-matrix.json')}});
  }else{report.stages.push({name:'browser',status:'skipped',reason:'Standalone byte check failed'});flush();}
 }catch(e){report.runnerError=String(e);}
 try{
  report.checkoutUnchanged=clean()&&git('rev-parse','HEAD^{commit}')===head&&git('rev-parse','HEAD^{tree}')===tree;
  report.standaloneUnchanged=initial.equals(readFileSync(dist));
 }catch(e){report.runnerError??=String(e);report.checkoutUnchanged=false;report.standaloneUnchanged=false;}
 report.finishedAt=new Date().toISOString();
 const pass=!report.runnerError&&report.checkoutUnchanged&&report.standaloneUnchanged&&report.stages.length>0&&report.stages.every(s=>s.status==='passed');
 report.automatedGate=pass?(opts.smoke?'smoke-passed-not-release-qualified':'passed'):'failed';
 // Hash all evidence files other than the report itself, including nested failure prefixes.
 report.files=[];
 function walk(dir){for(const name of readdirSync(dir).sort()){const p=join(dir,name);if(p===reportPath)continue;const st=statSync(p);if(st.isDirectory())walk(p);else if(st.isFile()){const bytes=readFileSync(p);report.files.push({path:relative(out,p),bytes:bytes.length,sha256:sha(bytes)});}}}
 walk(out);flush();console.log('Evidence: '+reportPath+' · '+report.automatedGate);
 if(!pass)process.exitCode=1;
}
try{main();}catch(e){console.error(e.message);process.exitCode=1;}
