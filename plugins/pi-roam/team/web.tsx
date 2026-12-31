import { defineFacet,idOf,Translations,type SessionId } from "@earendil-works/pi-roam/v1";
import { SkillsKind } from "@earendil-works/pi-roam/v1/prompt";
import { command,useAction,useCommand,useHeld,useThing,useThings,useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { SessionParts } from "@earendil-works/pi-roam/v1/web/transcript";
import { useState,useRef,useEffect } from "react";
import { Management,teamPlugin } from "./plugin.ts";
import { override,type Override } from "./schema.ts";
import type { Instance } from "./domain.ts";

const messages=teamPlugin.messages({en:{manage:"AgentCraft: Manage team"}});
const manage={id:teamPlugin.id("manage"),title:messages.message("manage")};
type View={
  teamId?:string;warning:string;native:{disabled:boolean};
  roles:{id:string;displayName:string;description:string;skills:string[];settings:Override}[];
  members:(Instance & {run?:string;problem?:string;result?:string;actual?:unknown})[];
};
function Header({session}:{session:SessionId}){
  const [visible,show]=useState(false);
  useCommand(manage,()=>show(true));
  return <>
    <button type="button" onClick={()=>show(true)}>Manage team</button>
    {visible && <Panel key={session} session={session} close={()=>show(false)}/>}
  </>;
}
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
  const [view,setView]=useState<View>();
  const [selection,select]=useState<string[]>();
  const [task,setTask]=useState("");
  const [custom,setCustom]=useState("{}");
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
      if(!view.native.disabled){
        const input={user:false,project:false};
        if(listed.kind!=="ready") throw Error("Waiting for session settings. Retry.");
        if(row){
          const edit=skill.kind==="ready" && skill.held.can.edit;
          if(!edit) throw Error("Session skill edit permission required");
          await edit.set(input,c);
        }else{
          if(!make) throw Error("Session settings permission required");
          await make.makeThing({kind:SkillsKind.name,name:"Skills",input},c);
        }
      }
      return api.create({roles},c);
    });
  }
  function controls(id?:string){
    const target=id??"all";
    return <>
      <button onClick={()=>run(c=>api!.control({action:"stop",agentInstanceId:id},c))}>Stop {id?"agent":"team"}</button>{" "}
      <button onClick={()=>confirm===target
        ?run(c=>api!.control({action:"archive",agentInstanceId:id},c)):setConfirm(target)}>
        {confirm===target?"Confirm archive":id?"Archive agent":"Archive team"}
      </button>
    </>;
  }
  return <dialog ref={dialog} onClose={close} style={{width:"min(760px,90vw)",maxHeight:"85vh",overflow:"auto",padding:24,borderRadius:12}}>
    <button onClick={close} style={{float:"right"}}>Close</button>
    <h2>AgentCraft · Manage team</h2>
    {!api && <p>{ref.kind==="loading"?"Connecting…":"Session editor access required."}</p>}
    {action.error && <p role="alert">{action.error}</p>}
    {api && <button disabled={action.pending} onClick={()=>run(c=>api.status({},c))}>Refresh status and results</button>}
    {api && view && <fieldset disabled={action.pending} style={{border:0,padding:0}}>
      <p>{view.warning} Files are shared. Creating a team disables Home and Project skills in this session until changed in Settings.</p>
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
      <button disabled={!chosen.length} onClick={create}>Create or add selected roles</button>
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
            <button disabled={!!m.problem || !task.trim()} onClick={()=>run(c=>api.send({
              text:task,agentInstanceId:m.agentInstanceId,requestId:crypto.randomUUID()},c))}>Send task</button>{" "}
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
  self.contribute(SessionParts,[{slot:"header",part:teamPlugin.id("header"),component:Header}]);
});
