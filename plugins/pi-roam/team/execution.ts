import {createHash,randomUUID} from "node:crypto";
import {existsSync,linkSync,lstatSync,mkdirSync,readFileSync,renameSync,unlinkSync,writeFileSync} from "node:fs";
import {ensure} from "./domain.ts";

// Fail closed for common credential formats. Never put credentials into task text.
export function checkContent(text:string){
  ensure(!/(?:-----BEGIN [^\n]*PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|sk-)[A-Za-z0-9_-]{16,}|\bBearer\s+\S+|https?:\/\/[^\s/]+:[^\s/]+@|(?:api[_-]?key|password|access[_-]?token)\s*[:=]\s*\S+)/i.test(text),
    "Potential credentials in input. Remove them before continuing.");
}
export const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
export type Flow="feature"|"bug-fix"|"market-research"|"documentation-only";
export type Mode="SUPERVISED"|"AUTONOMOUS";
export type Input={source:string;goal:string;criteria:string;constraints:string;dependencies:string[];flow:Flow;
  product?:boolean;checklist?:boolean;delegation?:{question:string;options:string[];grounds:string}};
export function route(input:Pick<Input,"flow"|"product"|"checklist">){
  if(input.flow==="market-research") return input.product?["research","brief"]:["research"];
  if(input.flow==="documentation-only") return ["discovery"];
  ensure(input.flow==="feature" || input.flow==="bug-fix","Unknown workflow");
  const product=input.flow==="feature" && input.product;
  return [...product?["brief"]:[],"requirements","design","test-plan",...input.checklist?["checklist"]:[],
    "implementation","review","qa",...product?["evaluation"]:[]];
}
export const producer:Record<string,string>={research:"product-owner",brief:"product-owner",evaluation:"product-owner",
  discovery:"analyst",requirements:"analyst",design:"architect",checklist:"architect","test-plan":"qa-planner",
  implementation:"developer",review:"code-reviewer",qa:"qa-tester"};
export type Binding={teamId:string;roleId:string;conversationId:string;sessionId:string;revision:string;agentInstanceId:string};
type Question={id:string;step:string;revision:number;author:string;text:string;options:string[];recommendation?:string;
  consequences:string;personal:boolean;created:number;answer?:{author:string;value:string;grounds:string;at:number}};
export type Evidence={id:string;version:string;input:string;code:number|null;result:"PASS"|"FAIL"|"BLOCKED"|"NOT RUN";
  mandatory:boolean;log:string;base?:string;candidate?:string};
type Artifact={step:string;author:Binding;body:string;digest:string;inputs:string[];revision:number;gates:Evidence[]};
type Status="QUEUED"|"PREPARING"|"RUNNING"|"WAITING_FOR_HUMAN"|"VERIFYING"|"REWORK"|"BLOCKED"|"DONE"|"CANCELLED"|"PAUSED";
export type Task=Input & {id:string;runId:string;mode:Mode;steps:string[];index:number;attempt:number;version:number;
  status:Status;previous?:Status;questions:Question[];artifacts:Artifact[];superseded?:Artifact[];bindings:Binding[];folder?:string;
  attempts?:Record<string,number>;reason?:string;request?:{key:string;text:string;submission?:number};candidate?:string;started?:number};
export type Project={schema:1;projectId:string;session:string;owner:string;revision:number;tasks:Task[];
  policy:{maxTasks:number;maxReturns:number;delegated:string[];metrics:boolean};
  audit:{task:string;step:string;version:number;at:number;actor:string;event:string}[];
  metrics:{flow:Flow;role:string;profile?:string;event:string;duration:number|null}[]};

