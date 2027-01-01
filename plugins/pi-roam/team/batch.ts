import {ensure} from "./domain.ts";
import {hash,enqueue,event,next,type Project,type Task,type Flow,type Mode,type BlockerPolicy} from "./execution.ts";
import {repository,type Repo} from "./repository.ts";
import {github,type Grant,type Ledger,type Request} from "./github.ts";

type Policy={github:Grant;root:string;remote:string;baseBranch:string;base:string;worktrees:string;
  push:boolean;paths:string[];criteria:string;constraints:string};
type Publication={repo:Repo;phase:"preparing"|"prepared"|"pushing"|"pushed"|"published";url?:string};
export type BatchProject=Project & {publications?:Record<string,Publication>;receipts?:Ledger};

// The caller supplies the trusted policy, transport and atomic project checkpoint.
// Only the issue number is used to construct the worktree and branch.
export function batch(p:BatchProject,policy:Policy,request:Request,checkpoint:()=>void){
  const api=github(policy.github,request,p.receipts??={},checkpoint);
  const publications=p.publications??={};
  const repo=policy.github.repository;
  async function select(plans:{number:number;flow:Flow;criteria:string;dependencies:number[];publish:boolean;mode?:Mode}[],mode:Mode,blockers:BlockerPolicy="continue-independent"){
    ensure(plans.every(x=>x.mode===undefined || x.mode===mode),"Conflicting batch mode");
    const numbers=plans.map(x=>x.number);
    ensure(numbers.length<=p.policy.maxTasks && numbers.every(n=>Number.isSafeInteger(n) && n>0),"Invalid batch");
    const inputs=[];
    for(const {number:n,flow,criteria,dependencies,publish} of plans){
      ensure(typeof publish==="boolean" && (!publish || (["feature","bug-fix"].includes(flow) && mode==="AUTONOMOUS" &&
        policy.push && policy.github.actions.includes("pull"))),"Incompatible publication");
      const issue=await api("read","",{number:n}) as {number:number;title:string;body?:string;pull_request?:unknown};
      ensure(issue.number===n && !issue.pull_request && issue.title,"Missing issue");
      inputs.push({source:repo+"#"+n,goal:issue.title+"\n"+(issue.body??""),flow,publicationRequired:publish,
        criteria,constraints:policy.constraints,dependencies:dependencies.map(d=>repo+"#"+d)});
    }
    const tasks=enqueue(p,inputs,mode,blockers);
    checkpoint();
    return tasks;
  }
  function prepare(){
    const t=next(p);
    if(!t) return;
    const n=t.source.slice(repo.length+1);
    ensure(t.source===repo+"#"+n && /^[1-9][0-9]*$/.test(n),"Repository mismatch");
    const existing=publications[t.id];
    if(existing){
      ensure(existing.phase==="prepared" && existing.repo.folder===t.folder,"Reconcile worktree before retry");
      return t;
    }
    const config={root:policy.root,remote:policy.remote,baseBranch:policy.baseBranch,base:policy.base,
      folder:policy.worktrees+"/"+n,branch:"agentcraft/"+n,paths:policy.paths};
    const item:Publication={repo:config,phase:"preparing"};
    publications[t.id]=item;
    event(p,t,"worker","worktree","PREPARING");checkpoint();
    try{repository(config).prepare()}
    catch{
      t.reason="Repository check or worktree creation failed. Reconcile before retry.";
      event(p,t,"worker","conflict","BLOCKED");checkpoint();return;
    }
    t.folder=config.folder;
    item.phase="prepared";
    event(p,t,"worker","prepared","QUEUED");checkpoint();
    return t;
  }
  async function publish(id:string){
    const t=p.tasks.find(t=>t.id===id);
    const item=publications[id];
    ensure(t && item && t.publicationRequired && t.mode==="AUTONOMOUS" && t.status==="DONE" && t.candidate &&
      ["review","qa"].every(step=>t.artifacts.some(a=>a.step===step && a.verdict && a.candidate===t.candidate &&
        a.evidence===hash(JSON.stringify(t.artifacts.slice(0,t.artifacts.indexOf(a)).flatMap(x=>x.gates))) &&
        a.plan && a.plan===t.artifacts.findLast(x=>x.step==="test-plan")?.digest)),"Missing approved candidate");
    ensure(policy.push && policy.github.actions.includes("pull") && item.repo.remote===policy.remote &&
      item.repo.base===policy.base && item.repo.root===policy.root && t.source.startsWith(repo+"#"),"Publication not authorized");
    if(item.phase==="published") return item.url;
    const local=repository(item.repo);
    if(item.phase!=="pushed"){
      item.phase="pushing";checkpoint();
      local.push(t.candidate,t.artifacts.flatMap(a=>a.gates));
      item.phase="pushed";checkpoint();
    }
    local.verify(t.candidate);
    const receipt=await api("pull","pull/"+id,{title:"Implement "+t.source,text:"Task "+id,
      head:item.repo.branch,base:item.repo.baseBranch,sha:t.candidate}) as {url?:string};
    ensure(receipt.url,"Unconfirmed pull request");
    item.url=receipt.url;
    item.phase="published";checkpoint();
    return item.url;
  }
  return {select,prepare,publish};
}

export function completion(p:BatchProject,t:Task){
  const history=p.audit.filter(a=>a.task===t.id);
  const ownerAnswers=t.questions.filter(q=>q.answer?.author.startsWith("person/")).sort((a,b)=>a.created-b.created);
  let ownerWaitMs=0,last=0;
  for(const q of ownerAnswers){
    ownerWaitMs+=Math.max(0,q.answer!.at-Math.max(q.created,last));
    last=Math.max(last,q.answer!.at);
  }
  const published=p.publications?.[t.id]?.phase==="published" && !!p.publications[t.id].url;
  return {ownerWaitMs,ownerDecisions:ownerAnswers.length,localReady:!!t.candidate,accepted:t.status==="DONE",publicationRequired:!!t.publicationRequired,scenario:t.flow,source:t.source,criteria:t.criteria,state:t.status==="DONE"?t.publicationRequired && !published?"PUBLICATION_PENDING":"COMPLETED":"STOPPED",
    reason:t.reason??(t.status==="DONE"?undefined:t.status),start:history[0]?.at,end:history.at(-1)?.at,
    candidate:t.candidate,publication:p.publications?.[t.id]?.url,
    artifacts:t.artifacts.map(a=>({reference:t.runId+"/"+a.step+"/"+a.revision,digest:a.digest,inputs:a.inputs,
      author:a.author.roleId,gates:a.gates})),
    review:t.artifacts.find(a=>a.step==="review")?.body,qa:t.artifacts.find(a=>a.step==="qa")?.body,
    decisions:t.questions,returns:history.filter(a=>a.event.startsWith("return ")),
    attempts:history.filter(a=>a.event==="start").map(a=>({attemptId:a.attemptId,step:a.step,start:a.at,
      end:history.find(e=>a.attemptId && e.attemptId===a.attemptId && e.version>a.version && e.step===a.step && e.event==="finish")?.at,
      tokens:null,cost:null,turns:null,tools:null,
      ...a.attemptId && p.metrics.find(row=>row.attemptId===a.attemptId && row.event==="start")?.usage})),
    risks:["Shared files and native communication","No live CI confirmation"],
    next:t.status==="DONE"?"Inspect evidence and publication separately":t.reason??t.status};
}
