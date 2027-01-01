import {spawnSync} from "node:child_process";
import {realpathSync,mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {definitions} from "./definitions.ts";
import {checkContent,hash,ask,event,rework,producer,type Project,type Task,type Evidence,type Binding} from "./execution.ts";
import {ensure} from "./domain.ts";

const documents:Record<string,string>={brief:"PRODUCT-BRIEF",requirements:"REQUIREMENTS",design:"DESIGN","test-plan":"TEST-PLAN",qa:"TEST-REPORT"};
export const checks=["BUILD","TESTS","STYLE","DIFF-SIZE","EXISTING-TEST-CHANGES"].map(x=>"QG-"+x);
export function gateIds(step:string){
  return step==="implementation"?checks:documents[step]?["QG-"+documents[step]+"-STRUCTURE"]:[];
}
export function runGate(id:string,inputs:string[],options:{definitions?:Record<string,string>;repo?:string;base?:string;candidate?:string}={}):Evidence{
  const {base,candidate,repo}=options;
  const source=(options.definitions??definitions)[id]??"";
  const script=source.match(/^```bash\n([\s\S]*?)^```$/m)?.[1];
  const result:Evidence={id,base,candidate,input:hash(JSON.stringify([base,candidate,...inputs])),version:hash(source),
    mandatory:!/^mandatory: false$/m.test(source),result:"NOT RUN",code:null,log:"No trusted verifier"};
  if(!script || !(id.endsWith("-STRUCTURE") || checks.slice(3).includes(id))) return result;
  if(repo && (!checks.slice(3).includes(id) || ![base,candidate].every(s=>s && /^[a-f0-9]{40}$/.test(s)))) return result;
  if(!repo && !id.endsWith("-STRUCTURE")) return result;
  const dir=mkdtempSync(realpathSync(tmpdir())+"/agentcraft-gate-");
  try{
    const files=inputs.map((body,i)=>{
      const name=dir+"/"+i+".md";
      writeFileSync(name,body,{mode:0o600});
      return name;
    });
    const output=spawnSync("/bin/bash",["-c",script,"gate",...files],{cwd:repo??dir,timeout:15000,
      env:{PATH:"/usr/bin:/bin",LC_ALL:"C",BASE:base,CANDIDATE:candidate,HOME:dir,GIT_CONFIG_NOSYSTEM:"1"},encoding:"utf8"});
    result.code=output.status;
    result.result=output.status===0?"PASS":output.status===1?"FAIL":"BLOCKED";
    if(id===checks[4] && output.status===0 && /^WARN /m.test(output.stdout)) result.result="FAIL";
    if(id==="QG-TEST-REPORT-STRUCTURE" && output.status===0)
      result.counts=reportCounts(output.stdout);
    result.log=output.error?"Verifier unavailable":(output.stdout+output.stderr).replaceAll(dir,"<input>").replace(/[^\x20-\x7e\n]/g,"").slice(0,1000);
    return result;
  }finally{rmSync(dir,{recursive:true,force:true})}
}
export function reportCounts(stdout:string){
  const rows=[...stdout.matchAll(/^PASSED: report structure only; total=(\d+) passed=(\d+) failed=(\d+) blocked=(\d+) not-executed=(\d+)$/gm)];
  if(rows.length!==1) return;
  const [total,passed,failed,blocked,unexecuted]=rows[0].slice(1).map(Number);
  return {total,passed,failed,blocked,unexecuted};
}
export function verdict(step:string,body:string,counts?:Evidence["counts"]){
  const lines=body.trimEnd().split(/\r?\n/);
  const review=step==="review";
  const tokens=review?/\b(?:APPROVE(?: WITH FINDINGS)?|REQUEST CHANGES)\b/gi:/\b(?:EXIT CRITERIA MET|NOT MET)\b/gi;
  if(body.match(tokens)?.length!==1) return;
  if(review) return /^(APPROVE|APPROVE WITH FINDINGS)$/.test(lines[0])?lines[0]:undefined;
  if(step==="qa" && lines.at(-2)==="## Exit criteria" && lines.at(-1)==="EXIT CRITERIA MET" &&
    lines.filter(x=>x==="## Exit criteria").length===1 && !lines.some(x=>/^\s*(\x60{3}|~~~)/.test(x)) &&
    counts && counts.total>0 && counts.total===counts.passed && !counts.failed && !counts.blocked && !counts.unexecuted)
    return "EXIT CRITERIA MET";
}
export function receive(p:Project,t:Task,b:Binding,version:number,body:string,runner?:{
  candidate:string;base:string;verify:()=>Evidence[]
},source=definitions){
  const step=t.steps[t.index];
  ensure(t.version===version && t.status==="RUNNING" && b.roleId===producer[step] &&
    t.bindings.some(x=>x.agentInstanceId===b.agentInstanceId && x.conversationId===b.conversationId &&
      x.teamId===b.teamId && x.sessionId===b.sessionId && x.revision===b.revision && x.roleId===b.roleId),"Stale response");
  checkContent(body);
  ensure(body.trim() && body.length<=200000,"Missing or oversized response");
  t.request=undefined;
  let message;
  try{message=JSON.parse(body)}catch{/* Ordinary Markdown. */}
  if(Array.isArray(message?.questions)){
    const group=message.questions;
    if(!group.length || group.length>8 || !group.every((x:Record<string,unknown>)=>
      typeof x?.question==="string" && x.question.trim() && typeof x.consequences==="string" && x.consequences.trim() &&
      Array.isArray(x.options) && x.options.length && x.options.length<=16 &&
      x.options.every((v:unknown)=>typeof v==="string" && v.trim() && v.length<=1000)))
      return rework(p,t,"Return one to eight complete questions with options and consequences.");
    for(const x of group){
      t.status="RUNNING";
      ask(p,t,b.conversationId,{text:x.question,options:x.options,consequences:x.consequences,
        recommendation:typeof x.recommendation==="string"?x.recommendation:undefined},x.personal!==undefined && x.personal!==false);
    }
    for(const q of t.questions.slice(-group.length)) q.revision=t.version;
    return;
  }
  if(typeof message?.question==="string" && Array.isArray(message.options) && typeof message.consequences==="string"){
    ask(p,t,b.conversationId,{text:message.question,options:message.options,consequences:message.consequences,
      recommendation:typeof message.recommendation==="string"?message.recommendation:undefined},message.personal!==undefined && message.personal!==false);
    return;
  }
  if(typeof message?.artifact==="string"){
    ensure(message.artifact.trim(),"Empty artifact");
    body=message.artifact;
  }
  t.feedback=undefined;t.reason=undefined;
  event(p,t,b.conversationId,"finish","VERIFYING");
  const artifact=(key:string)=>t.artifacts.findLast(a=>a.step===key)?.body;
  const inputs=[...step==="design" || step==="test-plan"?[artifact("requirements")!]:step==="qa"?[artifact("test-plan")!]:[],
    body,...step==="test-plan" && artifact("brief")?[artifact("brief")!]:[]];
  const gates=step==="implementation" && runner?runner.verify():gateIds(step).map(id=>runGate(id,inputs,{definitions:source}));
  const result={step,attempt:t.attempt,candidate:runner?.candidate,verdict:verdict(step,body,gates[0]?.counts),
    plan:t.artifacts.findLast(a=>a.step==="test-plan")?.digest,
    evidence:hash(JSON.stringify(t.artifacts.flatMap(a=>a.gates))),author:b,body,digest:hash(body),revision:t.version,inputs:t.artifacts.map(a=>a.digest),gates};
  t.artifacts.push(result);
  for(const g of gates) event(p,t,"worker","gate "+g.id+" "+g.result,"VERIFYING");
  if(step==="implementation"){
    if(!runner || !checks.every(id=>gates.some(g=>g.id===id && g.base===runner.base && g.candidate===runner.candidate &&
      (id===checks[4] || (g.result==="PASS" && g.code===0))))){
      const failed=gates.find(g=>g.mandatory && g.result==="FAIL");
      if(failed) return rework(p,t,failed.id+" "+failed.log);
      t.reason="Pinned implementation checks required";
      return event(p,t,"worker","checks","BLOCKED");
    }
    t.candidate=runner.candidate;
  }
  if(["qa","review"].includes(step) && (!runner || runner.candidate!==t.candidate))
    return rework(p,t,"Candidate changed",t.steps.indexOf("implementation"));
  const failure=gates.find(g=>g.mandatory && g.result!=="PASS");
  if(failure){
    if(failure.result==="FAIL") return rework(p,t,failure.id+" "+failure.log);
    t.reason=failure.log;
    return event(p,t,"worker","missing","BLOCKED");
  }
  if(/userDecisionRequired:\s*true/i.test(body)){
    t.reason="Personal review of unresolved findings required";
    return event(p,t,"worker","escalation","BLOCKED");
  }
  if(step==="review" && !result.verdict)
    return rework(p,t,"Review requires changes",t.steps.indexOf("implementation"));
  if(step==="qa" && !result.verdict)
    return rework(p,t,"QA exit missing",t.steps.indexOf("implementation"));
  if(t.index===t.steps.length-1 && ["documentation-only","market-research"].includes(t.flow)){
    t.reason=t.flow==="documentation-only"?"Human draft and independent read required":"Independent human challenge and sponsor evidence required";
    return event(p,t,"worker","handoff","BLOCKED");
  }
  if(t.index===t.steps.length-1 || ["brief","requirements","design","test-plan"].includes(step)){
    const q=ask(p,t,"gate",{text:"Approve "+step+" "+result.digest+"?",options:["Approve","Rework","Stop"],
      consequences:"Approval advances the current revision."},true);
    q.digest=result.digest;q.artifactRevision=result.revision;
  }else{t.index++;t.attempt=1;event(p,t,"worker","advance","QUEUED")}
}

// Rebuild the input identity from the journal, never from a model verdict.
export function approvable(t:Task,source=definitions){
  const q=t.questions.at(-1),a=t.artifacts.at(-1);
  if(!q || q.author!=="gate" || q.answer || q.obsolete || q.revision!==t.version ||
    !a || q.step!==t.steps[t.index] || a.step!==q.step || a.attempt!==t.attempt ||
    q.artifactRevision!==a.revision || a.digest!==q.digest || hash(a.body)!==a.digest) return false;
  const prior=t.artifacts.slice(0,-1);
  if(JSON.stringify(a.inputs)!==JSON.stringify(prior.map(x=>hash(x.body))) ||
    a.evidence!==hash(JSON.stringify(prior.flatMap(x=>x.gates)))) return false;
  const artifact=(key:string)=>prior.findLast(x=>x.step===key)?.body;
  const inputs=[...["design","test-plan"].includes(a.step)?[artifact("requirements")]:a.step==="qa"?[artifact("test-plan")]:[],
    a.body,...a.step==="test-plan" && artifact("brief")?[artifact("brief")]:[]];
  const ids=gateIds(a.step);
  return ids.length===a.gates.length && ids.every(id=>a.gates.some(g=>g.id===id && g.mandatory && g.result==="PASS" &&
    g.code===0 && source[id] && g.version===hash(source[id]) && g.input===hash(JSON.stringify([null,null,...inputs]))));
}
