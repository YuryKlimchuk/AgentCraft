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
export async function readTeam(reader:DocumentReader,c:Context):Promise<Team|null>{
  return JSON.parse((await reader.snapshot(store,c))?.json??"null");
}
type State=SessionSettings|null|undefined;

export function native(held:Holding|null|undefined,session:SessionId){
  const nearest=held?.things.get(SkillsKind.name)?.at(-1) as HeldThing<typeof SkillsKind>|undefined;
  const local=nearest?.workspace===session;
  const read=withTicks(nearest?.ref,"read");
  return {local,disabled:local && read?.user.value===false && read.project.value===false};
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
    names.every(t=>t==="codemode" || config.tools.includes(t));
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

type Waiting<T>=Parameters<typeof until<T>>[0];
export function manager(session:SessionId,roles:Definition[],settings:Waiting<State>,
  harness:Waiting<OpenHarness|undefined>,held:Waiting<Holding|null|undefined>){
  async function access(parent:Context){
    const c=withAbortSignal(AbortSignal.timeout(20000),parent);
    const open=await until(harness,v=>!!v,c);
    ensure(open && !open.closing,"Worker unavailable");
    await open.ready(c);
    checkState(settings.value);
    const durable=open.durable;
    const state=()=>{const s=settings.value;checkState(s);return s};
    const read=async ()=>{
      const team=await readTeam(durable,c);
      ensure(!team || team.sessionId===session,"Wrong session");
      return team;
    };
    const update=async (m:Instance,fields:Partial<Instance>)=>{
      await durable.commit(async tx=>{
        const doc=await tx.doc(store);
        const team:Team=JSON.parse(doc.json);
        const target=member(team,session,m.conversationId);
        ensure(target && target.agentInstanceId===m.agentInstanceId,"Stale instance");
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
      await update(m,{phase:"closing"});
      const key=keyOf(m);
      const child=await durable.conversation(conversationId(key),c);
      if(child) await (await conversation(m)).abort(c);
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
    // A previous worker may have died between the Durable commit and addAgent.
    // Revoke and retire an interrupted reservation before permitting a retry.
    const previous=await read();
    for(const m of previous?.members??[]){
      if(m.phase==="pending" || m.phase==="closing") await retire(m);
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
        let team:Team|null=JSON.parse(doc.json);
        if(!team || team.members.every(x=>x.phase==="archived"))
          team={teamId,sessionId:session,machine:location.machine,folder:location.folder,members:[]};
        ensure(team.sessionId===session && team.folder===location.folder && team.machine===location.machine,
          "Session location changed. Archive the team first.");
        ensure(!team.members.some(x=>x.roleId===role.id && x.phase!=="archived"),"Role already reserved");
        const taskId=await tx.createTask(ownerTask,null,{ownership:{kind:"conversation"},
          conversationId:conversationId(s.main),background:true});
        const raw=await tx.createConversation({ownership:{kind:"task",taskId}});
        const item:Instance={sessionId:session,agentInstanceId,roleId:role.id,teamId:team.teamId,
          conversationId:conversationKey(raw.id),owner:taskId,revision:role.revision,
          phase:"pending",config,submission:null,request:null};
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
    async function status(){
      const team=await read();
      const members=[];
      for(const m of team?.members??[]){
        let problem:string|undefined,actual,result,run;
        if(team && m.phase!=="archived"){
          try{
            const child=await conversation(m);
            const a=await child.agent(c);
            actual={model:a.model,thinking:a.thinkingLevel,tools:a.tools.map(t=>t.name),
              callable:a.callable.map(t=>t.name),location:await open!.location(keyOf(m),c)};
            await verify(team,m);
          }catch(e){ problem=String(e); }
        }
        if(m.submission!==null){
          const sub=await durable.submission(m.submission as SubmissionId,c);
          const rec=await sub?.status(c);
          run=rec?.status??"missing";
          if(rec?.status==="done" && rec.answer!==undefined){
            const entry=await durable.commit(tx=>tx.entry(rec.answer!),c);
            const msg=entry?.model?.[0];
            if(msg?.role==="assistant") result=msg.content.flatMap(p=>p.type==="text"?[p.text]:[]).join("");
          }else if(rec?.status==="unanswered") result=rec.reason;
        }
        members.push({...m,actual,problem,run,result});
      }
      return JSON.stringify({sessionId:session,teamId:team?.teamId,native:native(held.value,session),
        roles:roles.map(r=>({id:r.id,displayName:r.displayName,description:r.description,version:r.version,
          skills:r.catalog.map(s=>s.id),settings:r.settings})),members,warning});
    }
    return {
      status,
      async create(selected:{roleId:string;override?:Override}[]){
        ensure(selected.length,"Choose at least one role");
        unique(selected.map(x=>x.roleId),"role");
        const baseline=state().model;
        ensure(baseline,"Choose a session model first");
        const planned=selected.map(item=>{
          const role=roles.find(r=>r.id===item.roleId);
          ensure(role,"Unknown role");
          const config=resolve(role,baseline,override(item.override??{}));
          modelOf(config);
          return {role,config};
        });
        await until(held,v=>native(v,session).disabled,withAbortSignal(AbortSignal.timeout(3000),c))
          .catch(()=>{throw Error("Session skill switches unavailable")});
        ensure(native(held.value,session).disabled,"Disable Home and Project skills in this session first");
        for(const {role,config} of planned){
          const team=await read();
          const prior=team?.members.find(m=>m.roleId===role.id && m.phase!=="archived");
          if(prior && team){
            ensure(prior.revision===role.revision && JSON.stringify(config)===JSON.stringify(prior.config),
              "Profile changed. Archive the existing instance and create a fresh one.");
            await verify(team,prior);
          }else await register(role,config);
        }
        return status();
      },
      async send(id:string,text:string,requestId:string,person:Extract<PiRoamPrincipal,{kind:"person"}>){
        const team=await read();
        const m=team?.members.find(x=>x.agentInstanceId===id);
        ensure(m && team,"Unknown instance");
        await verify(team,m);
        if(m.request===requestId) return status();
        if(m.submission!==null){
          const prev=await durable.submission(m.submission as SubmissionId,c);
          const prior=await prev?.status(c);
          ensure(prior && (prior.status==="done" || prior.status==="unanswered"),"Previous run still active or missing");
        }
        const submission=await open!.submit(keyOf(m),{text,requestId:m.agentInstanceId+"-"+requestId,
          author:{kind:"person",person:person.person,name:person.name}},c);
        await update(m,{submission,request:requestId});
        return status();
      },
      async control(action:"stop"|"archive",id?:string){
        const team=await read();
        const targets=team?.members.filter(m=>!id || m.agentInstanceId===id)??[];
        ensure(!id || targets.length,"Unknown instance");
        for(const m of targets){
          if(m.phase==="archived") continue;
          if(action==="archive") await retire(m);
          else await (await conversation(m)).abort(c);
        }
        return status();
      }
    };
  }
  return {access};
}
