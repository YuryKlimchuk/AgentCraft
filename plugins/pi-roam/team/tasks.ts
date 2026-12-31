import {completion} from "./batch.ts";
import {runner} from "./runner.ts";
import {repository,verifyCandidate} from "./repository.ts";
import {homedir} from "node:os";
import {ensure,type Definition,type Instance} from "./domain.ts";
import {control,decide,enqueue,event,journal,next,packet,producer,type Input,type Mode,type Flow,type Binding} from "./execution.ts";
import {gateIds,receive} from "./gates.ts";
import type {manager} from "./roam.ts";
import type {PiRoamPrincipal} from "@earendil-works/pi-roam/v1";

type Ops=Awaited<ReturnType<ReturnType<typeof manager>["access"]>>;
type Snapshot={problem?:string;teamId?:string;members:(Instance & {problem?:string;retryKey?:string;result?:string;run?:string})[]};
export type Command={action:"start"|"inspect"|"advance"|"pause"|"resume"|"cancel"|"answer";
  version:number;product?:boolean;checklist?:boolean;metrics?:boolean;delegation?:Input["delegation"];task?:string;goal?:string;criteria?:string;mode?:Mode;flow?:Flow;question?:string;answer?:string;grounds?:string};
export async function execute(ops:Ops,cmd:Command,person:PiRoamPrincipal,session:string,roles:Definition[]){
  ensure(person.kind==="person","Person required");
  const projectId=ops.project();
  // machine-paths: private server storage, never a path in the session's workspace.
  const store=journal(homedir()+"/.agentcraft-team",projectId);
  const p=cmd.action==="start"?store.claim(session,person.person):store.load();
  if(!p) return JSON.stringify({projectId});
  ensure(p.owner===person.person,"Execution owner required");
  if(p.session!==session) return JSON.stringify({projectId,openSession:p.session});
  const save=()=>{
    ensure(ops.project()===projectId,"Project changed");
    store.save(p);
  };
  const output=()=>JSON.stringify({...p,reports:p.tasks.map(t=>completion(p,t))});
  if(cmd.action==="inspect") return output();
  ensure(p.revision===cmd.version || (cmd.version===0 && p.revision===1 && !p.tasks.length),"Refresh execution");
  const status=async():Promise<Snapshot>=>{
    const snapshot=JSON.parse(await ops.status());
    ensure(!snapshot.problem,"Bindings unavailable");
    return snapshot;
  };
  if(cmd.action==="start"){
    const current=await status();
    const previous=p.tasks.at(-1);
    const members=current.members.filter(m=>m.phase!=="archived");
    if(members.length){
      ensure(previous && ["DONE","CANCELLED"].includes(previous.status) && current.teamId &&
        members.every(m=>previous.bindings.some(b=>b.agentInstanceId===m.agentInstanceId && b.teamId===m.teamId)),
        "Archive active team first. Manual teams are never adopted.");
      event(p,previous,p.owner,"retire",previous.status);save();
      await ops.control("archive",{scope:"team",teamId:current.teamId});
      ensure((await status()).members.every(m=>m.phase==="archived"),"Archive incomplete");
    }
    ensure(!p.tasks.some(t=>!["DONE","CANCELLED"].includes(t.status)),"Finish or cancel the current task");
    ensure(cmd.goal && cmd.criteria && cmd.flow,"Goal, criteria and workflow required");
    if(cmd.delegation) ensure(cmd.mode==="AUTONOMOUS" && cmd.delegation.options.length>=2 &&
      cmd.delegation.options.every(o=>!["Stop","Rework","Approve"].includes(o)),"Invalid delegation");
    p.policy.metrics=cmd.metrics===true;
    enqueue(p,[{product:cmd.product,checklist:cmd.checklist,delegation:cmd.delegation,goal:cmd.goal,source:"chat/"+crypto.randomUUID(),criteria:cmd.criteria,flow:cmd.flow,
      constraints:"No publication. No credentials.",dependencies:[]}],cmd.mode??"SUPERVISED");
    save();
  }
  const task=cmd.action==="start"?next(p):p.tasks.find(t=>t.id===cmd.task);
  ensure(task,"Missing task");
  if(cmd.action==="pause" || cmd.action==="resume" || cmd.action==="cancel"){
    control(p,task,cmd.action,task.version);save();
    if(cmd.action!=="resume" && task.bindings.length)
      await ops.control("stop",{scope:"team",teamId:task.bindings[0].teamId});
    return output();
  }
  if(cmd.action==="answer"){
    if(task.candidate && runner && cmd.answer==="Approve") repository(runner.repo).verify(task.candidate);
    decide(p,task,cmd.question??"",task.version,{kind:"person",id:person.person},cmd.answer??"",cmd.grounds??"");
    save();
    if(task.questions.at(-1)?.author==="gate") return output();
  }
  async function consult(){
    const q=task!.questions.at(-1),grant=task!.delegation;
    if(task!.mode!=="AUTONOMOUS" || !grant || task!.status!=="WAITING_FOR_HUMAN" || !q || q.answer) return false;
    // Only the owner's exact question and choices go to the main conversation.
    const raw=await ops.consult(q.id,JSON.stringify({instruction:"Choose one option. Reply only with JSON {value,grounds}. Do not use tools.",
      ...grant}),person);
    try{
      const answer=JSON.parse(raw);
      ensure(typeof answer.value==="string" && typeof answer.grounds==="string","Invalid main answer");
      decide(p!,task!,q.id,q.revision,{kind:"main",id:session},answer.value,answer.grounds+" · "+grant.grounds);
    }catch{
      task!.reason="Main response outside delegated options";
      event(p!,task!,"worker","denied","BLOCKED");q.revision=task!.version;
    }
    save();
    return true;
  }
  if(cmd.action==="advance") await consult();
  if(next(p)!==task) return output();
  const step=task.steps[task.index],roleId=producer[step];
  if(step==="implementation" && !runner){
    task.reason="No trusted repository runner. Implementation and publication disabled.";
    event(p,task,"worker","runner","BLOCKED");save();return output();
  }
  const role=roles.find(r=>r.id===roleId);
  ensure(role,"Missing role");
  let snapshot=await status();
  if(!task.bindings.some(b=>b.roleId===roleId)){
    ensure(task.status!=="PREPARING","Interrupted registration. Inspect and retire the reservation before restarting.");
    ensure(snapshot.members.every(m=>m.phase==="archived" || task.bindings.some(b=>b.agentInstanceId===m.agentInstanceId)),
      "Unmanaged member in session");
    await ops.preflight([{roleId}],snapshot.teamId??"");
    event(p,task,"worker","reserve","PREPARING");save();
    snapshot=JSON.parse(await ops.create([{roleId}],snapshot.teamId??""));
    const m=snapshot.members.find(x=>x.roleId===roleId && x.phase==="ready");
    ensure(m && !m.problem && snapshot.teamId && !m.submission,"Fresh registration failed");
    const {agentInstanceId,conversationId,revision,teamId,sessionId}=m;
    task.bindings.push({roleId,agentInstanceId,conversationId,revision,teamId,sessionId});
    event(p,task,"worker","registered","QUEUED");save();
  }
  const b:Binding=task.bindings.find(b=>b.roleId===roleId)!;
  const m=snapshot.members.find(x=>x.agentInstanceId===b.agentInstanceId);
  ensure(m && m.phase==="ready" && m.revision===b.revision && m.conversationId===b.conversationId &&
    m.teamId===b.teamId && m.sessionId===session && m.roleId===roleId && (!m.problem || (m.retryKey && m.retryKey===task.request?.key)),"Lost binding or uncertain delivery");
  if(task.request?.submission){
    ensure(m.submission===task.request.submission,"Submission changed outside execution");
    if(m.run==="done" && m.result){
      let verification;
      if(runner && ["implementation","review","qa"].includes(step) && !m.result.trimStart().startsWith("{")){
        const {repo,verifier}=runner;
        ensure(repo.folder===task.folder,"Runner folder mismatch");
        const local=repository(repo);
        let candidate=task.candidate;
        if(step==="implementation"){
          event(p,task,"worker","commit-intent","VERIFYING");save();
          const prior=task.superseded?.findLast(a=>a.step==="implementation")?.gates[0]?.candidate;
          candidate=local.commit(prior);
          task.candidate=candidate;
          event(p,task,"worker","committed "+candidate,"RUNNING");save();
        }
        ensure(candidate,"No candidate");
        local.verify(candidate);
        verification={candidate,base:repo.base,verify:()=>verifyCandidate(repo,candidate,verifier)};
      }
      receive(p,task,b,task.version,m.result,verification);
      save();
      if(await consult() && next(p)===task)
        return execute(ops,{action:"advance",task:task.id,version:p.revision},person,session,roles);
    }else if(m.run==="unanswered" || m.run==="missing"){
      task.reason="Submission "+m.run;
      event(p,task,"worker","interrupted","BLOCKED");save();
    }
    return output();
  }
  if(!task.request){
    task.folder=await ops.folder();
    task.started=Date.now();
    task.request={key:crypto.randomUUID(),text:packet(task,b,m.config.tools,
      role.catalog.filter(s=>m.config.skills.includes(s.id)).map(s=>s.id+" "+s.description),gateIds(step),
      runner && step==="review" && task.candidate?repository(runner.repo).diff(task.candidate):undefined)};
    event(p,task,"worker","start","RUNNING");save();
  }
  const {key,text}=task.request;
  const sent:Snapshot=JSON.parse(await ops.send(m.agentInstanceId,text,key,person));
  const delivered=sent.members.find(x=>x.agentInstanceId===m.agentInstanceId);
  ensure(delivered?.submission && delivered.request===key,"Delivery unconfirmed");
  task.request.submission=delivered.submission;
  event(p,task,"worker","delivered","RUNNING");save();
  return output();
}