// Server-local private storage only. Publish immutable generations with a no-replace link.
// A stale worker loses the race before it can act on its proposed intent.
export function journal(root:string,projectId:string){
  ensure(projectId,"Missing project identity");
  if(!existsSync(root)) mkdirSync(root,{mode:0o700,recursive:true});
  const stat=lstatSync(root);
  ensure(stat.isDirectory() && !(stat.mode&0o077) && stat.uid===process.getuid?.(),"Unsafe execution directory");
  const prefix=root+"/"+hash(projectId)+"-";
  function load(){
    let n=1;
    while(existsSync(prefix+n)) n*=2;
    let low=n/2|0;
    while(low+1<n){
      const mid=Math.floor((low+n)/2);
      if(existsSync(prefix+mid)) low=mid; else n=mid;
    }
    if(!low) return;
    const project:Project=JSON.parse(readFileSync(prefix+low,"utf8"));
    ensure(project.schema===1 && project.projectId===projectId && project.revision===low,"Invalid project journal");
    return project;
  }
  function save(p:Project){
    ensure(p.projectId===projectId,"Wrong project");
    const tmp=prefix+randomUUID();
    writeFileSync(tmp,JSON.stringify({...p,revision:p.revision+1}),{flag:"wx",mode:0o600,flush:true});
    try{linkSync(tmp,prefix+(p.revision+1));p.revision++}
    finally{unlinkSync(tmp)}
    // Keep the two newest snapshots. An empty marker still fences old writers.
    if(p.revision>2){
      const marker=prefix+randomUUID();
      writeFileSync(marker,"",{flag:"wx",mode:0o600});
      renameSync(marker,prefix+(p.revision-2));
    }
  }
  function claim(session:string,owner:string){
    const p:Project={schema:1,projectId,session,owner,revision:0,tasks:[],audit:[],metrics:[],
      policy:{maxTasks:10,maxReturns:3,delegated:[],metrics:false}};
    try{save(p)}catch(e){if((e as NodeJS.ErrnoException).code!=="EEXIST") throw e}
    return load()!;
  }
  return {load,save,claim};
}
export function event(p:Project,t:Task,actor:string,name:string,status:Status){
  const step=t.steps[t.index],at=Date.now();
  t.status=status;
  p.audit.push({task:t.id,step,at,actor,event:name,version:++t.version});
  if(p.policy.metrics) p.metrics.push({flow:t.flow,role:producer[step],profile:t.bindings.find(b=>b.roleId===producer[step])?.revision,
    event:name.split(" ")[0],duration:t.started===undefined?null:at-t.started});
}
export function enqueue(p:Project,inputs:Input[],mode:Mode){
  ensure(mode==="SUPERVISED" || mode==="AUTONOMOUS","Invalid mode");
  ensure(inputs.length && inputs.length<=p.policy.maxTasks,"Batch limit");
  const seen=new Set(p.tasks.map(t=>t.source));
  const tasks=inputs.map(input=>{
    checkContent(JSON.stringify(input));
    ensure(input.goal.trim() && input.criteria.trim() && input.source.trim() && !seen.has(input.source),"Duplicate or incomplete task");
    ensure(input.dependencies.every(d=>seen.has(d)),"Unknown or forward dependency");
    seen.add(input.source);
    const task:Task={...structuredClone(input),mode,id:randomUUID(),runId:randomUUID(),steps:route(input),index:0,version:0,
      attempt:1,status:"QUEUED",questions:[],artifacts:[],bindings:[]};
    return task;
  });
  for(const t of tasks){p.tasks.push(t);event(p,t,p.owner,"enqueue","QUEUED")}
  return tasks;
}
export function next(p:Project){
  return p.tasks.find(t=>["PREPARING","RUNNING","VERIFYING"].includes(t.status))??
    p.tasks.find(t=>["QUEUED","REWORK"].includes(t.status) &&
      t.dependencies.every(d=>p.tasks.some(x=>x.source===d && x.status==="DONE")));
}
export function packet(t:Task,b:Binding,tools:string[],skills:string[],gates:string[]=[],diff?:string){
  const step=t.steps[t.index];
  ensure(t.folder && producer[step]===b.roleId && t.bindings.some(x=>x.agentInstanceId===b.agentInstanceId &&
    x.sessionId===b.sessionId && x.conversationId===b.conversationId && x.revision===b.revision && x.teamId===b.teamId),"Unbound step");
  const required:Record<string,string[]>={design:["requirements","brief"],"test-plan":["requirements","brief","design"],
    checklist:["design","test-plan"],implementation:["requirements","design","test-plan","checklist"],
    review:["implementation","design","requirements","test-plan"],qa:["implementation","review","test-plan","requirements"],
    evaluation:["brief","qa"],requirements:["brief"],brief:["research"]};
  const inputs=t.artifacts.filter(a=>required[step]?.includes(a.step));
  const content=JSON.stringify({task:t.id,run:t.runId,step,attempt:t.attempt,role:b.roleId,goal:t.goal,criteria:t.criteria,candidate:t.candidate,
    constraints:t.constraints,gates,diff,tools,skills,folder:t.folder,inputs:inputs.map(({step,digest,body})=>({step,digest,body})),
    decisions:t.questions.filter(q=>q.answer).map(q=>[q.text,q.answer!.value]),feedback:t.reason,
    response:"Return the complete artifact as text. For clarification return JSON {question, options, consequences, recommendation}."});
  checkContent(content);
  return content;
}
type Ask=Pick<Question,"options"|"text"|"consequences"|"recommendation">;
export function ask(p:Project,t:Task,author:string,details:Ask,personal=false){
  ensure(["RUNNING","VERIFYING"].includes(t.status) && details.text.trim() && details.options.length &&
    details.options.every(x=>typeof x==="string") && details.consequences,"Invalid question");
  const step=t.steps[t.index];
  const q:Question={...details,author,step,id:randomUUID(),revision:t.version+1,personal,created:Date.now()};
  t.questions.push(q);
  const blocked=t.mode==="AUTONOMOUS" && (personal || !delegated(p,t,q));
  if(blocked) t.reason="Personal decision or delegation required";
  event(p,t,author,"question",blocked?"BLOCKED":"WAITING_FOR_HUMAN");
  return q;
}
export function delegated(p:Project,t:Task,q:Question){
  const grant=t.delegation;
  return grant?!t.questions.some(previous=>previous!==q && previous.answer?.author.startsWith("main/")) && q.step==="requirements" && grant.question===q.text &&
    JSON.stringify(grant.options)===JSON.stringify(q.options):p.policy.delegated.includes(q.step);
}
export function decide(p:Project,t:Task,id:string,revision:number,actor:{kind:"person"|"main";id:string},value:string,grounds:string){
  checkContent(JSON.stringify([value,grounds]));
  const q=t.questions.at(-1);
  ensure(q && q.id===id && !q.answer && q.revision===revision && t.version===revision &&
    ["WAITING_FOR_HUMAN","BLOCKED"].includes(t.status) && grounds.trim() && value.trim(),"Stale or incomplete decision");
  if(actor.kind==="person") ensure(actor.id===p.owner,"Owner required");
  else ensure(actor.kind==="main" && actor.id===p.session && t.mode==="AUTONOMOUS" && !q.personal &&
    delegated(p,t,q) && q.options.includes(value),"Outside delegation");
  if(q.author==="gate") ensure(["Approve","Rework","Stop"].includes(value),"Invalid gate decision");
  q.answer={author:actor.kind+"/"+actor.id,value,grounds,at:Date.now()};
  t.reason=undefined;
  t.request=undefined;
  if(value==="Stop") return event(p,t,q.answer.author,"stop","CANCELLED");
  if(value==="Rework") return rework(p,t,grounds,t.index,q.answer.author);
  if(q.author==="gate"){
    event(p,t,q.answer.author,"approve","VERIFYING");
    ensure(value==="Approve","Explicit approval required");
    if(t.index===t.steps.length-1) return event(p,t,q.answer.author,"accept","DONE");
    t.index++;t.attempt=1;
  }
  event(p,t,q.answer.author,"answer","QUEUED");
}
export function rework(p:Project,t:Task,reason:string,index=t.index,actor="worker"){
  ensure(index>=0 && index<=t.index && reason.trim(),"Invalid return");
  t.reason=reason;t.request=undefined;t.index=index;
  (t.superseded??=[]).push(...t.artifacts.filter(a=>t.steps.indexOf(a.step)>=index));
  t.artifacts=t.artifacts.filter(a=>t.steps.indexOf(a.step)<index);
  if(index<=t.steps.indexOf("implementation")) t.candidate=undefined;
  const attempts=t.attempts??={};
  const step=t.steps[index];
  t.attempt=attempts[step]=(attempts[step]??1)+1;
  event(p,t,actor,"return "+reason,t.attempt>p.policy.maxReturns+1?"BLOCKED":"REWORK");
}
export function control(p:Project,t:Task,action:"pause"|"resume"|"cancel",version:number){
  ensure(t.version===version && !["DONE","CANCELLED"].includes(t.status),"Stale control");
  if(action==="cancel") return event(p,t,p.owner,action,"CANCELLED");
  if(action==="pause"){
    ensure(t.status!=="PAUSED","Already paused");
    t.previous=t.status;
    return event(p,t,p.owner,action,"PAUSED");
  }
  ensure(t.status==="PAUSED" && t.previous,"Not paused");
  event(p,t,p.owner,action,t.previous);
  const q=t.questions.at(-1);
  if(q && !q.answer) q.revision=t.version;
}
