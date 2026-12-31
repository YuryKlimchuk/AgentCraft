import { defineFacet,idOf,Translations,type SessionId } from "@earendil-works/pi-roam/v1";
import { SkillsKind } from "@earendil-works/pi-roam/v1/prompt";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import { plugin,ForumIcon,command,useAction,useCommand,useHeld,useThing,useThings,useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { SessionParts,sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { useState,useRef,useEffect } from "react";
import { Management,teamPlugin } from "./plugin.ts";
import { override,type Override } from "./schema.ts";
import type { Instance } from "./domain.ts";

const messages=teamPlugin.messages({en:{manage:"AgentCraft: Manage team"}});
const manage={id:teamPlugin.id("manage"),title:messages.message("manage")};
type View={
  problem?:string;outcomes:{roleId:string;state:string;problem?:string}[];
  teamId?:string;warning:string;native:{disabled:boolean};
  roles:{id:string;displayName:string;description:string;skills:string[];settings:Override}[];
  members:(Instance & {retryKey?:string;run?:string;problem?:string;result?:string;actual?:unknown})[];
};
function Launcher({session,header=false}:{session:SessionId;header?:boolean}){
  const [visible,show]=useState(false);
  useCommand(manage,header?()=>show(true):undefined);
  const button=<button type="button" onClick={()=>show(true)}>Manage team</button>;
  return <>
    {header?<TitleBarItem id={teamPlugin.id("manage-button")}>{button}</TitleBarItem>:button}
    {visible && <Panel key={session} session={session} close={()=>show(false)}/>}
  </>;
}
function Header({session}:{session:SessionId}){return <Launcher session={session} header/>}
function Panel({session,close}:{session:SessionId;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal()},[]);
  const ref=useHeld(Management,{session},[]);
  const held=ref.kind==="ready"?ref.held:undefined;
  const api=held?.can.configure;
  const action=useAction(held);
  const workspace=useWorkspace(session,["info"]);
  const make=workspace.kind==="ready"?workspace.held.can.make:undefined;
  const listed=useThings(session,{kind:SkillsKind,from:"here"});
  const row=listed.kind==="ready"?listed.rows[0]:undefined;
  const skill=useThing(SkillsKind,session,row?idOf(SkillsKind,row):undefined,["user","project"]);
  const latest=useRef({skill,row});
  latest.current={skill,row};
  const [view,setView]=useState<View>();
  const [selection,select]=useState<string[]>();
  const [task,setTask]=useState("");
  const [custom,setCustom]=useState("{}");
  const [restore,setRestore]=useState("");
  const [confirm,setConfirm]=useState("");
  function run(fn:(ctx:import("@earendil-works/pi-roam/v1").Context)=>Promise<string>){
    void action.run(async c=>{
      const state:View=JSON.parse(await fn(c));
      setView(state);
      setConfirm("");
    });
  }
  useEffect(()=>{
    if(api && !view) run(c=>api.status({},c));
  },[api]);
  const chosen=selection??view?.roles.map(r=>r.id)??[];
  function create(){
    if(!api || !view) return;
    run(async c=>{
      const input=JSON.parse(custom);
      if(!input || typeof input!=="object" || Array.isArray(input) ||
        Object.keys(input).some(id=>!chosen.includes(id))) throw Error("Overrides must be keyed by selected role ID");
      const roles=chosen.map(roleId=>({roleId,override:override(input[roleId]??{})}));
      for(const r of roles){
        const mode=r.override.communication??view.roles.find(x=>x.id===r.roleId)?.settings.communication;
        if(mode==="strict") throw Error("Strict communication is unavailable on this SDK");
      }
      const before=JSON.parse(await api.preflight({roles},c));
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
      const response=await api.create({roles},c);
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
      <button onClick={()=>run(c=>api!.control({action:"stop",...command},c))}>Stop {id?"agent":"team"}</button>{" "}
      <button onClick={()=>confirm===target
        ?run(c=>api!.control({action:"archive",...command},c)):setConfirm(target)}>
        {confirm===target?"Confirm archive":id?"Archive agent":"Archive team"}
      </button>
    </>;
  }
  return <dialog ref={dialog} onClose={close} style={{width:"min(760px,90vw)",maxHeight:"85vh",overflow:"auto",padding:24,borderRadius:12}}>
    <button onClick={close} style={{float:"right"}}>Close</button>
    <h2>AgentCraft · Manage team</h2>
    {!api && <p>{ref.kind==="loading"?"Connecting…":"Session editor access required."}</p>}
    {restore && <p role="alert">{restore}</p>}
    {view?.problem && <p role="alert">{view.problem}</p>}
    {view?.outcomes.map((o,i)=><p key={i}>{o.roleId} · {o.state} {o.problem}</p>)}
    {action.error && <p role="alert">{action.error}</p>}
    {api && <button disabled={action.pending} onClick={()=>run(c=>api.status({},c))}>Refresh status and results</button>}
    {api && view && <fieldset disabled={action.pending} style={{border:0,padding:0}}>
      <p>{view.warning} Only AgentCraft submissions check readiness. Native sends may reach the provider during setup. Files are shared. Creating a team disables Home and Project skills in this session until changed in Settings.</p>
      <p>Analysts return text. QA needs an external runner for builds.</p>
      {view.roles.map(r=><details key={r.id}>
        <summary><label><input type="checkbox" checked={chosen.includes(r.id)}
          onChange={e=>select(e.target.checked?[...chosen,r.id]:chosen.filter(id=>id!==r.id))}/>
          {r.displayName} · {r.skills.length} skills</label></summary>
        <p>{r.description}</p><p>{r.skills.join(", ")}</p>
        <code>{JSON.stringify(r.settings)}</code>
      </details>)}
      <details><summary>Instance overrides (JSON by role ID)</summary>
        <textarea value={custom} rows={4} style={{width:"100%"}} onChange={e=>setCustom(e.target.value)}/>
      </details>
      <button disabled={!chosen.length || listed.kind!=="ready" || (!!row && skill.kind!=="ready")} onClick={create}>Create or add selected roles</button>
      {view.teamId && <>
        <h3>Team {view.teamId.slice(-8)}</h3>{controls()}
        <p>Send work to a ready agent. Reusing an agent keeps its history.</p>
        <textarea placeholder="Task" rows={3} style={{width:"100%"}} value={task} onChange={e=>setTask(e.target.value)}/>
        {view.members.map(m=><article key={m.agentInstanceId}>
          <h4>{m.roleId} · {m.phase} · {m.run??"idle"}</h4>
          {m.problem && <p role="alert">{m.problem}</p>}
          <details><summary>Configuration and runtime</summary>
            <pre style={{whiteSpace:"pre-wrap"}}>{JSON.stringify({...m,result:undefined},null,2)}</pre></details>
          {m.phase!=="archived" && <>
            <button disabled={(!!m.problem && !m.retryKey) || !task.trim()} onClick={()=>run(async c=>{
              const id=m.agentInstanceId;
              const requestId=m.retryKey??pending.current.get(id)??crypto.randomUUID();
              pending.current.set(id,requestId);
              const response=await api.send({text:task,agentInstanceId:id,requestId},c);
              pending.current.delete(id);
              return response;
            })}>{m.retryKey || pending.current.has(m.agentInstanceId)?"Retry delivery":"Send task"}</button>{" "}
            {controls(m.agentInstanceId)}</>}
          {m.result && <pre style={{whiteSpace:"pre-wrap"}}>{m.result}</pre>}
        </article>)}
      </>}
    </fieldset>}
  </dialog>;
}
export default defineFacet((_host,self)=>{
  self.contribute(Translations,messages.translations);
  command(self,manage);
  self.contribute(SessionParts,[sidePart({
    token:plugin("agentcraft.team").sidePart<undefined>("panel"),title:manage.title,icon:ForumIcon,
    commands:Header,component:Launcher,opens:"open"
  })]);
});
