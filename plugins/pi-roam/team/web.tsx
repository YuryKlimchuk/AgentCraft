import type {Source,IssueList,RouteChoice} from "./sources.ts";
import {focus,route} from "./routes.ts";
import {ModelPicker,useSessionModels} from "@earendil-works/pi-roam/v1/web/providers";
import type {ModelChoice} from "@earendil-works/pi-roam/v1/harness";
import type {ModelMap,ProfileChange} from "./schema.ts";
import type {ProfileView} from "./profiles.ts";
import {Chat} from "./chat.tsx";
import type {Project,Flow,Mode} from "./execution.ts";
import type {Command,PlanRow} from "./tasks.ts";
import { defineFacet,idOf,Translations,type SessionId } from "@earendil-works/pi-roam/v1";
import { SkillsKind } from "@earendil-works/pi-roam/v1/prompt";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import { plugin,ForumIcon,command,useAction,useCommand,useHeld,useThing,useThings,useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { composerPart,SessionParts,sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { useState,useRef,useEffect } from "react";
import { Management,teamPlugin } from "./plugin.ts";
import { override,type Override } from "./schema.ts";
import type { Instance } from "./domain.ts";

const messages=teamPlugin.messages({en:{manage:"AgentCraft: Manage team"}});
const manage={id:teamPlugin.id("manage"),title:messages.message("manage")};
type View={workflowRules?:Partial<Record<Flow,import("./actions.ts").Milestone[]>>;chatRead?:boolean;sourceIdentity?:{owner:string;project:string};retryTask?:{id:string;step:string;version:number};profiles?:ProfileView;managed?:boolean;
  proposal?:{goal:string;criteria:string;flow:Flow;product?:boolean};
  problem?:string;outcomes:{roleId:string;state:string;problem?:string}[];
  teamId?:string;warning:string;baseline?:Override;native:{disabled:boolean;local:boolean};
  roles:{id:string;displayName:string;description:string;notes:Record<string,string>;skills:string[];settings:Override}[];
  members:(Instance & {retryKey?:string;run?:string;problem?:string;result?:string;actual?:unknown})[];
};
function Launcher({session,header=false}:{session:SessionId;header?:boolean}){
  const trigger=useRef<HTMLButtonElement>(null);
  const [count,setCount]=useState<number>();
  const [visible,show]=useState(false);
  useCommand(manage,header?()=>show(true):undefined);
  const button=<button ref={trigger} type="button" onClick={()=>show(true)}>Manage team</button>;
  return <>
    {header?<TitleBarItem id={teamPlugin.id("manage-button")}>{button}{count!==undefined && <span aria-label="Team members"> ({count})</span>}</TitleBarItem>:button}
    {visible && <Panel count={setCount} key={session} session={session} close={()=>{show(false);trigger.current?.focus()}}/>}
  </>;
}
function Header({session}:{session:SessionId}){return <Launcher session={session} header/>}
type IssueCommand={action:"check"|"list"|"share"|"clear";snapshot?:string;numbers?:number[];requested?:RouteChoice[]};
type IssueResult=Partial<IssueList> & {shared?:number[];checked?:boolean};
type Review={snapshot:string;plan:PlanRow[]};
function QueueEditor({initial,start,disabled,rules}:{rules?:View["workflowRules"];initial?:{snapshot:string;plan:PlanRow[]};start:(cmd:Pick<Command,"plan"|"snapshot"|"mode"|"policy">)=>void;disabled:boolean}){
  const blank=():PlanRow=>({goal:"",criteria:"",flow:"feature",dependencies:[]});
  const [rows,setRows]=useState(initial?.plan??[blank()]);
  const [mode,setMode]=useState<Mode>("SUPERVISED");
  const [pause,setPause]=useState(false);
  const [preview,setPreview]=useState(false);
  const edit=(index:number,patch:Partial<PlanRow>)=>setRows(rows.map((row,i)=>i===index?{...row,...patch}:row));
  const options=["feature","bug-fix","documentation-only","market-research"].map(x=><option key={x}>{x}</option>);
  return <details open={!!initial}>
    <summary style={{padding:8}}>Task queue · {rows.length}</summary>
    <p>One workspace. A pending task holds this workspace until it is safe to continue. No publication. Approve a runner separately for each implementation.</p>
    <fieldset disabled={preview}>
      <label>Mode for all tasks<select value={mode} onChange={e=>setMode(e.target.value as Mode)}>
        <option>SUPERVISED</option><option>AUTONOMOUS</option></select></label>
      <p>Personal decisions always require approval. No routine decisions delegated in this queue.</p>
      <label><input type="checkbox" checked={pause} onChange={e=>setPause(e.target.checked)}/>Pause entire batch on a blocker</label>
      <label style={{display:"block"}}>Set workflow for all<select value="" onChange={e=>setRows(rows.map(row=>({...row,flow:e.target.value as Flow})))}>
        <option value="" disabled>Choose…</option>{options}</select></label>
      {rows.map((row,i)=><fieldset key={i}>
        <legend>Task {i+1} {row.number && "· #"+row.number}</legend>
        <select value={row.flow} onChange={e=>edit(i,{flow:e.target.value as Flow})}>{options}</select>
        <label style={{display:"block"}}>Task goal<textarea aria-label={"Task goal "+(i+1)} value={row.goal} maxLength={8000} onChange={e=>edit(i,{goal:e.target.value})}/></label>
        <label>Acceptance criteria<textarea aria-label={"Task criteria "+(i+1)} value={row.criteria} maxLength={4000} onChange={e=>edit(i,{criteria:e.target.value})}/></label>
        {rows.slice(0,i).map((_,j)=><label key={j} style={{display:"block"}}><input type="checkbox" checked={row.dependencies.includes(j+1)}
          onChange={e=>edit(i,{dependencies:e.target.checked?[...row.dependencies,j+1]:row.dependencies.filter(n=>n!==j+1)})}/>Requires task {j+1}</label>)}
      </fieldset>)}
      {!initial && <><button disabled={rows.length===10} onClick={()=>setRows([...rows,blank()])}>Add task</button>
        <button disabled={rows.length===1} onClick={()=>setRows(rows.slice(0,-1))}>Remove last task</button></>}
    </fieldset>
    {preview?<><ol>{rows.map((row,i)=><li key={i}>{row.goal} · {route(row).join(" → ")}
        {initial && rules?.[row.flow]?.map((r,n)=><div key={n}>Optional GitHub action after confirmation · {r.at} · replace {r.operation==="assign"?"assignees":"labels"} · {r.values.join(", ")}</div>)}</li>)}</ol>
      <button onClick={()=>setPreview(false)}>Edit plan</button>
      <button disabled={disabled} onClick={()=>start({plan:rows,snapshot:initial?.snapshot,mode,policy:pause?"pause-batch":"continue-independent"})}>Confirm and start {rows.length} tasks</button>
    </>:<button disabled={rows.some(x=>!x.goal.trim() || !x.criteria.trim())} onClick={()=>setPreview(true)}>Review queue</button>}
  </details>;
}
function TaskSource({review,source,save,read,identity,chatRead,access}:{review:(x:Review)=>void;chatRead?:boolean;access:(allow:boolean)=>void;identity?:View["sourceIdentity"];source?:Source;save:(source?:Source)=>void;
    read:(cmd:IssueCommand,done:(data:IssueResult)=>void)=>void}){
  const [url,setUrl]=useState(source?.url??"");
  const [variable,setVariable]=useState(source?.variable??"");
  const [conventions,setConventions]=useState(source?.conventions??"");
  const [data,setData]=useState<IssueResult>();
  const [selected,setSelected]=useState<number[]>([]);
  const [notice,setNotice]=useState("");
  const [all,setAll]=useState<Flow|"">("");
  const [choices,setChoices]=useState<Record<number,Flow|"">>({});
  const options=<>
    <option value="">Ask orchestrator</option>
    <option value="feature">Development · Feature or refactoring</option>
    <option value="bug-fix">Development · Bug fix</option>
    <option value="documentation-only">Documentation</option>
    <option value="market-research">Market Research</option>
  </>;
  const requested=selected.flatMap(number=>{
    const flow=choices[number]??all;
    return flow?[{number,flow}]:[];
  });
  const changed=source?.url!==url || source?.variable!==variable || source?.conventions!==conventions;
  const valid=/^[A-Z][A-Z0-9_]{0,99}$/.test(variable) && /^https:\/\/github\.com\/[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+\/?$/.test(url);
  const control={display:"block",width:"100%",boxSizing:"border-box" as const,padding:7};
  const action=(cmd:IssueCommand)=>{
    setNotice("");
    if(cmd.action==="list"){setSelected([]);setData(undefined);setAll("");setChoices({})}
    read(cmd,result=>{
      if(cmd.action==="list"){
        setData(result);
        setNotice((result.issues?.length??0)+" open issues");
      }else if(cmd.action==="share"){
        setNotice("Shared with main chat · "+result.shared?.map(n=>"#"+n).join(", "));
        if(cmd.snapshot && requested.length===selected.length) review({snapshot:cmd.snapshot,plan:selected.map(number=>{
          const issue=data!.issues!.find(x=>x.number===number)!;
          return {number,flow:requested.find(x=>x.number===number)!.flow,goal:issue.title,criteria:"",dependencies:[]};
        })});
      }
      else if(cmd.action==="check") setNotice("Credential available in the worker. Repository access has not been tested.");
      else setNotice("Shared selection cleared");
    });
  };
  return <details>
    <summary style={{padding:8}}>Team settings · {source?source.url:"Task source"}</summary>
    <p>GitHub Issues · Read by default. Changes require separate confirmation. Use a server-approved environment variable. Keep its value out of this form.</p>
    {identity && <details><summary>Read grant identifiers</summary>
      <p>Project · {identity.project}<br/>Editor · {identity.owner}</p></details>}
    <label>Repository URL<input aria-label="Repository URL" style={control} maxLength={300} value={url}
      placeholder="https://github.com/owner/repository" onChange={e=>setUrl(e.target.value)}/></label>
    <label>Credential variable name<input aria-label="Credential variable name" style={control} maxLength={100}
      autoComplete="off" placeholder="GITHUB_TOKEN" value={variable} onChange={e=>setVariable(e.target.value)}/></label>
    <label>Project label conventions<textarea aria-label="Project label conventions" style={control} maxLength={2000}
      value={conventions} onChange={e=>setConventions(e.target.value)}/></label>
    <button disabled={!valid || !changed} onClick={()=>save({kind:"github",url,variable,conventions})}>Save task source</button>
    {source && <button onClick={()=>save()}>Disconnect source</button>}
    {source && !changed && <>
      <p>Allow the main chat in this session to read open issues on request. Issue text may reach the model and anyone with access to the transcript.</p>
      <button onClick={()=>access(!chatRead)}>{chatRead?"Revoke main chat access":"Allow main chat to read issues"}</button>
      <button onClick={()=>action({action:"check"})}>Check credential</button>
      <button onClick={()=>action({action:"list"})}>Load open issues</button>
      <button onClick={()=>action({action:"clear"})}>Clear shared selection</button>
      {notice && <p role="status">{notice}</p>}
      {!!data?.issues?.length && <label>Workflow for all selected issues
        <select style={control} value={all} onChange={e=>{setAll(e.target.value as Flow|"");setChoices({})}}>{options}</select>
      </label>}
      {data?.issues?.map(issue=><div key={issue.number}>
        <label style={{display:"block",padding:6}}>
          <input type="checkbox" checked={selected.includes(issue.number)} disabled={selected.length>=10 && !selected.includes(issue.number)}
            onChange={e=>setSelected(e.target.checked?[...selected,issue.number]:selected.filter(n=>n!==issue.number))}/>
          #{issue.number} · {issue.title}
        </label>
        {selected.includes(issue.number) && <select style={control} aria-label={"Workflow for #"+issue.number}
          value={choices[issue.number]??all} onChange={e=>setChoices({...choices,[issue.number]:e.target.value as Flow|""})}>{options}</select>}
        <details><summary>{issue.labels.join(" · ") || "Details"}</summary><p style={{whiteSpace:"pre-wrap"}}>{issue.body}</p></details>
      </div>)}
      {!!data?.issues?.length && <>
        <p>Share up to ten selected issues and label conventions with this session. Ask the main chat for a workflow proposal. Choose every workflow to also prepare a queue below. No task starts automatically.</p>
        <button disabled={!selected.length} onClick={()=>action({action:"share",snapshot:data.snapshot,numbers:selected,requested})}>Share with main chat ({selected.length})</button>
      </>}
    </>}
  </details>;
}
function Profiles({session,view,profiles,save,locked,retry}:{retry:()=>void;session:SessionId;view:View;profiles:ProfileView;save:(cmd:ProfileChange)=>void;locked:boolean}){
  const models=useSessionModels(session,"own");
  const [name,setName]=useState("");
  const [edits,setEdits]=useState<ModelMap>(profiles.custom);
  const defaults=profiles.profiles.find(p=>p.name===profiles.name)?.models;
  const rows=models.kind==="ready"?models.rows:undefined;
  const current=view.roles.map(r=>{
    const inherited={...view.baseline,...r.settings};
    const choice=edits[r.id]??defaults?.[r.id]??(inherited.provider && inherited.model && inherited.thinking?
      {provider:inherited.provider,model:inherited.model,thinking:inherited.thinking} as ModelChoice:null);
    const provider=rows?.find(p=>p.provider===choice?.provider);
    const model=provider?.models.find(m=>m.model===choice?.model);
    const available=choice && model && (model.thinkingLevels.includes(choice.thinking) || (!model.reasoning && choice.thinking==="off"));
    return {role:r.id,label:r.displayName,choice,available};
  });
  const unavailable=current.some(x=>!x.available);
  const submit=(action:ProfileChange["action"],name:string,models:ModelMap={})=>
    save({action,name,revision:profiles.revision,rows:Object.entries(models).map(([role,choice])=>({role,choice}))});
  return <details>
    <summary style={{padding:8}}>Team profile · {profiles.name || "Session defaults"}</summary>
    <p>{view.retryTask?"Select a profile, review the models and retry separately. The retry updates the team in its existing conversations.":"Save a copy to reuse these models. Profile changes apply to future registrations. Existing agents keep their models."}</p>
    <label>Project profile{" "}
      <select aria-label="Project profile" disabled={locked} style={{maxWidth:"100%"}} value={profiles.name}
        onChange={e=>submit("select",e.target.value)}>
        <option value="">Session defaults</option>
        {profiles.profiles.map(p=><option key={p.name} value={p.name}>{p.name}</option>)}
      </select>
    </label>
    {locked && <p>Finish the current task before changing its profile.</p>}
    {models.kind!=="ready" && <p>{models.kind==="loading"?"Loading workspace models…":models.kind==="failed"?models.error:models.why}</p>}
    {current.map(({role,label,choice,available})=><div key={role} style={{padding:"8px 0",borderBottom:"1px solid #87909c55"}}>
      <strong>{label}</strong>
      {edits[role] && <button type="button" onClick={()=>setEdits(old=>{const copy={...old};delete copy[role];return copy})}>Reset role</button>}
      {rows && !available && <p role="alert">{label} · Model or thinking level unavailable. Choose a replacement.</p>}
      <ModelPicker models={rows} value={choice??null} onChange={value=>setEdits({...edits,[role]:value})}/>
    </div>)}
    {view.retryTask && <button disabled={unavailable || JSON.stringify(edits)!==JSON.stringify(profiles.custom)}
      onClick={retry}>Retry {view.retryTask.step}</button>}
    {profiles.name && <button disabled={locked || unavailable} onClick={()=>submit("customize",profiles.name,edits)}>Save project overrides</button>}
    <p><label>New profile name <input maxLength={80} aria-label="New profile name" style={{maxWidth:"100%"}} value={name} onChange={e=>setName(e.target.value)}/></label>
    <button disabled={!name.trim() || unavailable} onClick={()=>submit("save",name.trim(),Object.fromEntries(current.map(x=>[x.role,x.choice!])))}>Save as new profile</button></p>
  </details>;
}
function Panel({session,close,count}:{session:SessionId;close:()=>void;count:(n:number)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal()},[]);
  const ref=useHeld(Management,{session},[]);
  const held=ref.kind==="ready"?ref.held:undefined;
  const api=held?.can.configure;
  const action=useAction(held);
  const workspace=useWorkspace(session,["info"]);
  const offered=useSessionModels(session,"own");
  const make=workspace.kind==="ready"?workspace.held.can.make:undefined;
  const listed=useThings(session,{kind:SkillsKind,from:"here"});
  const row=listed.kind==="ready"?listed.rows[0]:undefined;
  const skill=useThing(SkillsKind,session,row?idOf(SkillsKind,row):undefined,["user","project"]);
  const latest=useRef({skill,row});
  latest.current={skill,row};
  const [view,setView]=useState<View>();
  const [selection,select]=useState<string[]>([]);
  const [task,setTask]=useState("");
  const [custom,setCustom]=useState("{}");
  const [restore,setRestore]=useState("");
  const [confirm,setConfirm]=useState("");
  const [project,setProject]=useState<Partial<Project> & {canApprove?:boolean;capability?:{folder:string;diagnostic:string;digest?:string;branch?:string;base?:string;paths?:string[]};openSession?:string;reports?:unknown[]}>();
  const [goal,setGoal]=useState("");
  const [criteria,setCriteria]=useState("");
  const [flow,setFlow]=useState<Flow>("feature");
  const [mode,setMode]=useState<Mode>("SUPERVISED");
  const [limit,setLimit]=useState(5);
  const [steps,setSteps]=useState<string[]>([]);
  const [product,setProduct]=useState(false);
  const [checklist,setChecklist]=useState(false);
  const [guide,setGuide]=useState(false);
  const [useSpec,setSpec]=useState(false);
  const openSpec=useSpec && ["feature","bug-fix"].includes(flow);
  const scope=route({flow,product,checklist,openSpec,guide});
  const [metrics,setMetrics]=useState(false);
  const [excluded,setExcluded]=useState("");
  const [basis,setBasis]=useState("");
  const [response,setResponse]=useState("");
  const [grounds,setGrounds]=useState("");
  const [decisions,setDecisions]=useState<string[]>([]);
  const [initial,setInitial]=useState<Review>();
  const active=project?.tasks && focus(project.tasks);
  const question=active?.questions.at(-1);
  // Observe only. The session worker continues without a connected client.
  useEffect(()=>{
    if(!active || action.pending || action.error || (!["RUNNING","QUEUED","REWORK","PREPARING","VERIFYING"].includes(active.status) && !(active.status==="WAITING_FOR_HUMAN" && (active.mode==="AUTONOMOUS" || question?.advising)))) return;
    const timer=setTimeout(()=>execute("inspect"),1500);
    return ()=>clearTimeout(timer);
  },[active,action.pending,action.error]);
  function execute(action:Command["action"],answer?:string){
    if(!api) return;
    run(async c=>{
      setProject(JSON.parse(await api.execution({action,task:active?.id,version:project?.revision??0,
        ...action==="start" && {decisions,goal,criteria,mode,flow,product,checklist,openSpec,guide:flow==="documentation-only" && guide,metrics,
          ...mode==="AUTONOMOUS" && {delegation:{excluded:excluded.split("\n").map(v=>v.trim()).filter(Boolean),steps:steps.filter(step=>scope.includes(step)),limit,grounds:basis}}},
        ...action==="authorize" && {digest:active?.runnerPreview},
        ...action==="recommend" && {question:question?.id},
        ...action==="answer" && {question:question?.id,digest:question?.digest,...question?.author==="gate"?{gate:answer as Command["gate"]}:{answer},grounds}},c)));
      if(action==="start") setDecisions([]);
      setResponse("");setGrounds("");
      return api.status({},c);
    });
  }
  function run(fn:(ctx:import("@earendil-works/pi-roam/v1").Context)=>Promise<string>){
    void action.run(async c=>{
      let state:View;
      try{state=JSON.parse(await fn(c))}
      catch(error){
        if(!api || !/Team changed|Stale team/.test(String(error))) throw error;
        state=JSON.parse(await api.status({},c));
        select([]);setCustom("{}");
      }
      if(state.teamId!==view?.teamId || state.outcomes.length){
        select(state.outcomes.filter(o=>o.state==="error" || o.state==="unprocessed").map(o=>o.roleId));
        setCustom("{}");
      }
      count(state.members.filter(m=>m.phase!=="archived").length);
      setView({...state,chatRead:state.chatRead??view?.chatRead,sourceIdentity:state.sourceIdentity??view?.sourceIdentity,profiles:state.profiles??view?.profiles,managed:state.managed??view?.managed});
      setConfirm("");
    });
  }
  useEffect(()=>{
    if(api && !view) run(c=>api.status({},c));
  },[api]);
  const members=view?.members.filter(m=>m.phase!=="archived")??[];
  const available=view?.roles.filter(r=>!members.some(m=>m.roleId===r.id))??[];
  const chosen=available.filter(r=>selection.includes(r.id)).map(r=>r.id);
  let changes:Record<string,Override>={},invalid="";
  try{
    const parsed=JSON.parse(custom);
    if(!parsed || typeof parsed!=="object" || Array.isArray(parsed)) throw Error("Expected an object keyed by role ID");
    for(const [id,value] of Object.entries(parsed)){
      if(!available.some(r=>r.id===id)) throw Error("Unavailable role "+id);
      changes[id]=override(value);
    }
  }catch(e){invalid=String(e)}
  function settings(r:View["roles"][number]){
    const effective={...view?.baseline,...r.settings,...view?.profiles?.effective[r.id],skills:r.skills,...changes[r.id]};
    const patch=(fields:Override)=>setCustom(JSON.stringify({...changes,[r.id]:{...changes[r.id],...fields}},null,2));
    return <fieldset style={{minWidth:0}} disabled={!!invalid}><legend>{r.displayName} settings</legend>
      <ModelPicker models={offered.kind==="ready"?offered.rows:undefined} value={effective.provider && effective.model && effective.thinking?
        {provider:effective.provider,model:effective.model,thinking:effective.thinking} as ModelChoice:null} onChange={choice=>patch(choice)}/>
      <label style={{display:"block",padding:6}}>Communication
        <select value={changes[r.id]?.communication??""} onChange={e=>patch({communication:e.target.value as Override["communication"]||undefined})}>
          <option value="">Inherit ({r.settings.communication??"orchestrated"})</option>
          <option>orchestrated</option><option>direct</option>
        </select></label>
      {(["tools","skills","mandatorySkills"] as const).map(k=><div key={k}><strong>{k}</strong>
        {(k==="tools"?r.settings.tools:r.skills)?.map(id=>{
          const values:string[]=effective[k]??[];
          const locked=k==="skills" && effective.mandatorySkills?.includes(id);
          return <label style={{display:"block",padding:6}} key={id}><input type="checkbox" disabled={locked} checked={values.includes(id)}
            onChange={e=>patch({[k]:e.target.checked?[...values,id]:values.filter(v=>v!==id),
              ...k==="mandatorySkills" && e.target.checked && {skills:[...new Set([...effective.skills,id])]}})}/>
            {id} {k==="skills" && r.notes[id]}</label>;
        })}</div>)}
    </fieldset>;
  }
  function create(ids:string[]){
    if(!api || !view) return;
    run(async c=>{
      const input=JSON.parse(custom);
      if(!input || typeof input!=="object" || Array.isArray(input) ||
        Object.keys(input).some(id=>!ids.includes(id))) throw Error("Overrides must be keyed by selected role ID");
      const roles=ids.map(roleId=>({roleId,override:override(input[roleId]??{})}));
      for(const r of roles){
        const mode=r.override.communication??view.roles.find(x=>x.id===r.roleId)?.settings.communication;
        if(mode==="strict") throw Error("Strict communication is unavailable on this SDK");
      }
      const before=JSON.parse(await api.preflight({roles,expected:view.teamId??""},c));
      if(!before.disabled){
        if(before.local!==!!row || (row && (typeof before.user!=="boolean" || typeof before.project!=="boolean")))
          throw Error("Session Skills changed or unreadable. Refresh before creating.");
        const recovery=before.local
          ?"Restore Home to "+before.user+" and Project to "+before.project+"."
          :"Remove the new session Skills override to resume inheritance.";
        const warn=()=>setRestore("Refresh first. Only if no members remain and both switches are still off from this attempt, open session Skills. "+recovery);
        const input={user:false,project:false};
        if(listed.kind!=="ready") throw Error("Waiting for session settings. Retry.");
        if(row){
          const current=latest.current.skill;
          if(!latest.current.row || idOf(SkillsKind,latest.current.row)!==idOf(SkillsKind,row) ||
            current.kind!=="ready" || current.held.data.user!==before.user || current.held.data.project!==before.project)
            throw Error("Session Skills changed. Refresh.");
          const edit=current.held.can.edit;
          if(!edit) throw Error("Session skill edit permission required");
          warn();
          await edit.set({...before.user && {user:false},...before.project && {project:false}},c);
        }else{
          if(!make) throw Error("Session settings permission required");
          warn();
          await make.makeThing({kind:SkillsKind.name,name:"Skills",input},c);
        }
      }
      const response=await api.create({roles,expected:view.teamId??""},c);
      if((JSON.parse(response) as View).members.some(m=>m.phase==="ready")) setRestore("");
      return response;
    });
  }
  const pending=useRef(new Map<string,string>());
  function controls(id?:string){
    const scope=id===undefined?"team" as const:"instance" as const;
    const target=view!.teamId+"-"+(id??"all");
    const command={scope,teamId:view!.teamId!,agentInstanceId:id};
    return <>
      <button style={buttonStyle} onClick={()=>run(c=>api!.control({action:"stop",...command},c))}>Stop {id?"agent":"team"}</button>{" "}
      <button style={buttonStyle} onClick={()=>confirm===target
        ?run(c=>api!.control({action:"archive",...command},c)):setConfirm(target)}>
        {confirm===target?"Confirm archive":id?"Archive agent":"Archive team"}
      </button>
    </>;
  }
  const managed=view?.managed || active && !["DONE","CANCELLED"].includes(active.status);
  const buttonStyle={minHeight:44,maxWidth:"100%",padding:"6px 12px",margin:"3px 4px 3px 0",borderRadius:8,whiteSpace:"normal" as const};
  return <dialog className="agentcraft" ref={dialog} onClose={close} style={{width:"min(760px,90vw)",maxHeight:"85dvh",overflow:"hidden",boxSizing:"border-box",overflowWrap:"anywhere",padding:16,borderRadius:12}}>
    <div style={{display:"flex",flexDirection:"column",maxHeight:"calc(85dvh - 38px)"}}>
    <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
      <h2 style={{margin:0}}>AgentCraft Team</h2>
      <button style={{minHeight:44}} onClick={()=>dialog.current?.close()}>Close</button>
    </header>
    <div data-scroll-body="" style={{overflow:"auto",overscrollBehavior:"contain"}}>
    <p>1.2.0 · {view?"My Team ("+members.length+")":"Manage team"}</p>
    {members.length>0 && <p>{members.map(m=>m.roleId+" · "+m.phase).join(" / ")}</p>}
    {!api && <p>{ref.kind==="loading"?"Connecting…":"Session editor access required."}</p>}
    {restore && <p role="alert">{restore}</p>}
    {view?.problem && <p role="alert">{view.problem}</p>}
    {view?.outcomes.map((o,i)=><p key={i}>{o.roleId} · {o.state} {o.problem}</p>)}
    {action.error && <p role="alert">{action.error}</p>}
    {api && <button style={buttonStyle} disabled={action.pending} onClick={()=>run(c=>api.status({},c))}>Refresh status and results</button>}
    {api && view && <fieldset disabled={action.pending} style={{border:0,padding:0,minWidth:0,margin:0}}>
      <p>Shared files and direct messages. Creation disables Home and Project Skills for the whole session.</p>
      {view.profiles && <TaskSource review={setInitial} key={"source-"+view.profiles.revision} source={view.profiles.source} identity={view.sourceIdentity}
        chatRead={view.chatRead} access={allow=>run(c=>api.readAccess({revision:view.profiles!.revision,allow},c))}
        save={source=>run(c=>api.source({revision:view.profiles!.revision,settings:source &&
          {url:source.url,variable:source.variable,conventions:source.conventions}},c))}
        read={(cmd,done)=>{void action.run(async c=>{
          const result=await api.issues({...cmd,revision:view.profiles!.revision},c);
          done(JSON.parse(result));
        })}}/>}
      {!managed && <QueueEditor rules={view.workflowRules} key={JSON.stringify(initial)??"local"} initial={initial} disabled={!view.native.disabled}
        start={input=>run(async c=>{
          const state=JSON.parse(await api.execution({action:"inspect",version:0},c));
          setProject(JSON.parse(await api.execution({action:"start",...input,projectId:state.projectId,version:state.revision??0},c)));
          setInitial(undefined);
          return api.status({},c);
        })}/>}
      {view.profiles && <Profiles key={view.profiles.revision} session={session} view={view} profiles={view.profiles}
        locked={!!managed && !view.retryTask} save={cmd=>run(c=>api.profile(cmd,c))}
        retry={()=>run(async c=>{
          const task=view.retryTask!;
          setProject(JSON.parse(await api.execution({action:"retry",version:task.version,task:task.id,profileRevision:view.profiles!.revision},c)));
          return api.status({},c);
        })}/>}
      <details><summary style={{padding:"8px 0",cursor:"pointer"}}>Session Skills · {view.native.local?"local":"inherited"}</summary>
        {view.warning} Only AgentCraft submissions check readiness. Native sends may reach the provider during setup. Analysts return text. QA needs an external runner for builds. Open Manage team from the session header. This also affects the main agent. After archive check for newer edits before restoring previous local values or removing the override to inherit.</details>
      <details><summary style={{padding:"8px 0",cursor:"pointer"}}>Project execution · preview</summary>
        <p>Only use disposable sessions. Set both session Skills switches off before starting. Shared files and native messaging remain available. No automated publication. Implementation requires a separate trusted runner.</p>
        <button style={buttonStyle} onClick={()=>execute("inspect")}>Load project</button>
        {project?.capability && <p>{project.capability.diagnostic} Project {project.projectId} · Folder {project.capability.folder} · {project.capability.branch} {project.capability.base} {project.capability.paths?.join(", ")}. Personal approvals required. Unattended PR and GitHub actions disabled.</p>}
        {project?.openSession && <p>Open session {project.openSession}</p>}
        {project && !project.openSession && (!active || ["DONE","CANCELLED"].includes(active.status)) && <>
          {view.proposal && <button style={buttonStyle} onClick={()=>{
            setGoal(view.proposal!.goal);setCriteria(view.proposal!.criteria);setFlow(view.proposal!.flow);setProduct(!!view.proposal!.product);
          }}>Use main agent draft</button>}
          <details><summary>Reference decisions from completed tasks ({decisions.length})</summary>
            {project.tasks?.filter(t=>t.status==="DONE").flatMap(t=>t.questions.filter(q=>q.author!=="gate" &&
              !q.obsolete && q.answer?.author==="person/"+project.owner).map(q=>
              <label key={q.id} style={{display:"block"}}><input type="checkbox" checked={decisions.includes(q.id)}
                disabled={decisions.length>=10 && !decisions.includes(q.id)}
                onChange={e=>setDecisions(e.target.checked?[...decisions,q.id]:decisions.filter(id=>id!==q.id))}/>
                {t.id.slice(0,8)} · {q.text} · {q.answer!.value}</label>))}
          </details>
          <label style={{display:"block",padding:6}}>Goal<textarea style={{maxWidth:"100%"}} value={goal} onChange={e=>setGoal(e.target.value)}/></label>
          <label style={{display:"block",padding:6}}>Criteria<textarea style={{maxWidth:"100%"}} value={criteria} onChange={e=>setCriteria(e.target.value)}/></label>
          <label style={{display:"block",padding:6}}>Workflow<select style={{maxWidth:"100%"}} value={flow} onChange={e=>setFlow(e.target.value as Flow)}>
            {["feature","bug-fix","documentation-only","market-research"].map(x=><option key={x}>{x}</option>)}</select></label>
          <label style={{display:"block",padding:6}}>Mode<select style={{maxWidth:"100%"}} value={mode} onChange={e=>setMode(e.target.value as Mode)}>
            <option>SUPERVISED</option><option>AUTONOMOUS</option></select></label>
          {flow==="documentation-only" && <label><input type="checkbox" checked={guide} onChange={e=>setGuide(e.target.checked)}/>Draft README or technical guide for manual application</label>}
          {["feature","market-research"].includes(flow) && <label style={{display:"block"}}><input type="checkbox" checked={product} onChange={e=>setProduct(e.target.checked)}/>Include product brief</label>}
          {["feature","bug-fix"].includes(flow) && <label style={{display:"block"}}><input type="checkbox" checked={openSpec || checklist} disabled={openSpec} onChange={e=>setChecklist(e.target.checked)}/>Separate design checklist</label>}
          {["feature","bug-fix"].includes(flow) && <label style={{display:"block"}}><input type="checkbox" checked={openSpec} onChange={e=>setSpec(e.target.checked)}/>OpenSpec drafts and final checklist (no file writes)</label>}
          <label style={{display:"block"}}><input type="checkbox" checked={metrics} onChange={e=>setMetrics(e.target.checked)}/>Collect local step metrics</label>
          {mode==="AUTONOMOUS" && <>
            <p>Delegate routine questions on selected steps. Personal approvals and decisions outside the rule stay with you.</p>
            {scope.map(step=><label key={step} style={{display:"block",padding:6}}><input type="checkbox"
              checked={steps.includes(step)} onChange={e=>setSteps(e.target.checked?[...steps,step]:steps.filter(x=>x!==step))}/>{step}</label>)}
            <label style={{display:"block"}}>Options requiring a person, one exact label per line<textarea style={{maxWidth:"100%"}} value={excluded} onChange={e=>setExcluded(e.target.value)}/></label>
            <label>Maximum decisions<input type="number" min={1} max={50} value={limit} onChange={e=>setLimit(Number(e.target.value))}/></label>
            <label style={{display:"block",padding:6}}>Decision rule<textarea style={{maxWidth:"100%"}} value={basis} onChange={e=>setBasis(e.target.value)}/></label>
          </>}
          <button style={buttonStyle} disabled={!goal.trim() || !criteria.trim() || !view.native.disabled || (mode==="AUTONOMOUS" && (!basis.trim() || !steps.some(step=>scope.includes(step)) || !Number.isInteger(limit) || limit<1 || limit>50))}
            onClick={()=>execute("start")}>Start task</button>
        </>}
        {active && <>
          <p>{active.goal} · {active.mode} · {active.status} · {active.index+1}/{active.steps.length} {active.steps[active.index]} · attempt {active.attempt}</p>
          <p>Worker · {active.status} · Publication disabled</p>
          {active.runnerBlocked && active.status==="BLOCKED" && <button style={buttonStyle} onClick={()=>execute("recheck")}>Recheck runner</button>}
          {active.status==="BLOCKED" && active.runnerPreview && active.runnerPreview===project?.capability?.digest &&
            <button style={buttonStyle} onClick={()=>execute("authorize")}>Authorize development on {project.capability.branch}</button>}
          {active.delegation && !["DONE","CANCELLED"].includes(active.status) && <button style={buttonStyle} onClick={()=>execute("revoke")}>Revoke delegation</button>}
          {active.status==="BLOCKED" && !active.runnerBlocked && (!question || question.answer) && <p>Inspect evidence and reconcile the operation before cancelling. No automatic retry.</p>}
          {active.reason && <p role="alert">{active.reason}</p>}
          {question?.consulting && <p>Main agent considering {question.text}</p>}
          {question && !question.consulting && !question.answer && ["WAITING_FOR_HUMAN","BLOCKED"].includes(active.status) && <>
            {question.author==="gate" && ["market-research","documentation-only"].includes(active.flow) && <p>Record the independent review and approve in the chat card.</p>}
            <h4>{question.author==="gate"?"Review "+question.step+" · "+question.digest?.slice(0,10):question.text}</h4>
            {active.mode==="SUPERVISED" && question.author!=="gate" && (question.advice || question.advising?
              <p>Main recommendation · {question.advice??"waiting"}</p>:
              <button style={buttonStyle} onClick={()=>execute("recommend")}>Ask main for a recommendation</button>)}
            <p>{question.consequences} · Recommendation {question.recommendation??"unknown"}</p>
            <label style={{display:"block",padding:6}}>Grounds<textarea style={{maxWidth:"100%"}} value={grounds} onChange={e=>setGrounds(e.target.value)}/></label>
            {question.options.map((value,i)=><button style={buttonStyle} key={i} disabled={!grounds.trim() || question.author==="gate" && value==="Approve" && (!project?.canApprove || ["market-research","documentation-only"].includes(active.flow))} onClick={()=>execute("answer",value)}>{value}</button>)}
            {question.author!=="gate" && <>
              <label style={{display:"block",padding:6}}>Custom answer<textarea style={{maxWidth:"100%"}} value={response} onChange={e=>setResponse(e.target.value)}/></label>
              <button style={buttonStyle} disabled={!grounds.trim() || !response.trim()} onClick={()=>execute("answer",response)}>Answer</button>

            </>}
          </>}
          {!["DONE","CANCELLED"].includes(active.status) && <>
            <p>Runs on the session worker while this dialog is closed. Personal decisions wait for you.</p>
            <button style={buttonStyle} onClick={()=>execute("inspect")}>Refresh execution</button>
            <button style={buttonStyle} onClick={()=>execute(active.status==="PAUSED"?"resume":"pause")}>{active.status==="PAUSED"?"Resume":"Pause"}</button>
            <button style={buttonStyle} onClick={()=>execute("cancel")}>Cancel task</button>
          </>}
          <details><summary>Completion report</summary><pre style={{whiteSpace:"pre-wrap"}}>{JSON.stringify(project?.reports?.at(-1),null,2)}</pre></details>
          <details><summary style={{padding:"8px 0",cursor:"pointer"}}>Decisions and evidence</summary>
            {Array.from(new Set(active.questions.map(q=>q.step))).map(step=><details key={step}><summary>{step}</summary>{active.questions.filter(q=>q.step===step).map(q=><p key={q.id}>{q.obsolete?"Superseded · ":""}{q.text} · {q.answer?.value} · {q.answer?.author} · {q.answer?.grounds}</p>)}</details>)}
            {[...active.superseded??[],...active.artifacts].map(a=><details key={a.revision}><summary style={{padding:"8px 0",cursor:"pointer"}}>{a.step} · attempt {a.attempt??"legacy"} · {a.digest.slice(0,10)}</summary>{a.returnReason && <p>{a.returnReason}</p>}
              <pre style={{whiteSpace:"pre-wrap"}}>{a.body}</pre>{a.gates.map(g=><p key={g.id}>{g.id} · {g.result} · {g.log}</p>)}</details>)}
          </details>
        </>}
      </details>
      <details><summary style={{padding:8}}>Observability</summary>
        <p>Local step metrics · {project?.policy?.metrics?"enabled":"off or not loaded"}</p>
        <pre style={{whiteSpace:"pre-wrap"}}>{JSON.stringify(project?.metrics?.slice(-25)??[],null,2)}</pre>
      </details>
      <h3>Team</h3>
      {managed?<p>Managed execution is active. Roles are added on demand. Use the main conversation to control this task.</p>:<>
      <h3>Available Agents ({available.length})</h3>
      {available.map(r=><div key={r.id}>
        <label style={{display:"block",padding:6}}><input data-role={r.id} type="checkbox" checked={chosen.includes(r.id)}
          onChange={e=>{
            select(e.target.checked?[...chosen,r.id]:chosen.filter(id=>id!==r.id));
            if(!e.target.checked && !invalid){delete changes[r.id];setCustom(JSON.stringify(changes))}
            setConfirm("");
          }}/>{r.displayName} · {r.skills.length} skills</label>
        <details><summary style={{padding:"8px 0",cursor:"pointer"}}>Configure {r.displayName}</summary><p>{r.description}</p>{settings(r)}</details>
      </div>)}
      <details><summary style={{padding:"8px 0",cursor:"pointer"}}>Advanced · JSON by role ID</summary>
        <textarea value={custom} rows={4} style={{width:"100%"}} onChange={e=>setCustom(e.target.value)}/>
      </details>
      {invalid && <p role="alert">{invalid}</p>}
      <fieldset style={{minWidth:0}} disabled={!!invalid || !!view.problem || listed.kind!=="ready" || (!!row && skill.kind!=="ready")}>
        <button style={buttonStyle} disabled={!chosen.length} onClick={()=>create(chosen)}>Add selected ({chosen.length})</button>{" "}
        <button style={buttonStyle} disabled={!available.length} onClick={()=>confirm==="all"?create(available.map(r=>r.id)):setConfirm("all")}>
          {confirm==="all"?"Confirm add all":"Add all"} ({available.length})</button>
      </fieldset>
      </>}
      <h3>My Team ({members.length})</h3>
      {view.teamId && <>
        <h3>Team {view.teamId.slice(-8)}</h3>{!managed && <>{controls()}
        <p>Stop interrupts work. Archive retires the binding. Send work to a ready agent. Reusing an agent keeps its history.</p>
        <textarea placeholder="Task" rows={3} style={{width:"100%"}} value={task} onChange={e=>setTask(e.target.value)}/></>}
        {view.members.map(m=><article key={m.agentInstanceId}>
          <h4>{m.roleId} · {m.phase} · {m.run??"idle"}</h4>
          {m.problem && <p role="alert">{m.problem}</p>}
          <p>{view.roles.find(r=>r.id===m.roleId)?.displayName} · {m.agentInstanceId.slice(-8)}</p>
          <button type="button" style={buttonStyle} onClick={()=>void navigator.clipboard.writeText(m.agentInstanceId)}>Copy member ID</button>
          <p>ID {m.conversationId} · {m.config.provider} / {m.config.model} · {m.config.thinking}</p>
          <p>Last action {m.history?.at(-1)?.action??"unknown"} · Activity {m.run??"idle"}</p>
          <p>Tools {m.config.tools.join(", ")} · {m.config.communication}</p>
          <p>Task {active?.bindings.some(b=>b.agentInstanceId===m.agentInstanceId)?active.goal+" · "+active.status:"unknown"} · Last submission {m.submission??"none"}</p>
          <details><summary style={{padding:"8px 0",cursor:"pointer"}}>Skills ({m.config.skills.length})</summary>{m.config.skills.map(id=><p key={id}>{id} {m.config.mandatorySkills.includes(id)?"(required)":""} · {view.roles.find(r=>r.id===m.roleId)?.notes[id]??"unknown"}</p>)}</details>
          <details><summary style={{padding:"8px 0",cursor:"pointer"}}>Advanced · Configuration and runtime</summary>
            <pre style={{whiteSpace:"pre-wrap"}}>{JSON.stringify({...m,result:undefined},null,2)}</pre></details>
          {!managed && m.phase!=="archived" && <>
            <button style={buttonStyle} disabled={m.phase!=="ready" || (!!m.problem && !m.retryKey) || !task.trim()} onClick={()=>run(async c=>{
              const id=m.agentInstanceId;
              const requestId=m.retryKey??pending.current.get(id)??crypto.randomUUID();
              pending.current.set(id,requestId);
              const response=await api.send({text:task,agentInstanceId:id,requestId},c);
              pending.current.delete(id);
              return response;
            })}>{m.retryKey || pending.current.has(m.agentInstanceId)?"Retry delivery":"Send task"}</button>{" "}
            {controls(m.agentInstanceId)}</>}
          {!managed && m.result && <pre style={{whiteSpace:"pre-wrap"}}>{m.result}</pre>}
        </article>)}
      </>}
    </fieldset>}
    </div></div>
  </dialog>;
}
export default defineFacet((_host,self)=>{
  self.contribute(Translations,messages.translations);
  command(self,manage);
  composerPart(self,{slot:"below",part:teamPlugin.id("current"),component:Chat});
  self.contribute(SessionParts,[sidePart({
    token:plugin("agentcraft.team").sidePart<undefined>("panel"),title:manage.title,icon:ForumIcon,
    commands:Header,component:Launcher,opens:"open"
  })]);
});
