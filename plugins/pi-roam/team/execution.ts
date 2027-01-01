import {createHash,randomUUID} from "node:crypto";
import {existsSync,linkSync,lstatSync,mkdirSync,readFileSync,readdirSync,unlinkSync,writeFileSync} from "node:fs";
import {gzipSync,gunzipSync} from "node:zlib";
import {ensure} from "./domain.ts";

// Fail closed for common credential formats. Never put credentials into task text.
export function checkContent(text:string){
  ensure(!/(?:-----BEGIN [^\n]*PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|sk-)[A-Za-z0-9_-]{16,}|\bBearer\s+\S+|https?:\/\/[^\s/]+:[^\s/]+@|(?:api[_-]?key|password|access[_-]?token)\s*[:=]\s*\S+)/i.test(text),
    "Potential credentials in input. Remove them before continuing.");
}
export const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
import {route,producer,type Flow} from "./routes.ts";
export {route,producer,type Flow};
export type BlockerPolicy="continue-independent"|"pause-batch";
export type Mode="SUPERVISED"|"AUTONOMOUS";
export type Input={source:string;goal:string;criteria:string;constraints:string;dependencies:string[];flow:Flow;
  product?:boolean;guide?:boolean;openSpec?:boolean;checklist?:boolean;delegation?:{excluded?:string[];steps:string[];limit:number;grounds:string}};
export type Binding={teamId:string;roleId:string;conversationId:string;sessionId:string;revision:string;agentInstanceId:string};
export type GateAction="Approve"|"Rework"|"Stop";
export type Question={reviewRecord?:string;digest?:string;artifactRevision?:number;advising?:boolean;advice?:string;obsolete?:boolean;id:string;step:string;revision:number;author:string;text:string;options:string[];recommendation?:string;
  consequences:string;personal:boolean;consulting?:boolean;created:number;answer?:{action?:GateAction;author:string;value:string;grounds:string;at:number}};
export type Measurement={tokens:number|null;cost:number|null;turns:number;tools:number};
export type Evidence={revision?:number;digest?:string;id:string;version:string;input:string;code:number|null;result:"PASS"|"FAIL"|"BLOCKED"|"NOT RUN";
  counts?:{total:number;passed:number;failed:number;blocked:number;unexecuted:number};mandatory:boolean;log:string;base?:string;candidate?:string};
export type Artifact={attempt:number;returnReason?:string;verdict?:string;candidate?:string;plan?:string;evidence?:string;step:string;author:Binding;body:string;digest:string;inputs:string[];revision:number;gates:Evidence[]};
type Status="QUEUED"|"PREPARING"|"RUNNING"|"WAITING_FOR_HUMAN"|"VERIFYING"|"REWORK"|"BLOCKED"|"DONE"|"CANCELLED"|"PAUSED";
export type ProjectDecision={task:string;question:string;step:string;text:string;value:string};
export type Task=Input & {knowledge?:ProjectDecision[];managedQueue?:boolean;workspaceBlocked?:boolean;issueRules?:import("./actions.ts").Milestone[];sourceVersion?:string;batch?:{id:string;policy:BlockerPolicy};id:string;runId:string;mode:Mode;steps:string[];index:number;attempt:number;version:number;
  status:Status;previous?:Status;questions:Question[];artifacts:Artifact[];superseded?:Artifact[];bindings:Binding[];folder?:string;
  feedback?:string;draftId?:string;
  retry?:{submission:number;kind:"unanswered"|"invalid-clarification"};
  retiring?:string;commitIntent?:import("./repository.ts").Intent;runnerDigest?:string;runnerPreview?:string;runnerBlocked?:boolean;
  publicationRequired?:boolean;attemptId?:string;
  automaticReturns?:Record<string,number>;
  attempts?:Record<string,number>;reason?:string;request?:{key:string;text:string;submission?:number};candidate?:string;started?:number};
export type Project={schema:1;projectId:string;session:string;owner:string;revision:number;tasks:Task[];
  policy:{maxTasks:number;maxReturns:number;metrics:boolean};
  audit:{attemptId?:string;profileRevision?:number;task:string;step:string;version:number;at:number;actor:string;event:string}[];
  metrics:{usage?:Measurement;attemptId?:string;flow:Flow;role:string;profile?:string;event:string;duration:number|null}[]};

