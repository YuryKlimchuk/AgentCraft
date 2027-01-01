import { decode } from "./state.ts";
import {
  type Context, type SessionId, type PiRoamPrincipal, until, uuidv7, withTicks,
  withAbortSignal, checkValue
} from "@earendil-works/pi-roam/v1";
import { conversationId, conversationKey, ConversationKey, ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { SkillsKind } from "@earendil-works/pi-roam/v1/prompt";
import {
  defineDoc, defineTask, type Agent, type DocumentReader, type SubmissionId, type TaskId
} from "@earendil-works/pi-roam/v1/worker";
import type {
  HeldThing, Holding, KnownSettings, OpenHarness, SessionSettings
} from "@earendil-works/pi-roam/v1/worker/harness";
import { active, member, ensure, resolve, unique, warning, type Instance, type Team,
  type Effective, type Definition } from "./domain.ts";
import { teamPlugin } from "./plugin.ts";
import { override, type Override } from "./schema.ts";

export const ownerTask=defineTask<null,{phase:"own"},null>({
  name:teamPlugin.id("owner"),version:1,initial:()=>({phase:"own"}),
  phases:{own:(_,rt,c)=>rt.commit(()=>({status:"terminal",outcome:{status:"completed",result:null}}),c)},
  abort:(_,rt,c)=>rt.commit(()=>({status:"terminal",outcome:{status:"aborted"}}),c)
});

// A single document and one worker per session serialize the reservation and owner.
export const store=defineDoc<{json:string}>({
  kind:teamPlugin.id("bindings"),scope:"session",version:1,
  initial:()=>({json:"null"}),checkpointWhen:()=>true
});
// The session document is the authority for resuming a task. Never persist sign-in IDs.
export type Assignment={person:Extract<PiRoamPrincipal,{kind:"person"}>;project:string;task:string};
export const assignment=defineDoc<{current:Assignment|null}>({
  kind:teamPlugin.id("execution-owner"),scope:"session",version:1,
  initial:()=>({current:null}),checkpointWhen:()=>true
});
type IssueAccess={id:string;session:string;main:string;project:string;owner:string;version:string};
export const issueAccess=defineDoc<{current:IssueAccess|null}>({
  kind:teamPlugin.id("issue-read-access"),scope:"session",version:1,
  initial:()=>({current:null}),checkpointWhen:()=>true
});
type SourceEvent={at:number;event:"share"|"clear";repository:string;numbers:number[]};
export const changeDoc=defineDoc<{json:string;ledger:string;history:string}>({
  kind:teamPlugin.id("github-action"),scope:"session",version:1,
  initial:()=>({json:"null",ledger:"{}",history:"[]"}),checkpointWhen:()=>true
});
export const issueSelection=defineDoc<{json:string;history?:SourceEvent[]}>({
  kind:teamPlugin.id("issue-selection"),scope:"session",version:1,
  initial:()=>({json:"null"}),checkpointWhen:()=>true
});
export const draft=defineDoc<{json:string}>({
  kind:teamPlugin.id("draft"),scope:"session",version:1,
  initial:()=>({json:"null"}),checkpointWhen:()=>true
});
export const advice=defineDoc<{json:string}>({
  kind:teamPlugin.id("suggestion"),scope:"session",version:1,
  initial:()=>({json:"null"}),checkpointWhen:()=>true
});
export const backup=defineDoc<{json:string}>({
  kind:teamPlugin.id("bindings-backup"),scope:"session",version:1,
  initial:()=>({json:"null"}),checkpointWhen:()=>true
});
export async function readTeam(reader:DocumentReader,c:Context,session:string,roles:Definition[]):Promise<Team|null>{
  return decode((await reader.snapshot(store,c))?.json??"null",session,roles);
}
type State=SessionSettings|null|undefined;

export function native(held:Holding|null|undefined,session:SessionId){
  const nearest=held?.things.get(SkillsKind.name)?.at(-1) as HeldThing<typeof SkillsKind>|undefined;
  // Roam holds inherited things at the session address too. Only depth zero lives here.
  const local=nearest?.workspace===session && nearest.depth===0;
  const read=withTicks(nearest?.ref,"read");
  return {local,user:read?.user.value,project:read?.project.value,disabled:local && read?.user.value===false && read.project.value===false};
}
function modelOf(config:Effective){
  const model={provider:config.provider,model:config.model,thinking:config.thinking};
  ensure(!checkValue(ModelChoice,model),"Invalid provider, model or thinking");
  return model as ModelChoice;
}
export function matches(agent:Agent,config:Effective){
  const names=agent.tools.map(t=>t.name);
  return agent.model?.provider===config.provider && agent.model.modelId===config.model &&
    agent.thinkingLevel===config.thinking && config.tools.every(t=>names.includes(t)) &&
    names.every(t=>config.tools.includes(t) || (config.tools.length>0 && t==="codemode")) &&
    agent.callable.every(({name})=>config.tools.includes(name) || (config.tools.length>0 &&
      ["pi__subagents__tools__send","pi__subagents__tools__answer","pi__subagents__tools__list"].includes(name)));
}
function keyOf(m:Instance){return m.conversationId as ConversationKey}
function checkState(s:State):asserts s is KnownSettings{
  ensure(s?.known && !s.ended,"Session not available");
}
export function trusted(team:Team|null,session:SessionId,key:ConversationKey,roles:Definition[],
  s:State,held:Holding|null|undefined){
  const binding=active(team,session,key,roles);
  if(!binding || !team || !s?.known || s.ended || key===s.main || !native(held,session).disabled) return;
  const row=s.conversations.get(key);
  const c=binding.agent.config;
  const location=row?.location??s.location;
  if(!row || row.archived || !row.tools || row.tools.length!==c.tools.length ||
    !c.tools.every(t=>row.tools?.includes(t)) || row.model?.provider!==c.provider ||
    row.model.model!==c.model || row.model.thinking!==c.thinking ||
    location?.machine!==team.machine || location.folder!==team.folder) return;
  return binding;
}

type Outcome={roleId:string;agentInstanceId?:string;state:string;problem?:string};
type Waiting<T>=Parameters<typeof until<T>>[0];
export function manager(session:SessionId,roles:Definition[],settings:Waiting<State>,
  harness:Waiting<OpenHarness|undefined>,held:Waiting<Holding|null|undefined>){
  async function access(parent:Context,modelSettings?:(project:string)=>import("./schema.ts").ModelMap){
    // The worker serializes mutations. Each member gets a fresh deadline.
    let c=withAbortSignal(AbortSignal.timeout(20000),parent);
    const open=await until(harness,v=>!!v,c);
    ensure(open && !open.closing,"Worker unavailable");
    await open.ready(c);
    checkState(settings.value);
    const durable=open.durable;
    const state=()=>{const s=settings.value;checkState(s);return s};
    const read=()=>readTeam(durable,c,session,roles);
    const migrate=async (doc:{json:string},save:()=>Promise<{json:string}>)=>{
      const team=decode(doc.json,session,roles);
      if(team?.schemaVersion===1){
        const copy=await save();
        ensure(copy.json==="null" || copy.json===doc.json,"Conflicting migration backup");
        copy.json=doc.json;
        team.schemaVersion=2;
      }
      return team;
    };
    const update=async (m:Instance,fields:Partial<Instance>,action=fields.phase??(fields.submission?"submitted":"reserved"))=>{
      await durable.commit(async tx=>{
        const doc=await tx.doc(store);
        const team=await migrate(doc,()=>tx.doc(backup));
        const target=member(team,session,m.conversationId);
        ensure(target && target.agentInstanceId===m.agentInstanceId,"Stale instance");
        fields.history=[...(target.history??[]),{action,at:Date.now()}].slice(-32);
        Object.assign(target,fields);
        doc.json=JSON.stringify(team);
      },c);
      Object.assign(m,fields);
    };
    const conversation=async (m:Instance)=>{
      const child=await durable.conversation(conversationId(keyOf(m)),c);
      ensure(child,"Missing owned conversation");
      const record=await durable.commit(tx=>tx.conversation(child.id),c);
      ensure(record?.owner?.taskId===m.owner,"Owner mismatch");
      return child;
    };
    async function verify(team:Team,m:Instance){
      ensure(trusted(team,session,keyOf(m),roles,state(),held.value),"Binding or settings changed. Archive and recreate.");
      const location=await open!.location(keyOf(m),c);
      ensure(location?.machine===team.machine && location.folder===team.folder,"Working folder changed");
      const child=await conversation(m);
      const agent=await child.agent(c);
      ensure(matches(agent,m.config),"Effective model, thinking or tool grants differ");
      return child;
    }
    async function retire(m:Instance){
      if(m.phase==="archived") return;

      const key=keyOf(m);
      const owned=await conversation(m);
      await reconcile(m,true);
      await update(m,{phase:"closing"});
      await owned.abort(c);
      const row=state().conversations.get(key);
      if(row?.name && !row.archived){
        const archive=withTicks(open!.objects?.agent,"archive");
        ensure(archive,"Archive permission unavailable");
        await archive.archiveAgent({conversation:key,archived:true},c);
        await until(settings,s=>!!s?.known && !!s.conversations.get(key)?.archived,c);
      }
      if(await durable.getTask(m.owner as TaskId,c)) await durable.abortTask(m.owner as TaskId,c);
      await update(m,{phase:"archived"});
    }
    // Status projects the native outcome without modifying the session document.
    async function reconcile(m:Instance,persist=false){
      const last=m.deliveries?.at(-1);
      if(!last || last.submission!==null) return;
      const found=await durable.commit(tx=>tx.submissionByRequest(conversationId(keyOf(m)),
        m.agentInstanceId+"-"+last.key),c).catch(()=>{throw Error("Submission lookup unavailable. Refresh before retrying.")});
      if(!found) return last.key;
      last.submission=found.id;
      const fields={request:last.key,submission:found.id,deliveries:m.deliveries};
      if(persist) await update(m,fields);
      else Object.assign(m,fields);
    }
    async function register(role:Definition,config:Effective){
      const s=state();
      const spawn=withTicks(open!.objects?.agent,"spawn");
      ensure(spawn && s.location,"Missing spawn permission or working folder");
      const location=s.location;
      const model=modelOf(config);
      const agentInstanceId=uuidv7(),teamId=uuidv7();
      const m=await durable.commit(async tx=>{
        const doc=await tx.doc(store);
        let team=await migrate(doc,()=>tx.doc(backup));
        if(!team || team.members.every(x=>x.phase==="archived"))
          team={schemaVersion:2,teamId,sessionId:session,machine:location.machine,folder:location.folder,members:[]};
        ensure(team.sessionId===session && team.folder===location.folder && team.machine===location.machine,
          "Session location changed. Archive the team first.");
        ensure(!team.members.some(x=>x.roleId===role.id && x.phase!=="archived"),"Role already reserved");
        const taskId=await tx.createTask(ownerTask,null,{ownership:{kind:"conversation"},
          conversationId:conversationId(s.main),background:true});
        const raw=await tx.createConversation({ownership:{kind:"task",taskId}});
        const item:Instance={sessionId:session,agentInstanceId,roleId:role.id,teamId:team.teamId,
          conversationId:conversationKey(raw.id),owner:taskId,revision:role.revision,
          phase:"pending",history:[{action:"pending",at:Date.now()}],config,submission:null,request:null};
        team.members.push(item);
        doc.json=JSON.stringify(team);
        return item;
      },c);
      try{
        const key=keyOf(m);
        await spawn.addAgent({conversation:key,name:role.displayName+" · "+agentInstanceId.slice(-8),
          model,tools:config.tools},c);
        await until(settings,v=>!!v?.known && !!v.conversations.get(key)?.name,c);
        await open!.ready(c);
        const team=await read();
        ensure(team,"Reservation missing");
        const pending=member(team,session,key);
        ensure(pending,"Reservation missing");
        pending.phase="ready";
        await verify(team,pending);
        await update(m,{phase:"ready"});
      }catch(error){
        await retire(m);
        throw error;
      }
    }
    async function status(outcomes:Outcome[]=[],measure?:number){
      c=withAbortSignal(AbortSignal.timeout(20000),parent);
      let team,problem;
      try{team=await read()}catch(e){problem="Bindings unavailable. Preserve the document for review. "+String(e)}
      const members=[];
      for(const m of team?.members??[]){
        c=withAbortSignal(AbortSignal.timeout(20000),parent);
        let problem:string|undefined,actual,result,run,retryKey,usage;
        if(team && m.phase!=="archived"){
          try{
            const child=await conversation(m);
            retryKey=await reconcile(m);
            if(retryKey) problem="Delivery uncertain. Retry the original text with the same key.";
            ensure(m.phase==="ready","Interrupted registration or archive. Retry archive before creating.");
            const a=await child.agent(c);
            actual={model:a.model,thinking:a.thinkingLevel,tools:a.tools.map(t=>t.name),
              callable:a.callable.map(t=>t.name),location:await open!.location(keyOf(m),c)};
            ensure(trusted(team,session,keyOf(m),roles,state(),held.value),"Binding or settings changed.");
            ensure(actual.location?.machine===team.machine && actual.location.folder===team.folder,"Working folder changed");
            ensure(matches(a,m.config),"Effective model, thinking or tool grants differ");
          }catch(e){ problem=String(e)+" Check ownership and settings, then retry archive."; }
        }
        try{
          if(m.submission!==null){
            const sub=await durable.submission(m.submission as SubmissionId,c);
            const rec=await sub?.status(c);
            run=rec?.status??"missing";
            if(rec?.status==="done" && rec.answer!==undefined){
              const entry=await durable.commit(tx=>tx.entry(rec.answer!),c);
              if(measure===m.submission && rec.type==="input"){
                // Restrict accounting to this input. A concurrent input makes
                // attribution ambiguous. Never substitute session counters.
                try{
                  const page=await (await conversation(m)).entries({minEntryId:rec.entry,maxEntryId:rec.answer},256,undefined,c);
                  const messages=page.items.flatMap(row=>row.model??[]);
                  const replies=messages.filter(msg=>msg.role==="assistant");
                  if(!page.next && replies.length && messages.filter(msg=>msg.role==="user").length===1){
                    const tokens=replies.reduce((n,msg)=>n+msg.usage.totalTokens,0);
                    const cost=replies.reduce((n,msg)=>n+msg.usage.cost.total,0);
                    usage={turns:replies.length,tools:messages.filter(msg=>msg.role==="toolResult").length,
                      tokens:tokens>0?tokens:null,cost:cost>0 || replies.every(msg=>msg.usage.cost.totalFromProvider)?cost:null};
                  }
                }catch{/* Accounting must never retry execution. */}
              }
              const msg=entry?.model?.[0];
              if(msg?.role==="assistant") result=msg.content.flatMap(p=>p.type==="text"?[p.text]:[]).join("");
            }else if(rec?.status==="unanswered") result=rec.reason;
          }
        }catch(e){problem??="Result unavailable: "+String(e)}
        members.push({...m,usage,deliveries:undefined,retryKey,actual,problem,run,result});
      }
      const proposal=JSON.parse((await durable.snapshot(draft,c))?.json??"null");
      return JSON.stringify({bindingsVersion:team?.schemaVersion,proposal:proposal?.goal?proposal:undefined,outcomes,problem,sessionId:session,teamId:team?.teamId,native:native(held.value,session),
        baseline:state().model,roles:roles.map(r=>({id:r.id,displayName:r.displayName,description:r.description,version:r.version,
          notes:Object.fromEntries(r.catalog.map(s=>[s.id,s.description])),skills:r.catalog.map(s=>s.id),settings:r.settings})),members,warning});
    }
    function project(){
      const info=held.value?.here.info.value;
      ensure(info?.present && info.workspace===session && info.parent,"Missing project workspace");
      return info.parent;
    }
    type Selection={roleId:string;override?:Override}[];
    async function plan(selected:Selection,expected?:string){
      const current=await read();
      ensure(expected===undefined || expected===(current?.teamId??""),"Team changed. Refresh status.");
      ensure(state().location && withTicks(open!.objects?.agent,"spawn"),"Missing spawn permission or working folder");
      if(current?.members.some(m=>m.phase!=="archived"))
        ensure(current.machine===state().location?.machine && current.folder===state().location?.folder,"Session location changed");

      ensure(selected.length,"Choose at least one role");
      unique(selected.map(x=>x.roleId),"role");
      const baseline=state().model;
      ensure(baseline,"Choose a session model first");
      const models=modelSettings?.(project())??{};
      return selected.map(item=>{
        const role=roles.find(r=>r.id===item.roleId);
        ensure(role,"Unknown role");
        const config=resolve(role,baseline,override({...models[role.id],...item.override}));
        modelOf(config);
        const prior=current?.members.find(m=>m.roleId===role.id && m.phase!=="archived");
        return {role,config,prior};
      });
    }
    function compatible(prior:Instance,role:Definition,config:Effective){
      return prior.phase==="ready" && prior.revision===role.revision && JSON.stringify(config)===JSON.stringify(prior.config);
    }
    return {
      async chat(){
        const team=await read();
        return {main:state().main,native:native(held.value,session),
          members:team?.members.filter(m=>m.phase!=="archived").map(m=>m.agentInstanceId)??[],
          proposal:JSON.parse((await durable.snapshot(draft,c))?.json??"null"),
          suggestion:JSON.parse((await durable.snapshot(advice,c))?.json??"null")};
      },
      async issueChange(){
        const doc=await durable.snapshot(changeDoc,c);
        return {intent:JSON.parse(doc?.json??"null") as (import("./actions.ts").Intent & {url?:string})|null,
          ledger:JSON.parse(doc?.ledger??"{}") as import("./github.ts").Ledger};
      },
      async stageMilestone(intent:import("./actions.ts").Intent){
        await durable.commit(async tx=>{
          const doc=await tx.doc(changeDoc);
          ensure(doc.json==="null","Review the existing request first");
          doc.json=JSON.stringify(intent);
        },c);
      },
      async recordChange(id:string,ledger:import("./github.ts").Ledger,url?:string){
        await durable.commit(async tx=>{
          const doc=await tx.doc(changeDoc);
          const intent=JSON.parse(doc.json);
          ensure(intent?.id===id,"GitHub request changed");
          doc.ledger=JSON.stringify(ledger);
          const event={at:Date.now(),id,owner:intent.owner,project:intent.project,repository:intent.repository,
            task:intent.task,milestone:intent.milestone?.at,operation:intent.change.operation,number:intent.change.number,url,state:url===undefined?"checkpoint":url?"confirmed":"dismissed"};
          doc.history=JSON.stringify([...JSON.parse(doc.history),event].slice(-256));
          if(url!==undefined) doc.json=JSON.stringify(url?{...intent,url}:null);
        },c);
      },
      async readAccess(){
        return (await durable.snapshot(issueAccess,c))?.current;
      },
      async setReadAccess(grant:{owner:string;version:string}|null){
        const current=grant?{...grant,id:uuidv7(),project:project(),session,main:state().main}:null;
        await durable.commit(async tx=>{(await tx.doc(issueAccess)).current=current},c);
      },
      async selectedIssues(){
        return JSON.parse((await durable.snapshot(issueSelection,c))?.json??"null") as
          {owner:string;project:string;version:string;selection:import("./sources.ts").Selection}|null;
      },
      async shareIssues(value:{project:string;owner:string;version:string;at:number;selection:import("./sources.ts").Selection}|null){
        await durable.commit(async tx=>{
          const doc=await tx.doc(issueSelection);
          const prior=JSON.parse(doc.json);
          const selection:import("./sources.ts").Selection|undefined=value?.selection??prior?.selection;
          if(selection){
            const entry:SourceEvent={event:value?"share":"clear",at:value?.at??Date.now(),
              repository:selection.repository,numbers:selection.issues.map(x=>x.number)};
            doc.history=[...(doc.history??[]),entry].slice(-32);
          }
          doc.json=JSON.stringify(value);
        },c);
      },
      async dismiss(id:string){
        await durable.commit(async tx=>{
          const doc=await tx.doc(draft);
          ensure(id && JSON.parse(doc.json)?.id===id,"Draft changed");
          doc.json="null";
        },c);
      },
      location(){return state().location?.folder??""},
      async validateStart(selected:Selection,expected:string){
        ensure(native(held.value,session).disabled,"Disable both Skills switches first");
        await plan(selected,expected);
      },
      async assign(person:PiRoamPrincipal,project:string,task:string){
        ensure(person.kind==="person","Person required");
        await durable.commit(async tx=>{
          (await tx.doc(assignment)).current={project,task,person:{kind:"person",person:person.person,name:person.name}};
        },c);
      },
      async consult(key:string,text:string,person:PiRoamPrincipal){
        ensure(person.kind==="person","Owner required");
        const main=state().main;
        const requestId="agentcraft-decision-"+key;
        const previous=await durable.commit(tx=>tx.submissionByRequest(conversationId(main),requestId),c);
        const id=previous?.id??await open!.submit(main,{requestId,text,
          author:{kind:"person",person:person.person,name:person.name}},c);
        const submission=await durable.submission(id,c);
        ensure(submission,"Missing main decision submission");
        const result=await submission.status(c);
        if(result.status==="unanswered") return "";
        if(result.status!=="done") return undefined;
        ensure(result?.status==="done" && result.answer && state().main===main,"Main decision unavailable");
        const entry=await durable.commit(tx=>tx.entry(result.answer!),c);
        const msg=entry?.model?.[0];
        ensure(msg?.role==="assistant","Missing main response");
        return msg.content.flatMap(part=>part.type==="text"?[part.text]:[]).join("");
      },
      project,
      async folder(){
        const team=await read();
        ensure(team && team.folder===state().location?.folder,"Missing working folder");
        return team.folder;
      },
      status,
      async applyModels(bindings:import("./execution.ts").Binding[]){
        const team=await read();
        ensure(team && team.members.filter(m=>m.phase!=="archived").length===bindings.length,"Team changed");
        const choices=modelSettings?.(project())??{};
        const configure=withTicks(open!.objects?.agent,"configure");
        const pending=[];
        for(const b of bindings){
          const m=member(team,session,b.conversationId);
          ensure(m && b.sessionId===session && m.agentInstanceId===b.agentInstanceId && m.teamId===b.teamId &&
            m.revision===b.revision && m.roleId===b.roleId && m.phase==="ready","Stale model binding");
          const baseline=state().model;
          const role=roles.find(r=>r.id===m.roleId);
          ensure(role && baseline,"Missing role or session model");
          const choice=choices[m.roleId]??modelOf(resolve(role,baseline));
          const config={...m.config,...choice};
          const model=modelOf(config);
          if(JSON.stringify(model)===JSON.stringify(modelOf(m.config))) continue;
          ensure(configure,"Missing model configuration permission");
          ensure(!await reconcile(m),"Delivery uncertain");
          if(m.submission!==null){
            const sub=await durable.submission(m.submission as SubmissionId,c);
            const rec=await sub?.status(c);
            ensure(rec?.status==="done" || rec?.status==="unanswered","Submission still active or missing");
          }
          await conversation(m);
          ensure(trusted(team,session,keyOf(m),roles,state(),held.value),"Binding changed");
          pending.push({m,config,model});
        }
        for(const {m,config,model} of pending){
          c=withAbortSignal(AbortSignal.timeout(20000),parent);
          const conversation=keyOf(m);
          await configure!.setModel({conversation,model},c);
          await until(settings,v=>{
            const selected=v?.known && v.conversations.get(conversation)?.model;
            return !!selected && selected.provider===model.provider && selected.model===model.model && selected.thinking===model.thinking;
          },c);
          await open!.ready(c);
          await update(m,{config},"model-changed");
          await verify(team,m);
        }
      },
      async preflight(selected:Selection,expected?:string){
        const planned=await plan(selected,expected);
        for(const {prior,role,config} of planned)
          ensure(!prior || compatible(prior,role,config),"Archive the conflicting instance before creating.");
        return JSON.stringify(native(held.value,session));
      },
      async create(selected:Selection,expected?:string){
        const planned=await plan(selected,expected);
        await until(held,v=>native(v,session).disabled,withAbortSignal(AbortSignal.timeout(3000),c))
          .catch(()=>{throw Error("Session skill switches unavailable")});
        ensure(native(held.value,session).disabled,"Disable Home and Project skills in this session first");
        const outcomes:Outcome[]=[];
        for(const {role,config,prior} of planned){
          const roleId=role.id;
          if(parent.abortSignal?.aborted){outcomes.push({roleId,state:"unprocessed"});continue}
          c=withAbortSignal(AbortSignal.timeout(20000),parent);
          try{
            if(prior){
              if(!compatible(prior,role,config)){
                outcomes.push({roleId,state:"blocked",problem:"Archive and recreate this instance."});
                continue;
              }
              await verify((await read())!,prior);
            }else await register(role,config);
            outcomes.push({roleId,state:prior?"reused":"created"});
          }catch(e){outcomes.push({roleId,state:"error",problem:String(e)})}
          finally{c=parent}
        }
        return status(outcomes);
      },
      async send(id:string,text:string,requestId:string,person:Extract<PiRoamPrincipal,{kind:"person"}>){
        const team=await read();
        const m=team?.members.find(x=>x.agentInstanceId===id);
        ensure(m && team,"Unknown instance");
        await verify(team,m);
        ensure(requestId.trim() && requestId.length<=128 && text.trim(),"Invalid delivery");
        const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text))),
          b=>b.toString(16).padStart(2,"0")).join("");
        const deliveries=m.deliveries??[];
        const known=deliveries.find(d=>d.key===requestId);
        ensure(!known || known.digest===digest,"Request ID reused with different text");
        const pending=await reconcile(m,true);
        if(known && known.submission!==null) return status();
        ensure(!pending || pending===requestId,"Unresolved delivery. Retry the original request.");

        if(m.submission!==null){
          const prev=await durable.submission(m.submission as SubmissionId,c);
          const prior=await prev?.status(c);
          ensure(prior && (prior.status==="done" || prior.status==="unanswered"),"Previous run still active or missing");
        }
        if(!known){
          // Native request IDs remain authoritative after the hot window rotates.
          const prior=await durable.commit(tx=>tx.submissionByRequest(conversationId(keyOf(m)),
            m.agentInstanceId+"-"+requestId),c);
          ensure(!prior,"Retired request ID. Inspect the original submission.");
          if(deliveries.length>=64) deliveries.splice(0,deliveries.length-63);
          deliveries.push({key:requestId,digest,submission:null});
          await update(m,{deliveries});
        }
        const submission=await open!.submit(keyOf(m),{text,requestId:m.agentInstanceId+"-"+requestId,
          author:{kind:"person",person:person.person,name:person.name}},c);
        deliveries.at(-1)!.submission=submission;
        await update(m,{submission,request:requestId,deliveries});
        return status();
      },
      async control(action:"stop"|"archive",target:{scope:"team"|"instance";teamId:string;agentInstanceId?:string}){
        const team=await read();
        ensure(team && target.teamId===team.teamId,"Stale team. Refresh.");
        const id=target.agentInstanceId;
        ensure(action==="stop" || action==="archive","Invalid action");
        ensure(target.scope==="team" ? id===undefined : target.scope==="instance" && id?.trim(),"Invalid scope");
        const targets=team.members.filter(m=>target.scope==="team" || m.agentInstanceId===id);
        ensure(targets.length,"Unknown instance");
        const outcomes:Outcome[]=[];
        for(const m of targets){
          if(m.phase==="archived") continue;
          const ref={roleId:m.roleId,agentInstanceId:m.agentInstanceId};
          c=withAbortSignal(AbortSignal.timeout(20000),parent);
          try{
            if(action==="archive") await retire(m);
            else {
              await (await conversation(m)).abort(c);
              await update(m,{},"stopped");
            }
            outcomes.push({...ref,state:action==="stop"?"stopped":"archived"});
          }catch(e){outcomes.push({...ref,state:"error",problem:String(e)})}
          finally{c=parent}
        }
        return status(outcomes);
      }
    };
  }
  return {access};
}