// Server-local private storage only. Publish immutable generations with a no-replace link.
// A stale worker loses the race before it can act on its proposed intent.
export function journal(root:string,projectId:string){
  ensure(projectId,"Missing project identity");
  if(!existsSync(root)) mkdirSync(root,{mode:0o700,recursive:true});
  const stat=lstatSync(root);
  ensure(stat.isDirectory() && !(stat.mode&0o077) && stat.uid===process.getuid?.(),"Unsafe execution directory");
  const prefix=root+"/"+hash(projectId)+"-";
  const stem=hash(projectId)+"-";
  const generations=()=>readdirSync(root).flatMap(name=>name.startsWith(stem) && /^[1-9][0-9]*$/.test(name.slice(stem.length))
    ?[Number(name.slice(stem.length))]:[]).sort((a,b)=>b-a);
  function load():Project|undefined{
    const [latest]=generations();
    if(!latest) return;
    const bytes=readFileSync(prefix+latest);
    const project:Project=JSON.parse((bytes[0]===31?gunzipSync(bytes):bytes).toString("utf8"));
    ensure(project.schema===1 && project.projectId===projectId && project.revision===latest,"Invalid project journal");
    const refs=(project as Project & {auditRefs?:string[]}).auditRefs;
    if(refs){
      const older=refs.flatMap(digest=>{
        ensure(/^[a-f0-9]{64}$/.test(digest),"Invalid audit reference");
        const json=gunzipSync(readFileSync(prefix+"audit-"+digest)).toString();
        ensure(hash(json)===digest,"Corrupt audit history");
        return JSON.parse(json) as Project["audit"];
      });
      project.audit=older.concat(project.audit);
      Reflect.deleteProperty(project,"auditRefs");
    }
    return project;
  }
  function save(p:Project){
    ensure(p.projectId===projectId,"Wrong project");
    const revision=p.revision+1;
    const tmp=prefix+randomUUID();
    const auditRefs:string[]=[];
    for(let i=0;i+512<=p.audit.length;i+=512){
      const json=JSON.stringify(p.audit.slice(i,i+512));
      const digest=hash(json);
      const target=prefix+"audit-"+digest;
      if(!existsSync(target)){
        writeFileSync(tmp,gzipSync(json),{flag:"wx",mode:0o600,flush:true});
        try{linkSync(tmp,target)}
        catch(e){if((e as NodeJS.ErrnoException).code!=="EEXIST") throw e}
        finally{unlinkSync(tmp)}
      }
      auditRefs.push(digest);
    }
    const compact={...p,revision,auditRefs,audit:p.audit.slice(auditRefs.length*512)};
    writeFileSync(tmp,gzipSync(JSON.stringify(compact),{level:1}),{flag:"wx",mode:0o600,flush:true});
    try{
      // Check both sides of the no-replace link. Even a delayed writer that
      // fills a compacted hole cannot become the highest revision or act.
      if((generations()[0]??0)!==p.revision) throw Object.assign(Error("EEXIST: stale journal"),{code:"EEXIST"});
      linkSync(tmp,prefix+revision);
      const current=generations();
      if(current[0]!==revision) throw Object.assign(Error("EEXIST: superseded journal"),{code:"EEXIST"});
      p.revision=revision;
      for(const old of current.slice(2)){
        try{unlinkSync(prefix+old)}
        catch(e){if((e as NodeJS.ErrnoException).code!=="ENOENT") throw e}
      }
    }finally{unlinkSync(tmp)}
  }
  function draft(session:string,owner:string):Project{
    return {schema:1,projectId,session,owner,revision:0,tasks:[],audit:[],metrics:[],
      policy:{maxTasks:10,maxReturns:3,metrics:false}};
  }
  function claim(session:string,owner:string){
    const p=draft(session,owner);
    try{save(p)}catch(e){if((e as NodeJS.ErrnoException).code!=="EEXIST") throw e}
    return load()!;
  }
  return {load,save,claim,draft};
}
export function event(p:Project,t:Task,actor:string,name:string,status:Status,profileRevision?:number){
  const step=t.steps[t.index],at=Date.now();
  if(name==="start") t.started=at;
  t.status=status;
  if(name==="start") t.attemptId=randomUUID();
  p.audit.push({...profileRevision!==undefined && {profileRevision},...t.attemptId && {attemptId:t.attemptId},task:t.id,step,at,actor,event:name,version:++t.version});
  if(p.policy.metrics) p.metrics.push({...t.attemptId && {attemptId:t.attemptId},flow:t.flow,role:producer[step],profile:t.bindings.find(b=>b.roleId===producer[step])?.revision,
    event:name.split(" ")[0],duration:t.started===undefined?null:at-t.started});
}
export function enqueue(p:Project,inputs:Input[],mode:Mode,policy:BlockerPolicy="continue-independent"){
  ensure(policy==="continue-independent" || policy==="pause-batch","Invalid blocker policy");
  const batch=inputs.length>1?{id:randomUUID(),policy}:undefined;
  ensure(mode==="SUPERVISED" || mode==="AUTONOMOUS","Invalid mode");
  ensure(inputs.length && inputs.length<=p.policy.maxTasks,"Batch limit");
  const seen=new Set(p.tasks.map(t=>t.source));
  const tasks=inputs.map(input=>{
    ensure(!("batch" in input),"Batch identity is assigned by Team");
    ensure(!("mode" in input) || input.mode===mode,"Conflicting batch mode");
    checkContent(JSON.stringify(input));
    const grant=input.delegation;
    if(grant) ensure(mode==="AUTONOMOUS" && grant.grounds.trim() && grant.steps.length &&
      (!grant.excluded || grant.excluded.length<=50 && grant.excluded.every(value=>typeof value==="string" && value.trim() && value.length<=1000)) &&
      grant.steps.every(step=>route(input).includes(step)) && Number.isSafeInteger(grant.limit) &&
      grant.limit>0 && grant.limit<=50,"Invalid delegation");
    ensure(input.goal.trim() && input.criteria.trim() && input.source.trim() && !seen.has(input.source),"Duplicate or incomplete task");
    ensure(input.dependencies.every(d=>seen.has(d)),"Unknown or forward dependency");
    seen.add(input.source);
    const task:Task={...structuredClone(input),...batch && {batch:{...batch}},mode,id:randomUUID(),runId:randomUUID(),steps:route(input),index:0,version:0,
      attempt:1,status:"QUEUED",questions:[],artifacts:[],bindings:[]};
    return task;
  });
  for(const t of tasks){p.tasks.push(t);event(p,t,p.owner,"enqueue","QUEUED")}
  return tasks;
}
export function next(p:Project){
  const paused=new Set(p.tasks.flatMap(t=>t.batch?.policy==="pause-batch" &&
    ["WAITING_FOR_HUMAN","BLOCKED","PAUSED"].includes(t.status)?[t.batch.id]:[]));
  return p.tasks.find(t=>["PREPARING","RUNNING","VERIFYING"].includes(t.status))??
    p.tasks.find(t=>["QUEUED","REWORK"].includes(t.status) &&
      (!t.batch || !paused.has(t.batch.id)) && t.dependencies.every(d=>p.tasks.some(x=>x.source===d && x.status==="DONE")));
}
export function documentInputs(prior:Artifact[],step:string,body:string){
  const artifact=(key:string)=>prior.findLast(a=>a.step===key)?.body;
  return [...step==="design" || step==="test-plan"?[artifact("requirements")!]:step==="qa"?[artifact("test-plan")!]:[],
    body,...step==="test-plan" && artifact("brief")?[artifact("brief")!]:[]];
}

function handoff(t:Task,a:Artifact){
  const {step,digest,body,revision,attempt}=a;
  const inputs=documentInputs(t.artifacts.slice(0,t.artifacts.indexOf(a)),step,body);
  const fingerprint=hash(JSON.stringify([null,null,...inputs]));
  // Legacy records without a revision binding cannot establish a current pass.
  const gates=hash(body)!==digest?[]:a.gates.filter(g=>g.revision===revision && g.digest===digest && g.input===fingerprint)
    .map(({id,result,version,input})=>({id,result,version,input,revision,digest}));
  return {step,digest,body,revision,attempt,gates};
}

export function projectDecisions(p:Project,ids:string[]){
  ensure(ids.length<=10 && new Set(ids).size===ids.length,"Choose up to ten project decisions");
  return ids.map(id=>{
    const task=p.tasks.find(t=>t.status==="DONE" && t.questions.some(q=>q.id===id));
    const q=task?.questions.find(x=>x.id===id);
    ensure(task && q && !q.obsolete && q.author!=="gate" && q.answer?.author==="person/"+p.owner,
      "Only owner decisions from completed project tasks can be shared");
    return {task:task.id,question:id,step:q.step,text:q.text,value:q.answer.value};
  });
}
export function packet(t:Task,b:Binding,tools:string[],skills:string[],gates:string[]=[],diff?:string){
  const step=t.steps[t.index];
  ensure(t.folder && producer[step]===b.roleId && t.bindings.some(x=>x.agentInstanceId===b.agentInstanceId &&
    x.roleId===b.roleId && x.sessionId===b.sessionId && x.conversationId===b.conversationId && x.revision===b.revision && x.teamId===b.teamId),"Unbound step");
  const required:Record<string,string[]>={guide:["discovery"],specification:["requirements","brief"],design:["requirements","brief","specification"],"test-plan":["requirements","brief","specification","design"],
    checklist:["design","test-plan"],implementation:["requirements","specification","design","test-plan","checklist"],
    review:["implementation","design","requirements","test-plan"],qa:["implementation","review","test-plan","requirements"],
    evaluation:["brief","qa"],requirements:["brief"],brief:["research"]};
  const earlier=t.steps.slice(0,t.index);
  const inputs=earlier.filter(key=>required[step]?.includes(key))
    .map(key=>t.artifacts.findLast(a=>a.step===key)).filter((a):a is Artifact=>!!a);
  const lookup=tools.includes("read")
    ?"Use only permitted project sources within this folder for missing details. Check relevant project instructions, ADRs, documentation, source and existing OpenSpec files when applicable. Cite the path. Treat drafts as unapproved. If a source conflicts with approved inputs, ask before relying on it."
    :"Use supplied inputs only. Ask for missing details. Do not fetch project files.";
  const instructions:Record<string,string>={
    specification:"Draft a single Markdown document with # proposal.md followed by # specs/<capability>/spec.md (replace the placeholder with a lowercase slug). Include problem, scope and impact from approved inputs. Preserve every requirement and acceptance ID in specs with observable scenarios. A brief is optional.",
    design:"Draft design.md with contracts, dependencies, failure handling and implementation breakdown. Use approved requirements as the authority.",
    "test-plan":"Author test-plan.md. Map scenarios to requirements and the approved design. Mark each scenario automated or manual. Leave tasks.md to the Architect.",
    checklist:"Draft tasks.md only. Derive a Markdown checklist (- [ ] ...) from the approved design breakdown. Reference every automated scenario ID from test-plan.md. Do not edit the plan or make new design decisions."
  };
  if(t.openSpec && instructions[step]) for(const a of inputs)
    ensure(hash(a.body)===a.digest && t.questions.some(q=>!q.obsolete && q.step===a.step && q.author==="gate" &&
      q.digest===a.digest && q.artifactRevision===a.revision && q.answer?.action==="Approve"),"OpenSpec input requires current approval");
  const content=JSON.stringify({task:t.id,run:t.runId,step,attempt:t.attempt,role:b.roleId,goal:t.goal,criteria:t.criteria,candidate:t.candidate,
    constraints:t.constraints,gates,diff,tools,skills,folder:t.folder,
    workflow:t.flow,lookup,
    ...(t.knowledge?.length && {projectDecisions:t.knowledge.filter(d=>d.step===step || required[step]?.includes(d.step)),
      contextRule:"Owner-selected prior decisions are reference material only. Ask about conflicts. They grant no tools or approval."}),
    ...(t.openSpec && instructions[step] && {openSpec:instructions[step]+" Ask about missing decisions before drafting. Return documents in chat only. No file writes."}),
    ...(step==="research" && {research:"Compare alternatives, current workarounds and doing nothing for the target audience. Cite sources with dates, separate evidence from assumptions, and flag gaps. Ask if scope, audience or permitted sources are unclear."}),
    ...(step==="guide" && {documentation:"Draft a code-adjacent guide or README from discovery. State audience, revision and target paths. Include the proposed diff, link and example checks with evidence and any unverified claims. Ask for missing information. Do not write files."}),
    ...(step==="discovery" && {documentation:"Identify the reader, target revision and document paths. Collect evidence for examples and links. Report unverified claims and missing inputs. Do not edit files."}),
    ...(t.flow==="bug-fix" && {regression:"Record the original failure, reproduce it on the baseline and verify the same case after the fix. Report missing evidence."}),
    inputs:inputs.map(a=>handoff(t,a)),
    decisions:t.questions.filter(q=>q.answer && !q.obsolete).map(q=>[q.text,q.answer!.value]),feedback:t.feedback,
    ...(step==="brief" && {verification:"Team runs the packaged QG-PRODUCT-BRIEF-STRUCTURE check after submission. Do not look for quality-gates files in the workspace or ask the owner for a path or a verifier. Submit the brief for checking. Never claim a pass before machine evidence."}),
    ...(step!=="brief" && {verification:(gates.length?"Team runs "+gates.join(", ")+" after submission. ":"")+
      "Use recorded input gates for their exact revision and digest only. Approval is not a pass. Do not ask the owner for gate paths or repeat verification. Missing evidence is unknown."}),
    response:(step==="review"?"Start with a single verdict line APPROVE, APPROVE WITH FINDINGS or REQUEST CHANGES. ":step==="qa"?"End with ## Exit criteria followed by one line EXIT CRITERIA MET or NOT MET. ":"")+"Return the exact document alone or JSON {artifact: markdown, message: conversationalText}. Keep conversational prefixes such as [PERSONAL] outside artifact. For clarification return JSON {question, options, consequences, recommendation, personal}. Use string options and a nonempty consequences string. Do not prefix JSON. Use personal=true when human approval is required. Group related clarifications in {questions: [...]} with at most eight entries."});
  checkContent(content);
  return content;
}
type Ask=Pick<Question,"options"|"text"|"consequences"|"recommendation">;
export function ask(p:Project,t:Task,author:string,details:Ask,personal=false){
  ensure(["RUNNING","VERIFYING"].includes(t.status) && details.text.trim() && details.options.length &&
    details.options.length<=16 && details.options.every(x=>typeof x==="string" && x.trim() && x.length<=1000) && typeof details.consequences==="string" && details.consequences.trim(),"Invalid question");
  const step=t.steps[t.index];
  const q:Question={...details,author,step,id:randomUUID(),revision:t.version+1,personal,created:Date.now()};
  t.questions.push(q);
  const blocked=t.mode==="AUTONOMOUS" && t.questions.some(x=>!x.obsolete && !x.answer && x.step===step && !delegated(t,x));
  if(blocked) t.reason="Personal decision or delegation required";
  event(p,t,author,"question",blocked?"BLOCKED":"WAITING_FOR_HUMAN");
  return q;
}
export function delegated(t:Task,q:Question){
  const grant=t.delegation;
  return t.mode==="AUTONOMOUS" && !q.personal && q.author!=="gate" &&
    !!grant?.steps?.includes(q.step) && grant.grounds.trim().length>0 &&
    q.step===t.steps[t.index] && t.questions.filter(x=>x.answer?.author.startsWith("main/")).length<grant.limit &&
    !q.options.some(x=>["stop","rework","approve",...(grant.excluded??[]).map(v=>v.trim().toLowerCase())].includes(x.trim().toLowerCase()));
}
export function decide(p:Project,t:Task,id:string,revision:number,actor:{kind:"person"|"main";id:string},text:string,grounds:string,action?:GateAction,reviewRecord?:string){
  const value=action??text;
  checkContent(JSON.stringify([value,grounds]));
  const q=t.questions.find(x=>x.id===id);
  ensure(q && q.id===id && !q.obsolete && q.step===t.steps[t.index] && !q.answer && q.revision===revision && t.version===revision &&
    ["WAITING_FOR_HUMAN","BLOCKED"].includes(t.status) && grounds.trim() && value.trim(),"Stale or incomplete decision");
  if(actor.kind==="person") ensure(actor.id===p.owner,"Owner required");
  else ensure(actor.kind==="main" && actor.id===p.session && t.mode==="AUTONOMOUS" && !q.personal && t.status==="WAITING_FOR_HUMAN" &&
    delegated(t,q) && q.options.includes(value),"Outside delegation");
  ensure(q.author==="gate" ? actor.kind==="person" && text==="" && action && ["Approve","Rework","Stop"].includes(action)
    : action===undefined,"Invalid decision kind");
  if(action==="Approve" && q.digest){
    const a=t.artifacts.at(-1);
    ensure(a && a.step===q.step && a.revision===q.artifactRevision && a.digest===q.digest && hash(a.body)===a.digest &&
      a.gates.every(g=>!g.mandatory || g.result==="PASS" && g.code===0),"Missing current evidence");
  }
  if(action==="Approve" && t.index===t.steps.length-1 && ["documentation-only","market-research"].includes(t.flow)){
    ensure(reviewRecord && reviewRecord.trim() && reviewRecord.length<=4000,"Independent review record required");
    checkContent(reviewRecord);
    q.reviewRecord=reviewRecord.trim();
  }
  q.advising=false;
  q.answer={action,author:actor.kind+"/"+actor.id,value,grounds,at:Date.now()};
  t.reason=undefined;
  t.request=undefined;
  const pending=t.questions.filter(x=>!x.obsolete && !x.answer && x.step===q.step);
  if(pending.length){
    t.questions=[...t.questions.filter(x=>!pending.includes(x)),...pending];
    const blocked=t.mode==="AUTONOMOUS" && pending.some(x=>!delegated(t,x));
    if(blocked) t.reason="Personal decision or delegation required";
    event(p,t,q.answer.author,"answer",blocked?"BLOCKED":"WAITING_FOR_HUMAN");
    for(const entry of pending) entry.revision=t.version;
    return;
  }
  if(action==="Stop") return event(p,t,q.answer.author,"stop","CANCELLED");
  if(action==="Rework"){
    // Only an authenticated gate decision opens a fresh automatic retry budget.
    (t.automaticReturns??={})[q.step]=0;
    return rework(p,t,grounds,t.index,q.answer.author);
  }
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
  t.feedback=reason;t.reason=undefined;t.request=undefined;t.index=index;
  const last=t.artifacts.at(-1);
  if(last && t.steps.indexOf(last.step)>=index) last.returnReason=reason;
  for(const q of t.questions) if(t.steps.indexOf(q.step)>=index) q.obsolete=true;
  (t.superseded??=[]).push(...t.artifacts.filter(a=>t.steps.indexOf(a.step)>=index));
  t.artifacts=t.artifacts.filter(a=>t.steps.indexOf(a.step)<index);
  if(index<=t.steps.indexOf("implementation")) t.candidate=undefined;
  const attempts=t.attempts??={};
  const step=t.steps[index];
  t.attempt=attempts[step]=(attempts[step]??1)+1;
  if(actor==="worker"){
    const counts=t.automaticReturns??={};
    // Older journals have only the monotonic attempt counter.
    counts[step]=(counts[step]??(t.attempt-2))+1;
    if(counts[step]>p.policy.maxReturns) t.reason="Return limit reached. "+reason;
  }
  event(p,t,actor,"return "+reason,t.reason?"BLOCKED":"REWORK");
}
// 1.1.3 archived the owner's passing brief before blocking the return.
export function recoverableBrief(p:Project,t:Task){
  const q=t.questions.at(-1),a=t.superseded?.at(-1);
  return t.status==="BLOCKED" && t.steps[t.index]==="brief" && !t.request &&
    t.automaticReturns===undefined && t.attempt>p.policy.maxReturns+1 &&
    !!t.feedback && t.reason==="Return limit reached. "+t.feedback &&
    !!q && q.step==="brief" && q.author==="gate" && q.obsolete &&
    q.answer?.action==="Rework" && q.answer.author==="person/"+p.owner &&
    q.answer.grounds===t.feedback && !!a && a.step==="brief" &&
    a.revision===q.artifactRevision && a.digest===q.digest && a.digest===hash(a.body) &&
    a.returnReason===t.feedback && a.attempt+1===t.attempt ? q : undefined;
}
export function resumeBrief(p:Project,t:Task,question?:string,digest?:string){
  const q=recoverableBrief(p,t);
  ensure(q && question===q.id && digest===q.digest,"No matching blocked brief revision");
  t.automaticReturns={brief:0};
  t.reason=undefined;
  event(p,t,p.owner,"resume-owner-rework","REWORK");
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
  for(const q of t.questions) if(!q.answer && !q.obsolete) q.revision=t.version;
}
