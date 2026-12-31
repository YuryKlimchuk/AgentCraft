// One installed package through the full lifecycle, using only scripted responses.
import { SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  BACKGROUND_CONTEXT, awaitWithContext, until, withAbortSignal, withTicks, type FolderPath
} from "@earendil-works/pi-roam/v1";
import { ThisDevice, type MachineId } from "@earendil-works/pi-roam/v1/environments";
import { conversationId, conversationKey, type ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { OneThing, Things, makeThing } from "@earendil-works/pi-roam/v1/server";
import { InstructionsKind, SkillsKind } from "@earendil-works/pi-roam/v1/prompt";
import {
  builtInPlugin, owner, TEST_MODEL_PROVIDER, testHarness, testServer, type TestHarness
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage as reply, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { packTeam } from "../package-team.ts";
import { Management } from "../team/plugin.ts";
import { ownerTask,store } from "../team/roam.ts";
import { loader,resolve,type Instance,type Team } from "../team/domain.ts";
import type { SubmissionId } from "@earendil-works/pi-roam/v1/worker";
import type { Override } from "../team/schema.ts";
type View={teamId:string;outcomes:{state:string;problem?:string}[];roles:{id:string;skills:string[]}[];members:(Instance & {result?:string;problem?:string;
  actual:{location:{folder:string};thinking:string;model:{modelId:string}}})[]};
type Step=Parameters<TestHarness["respond"]>[0][number];
const answer=(text:string)=>reply([fauxText(text)]);
const call=(name:string,args:Record<string,string>)=>reply([fauxToolCall(name,args)],{stopReason:"toolUse"});

test("Team Management on a disposable installed worker",async t=>{
  const ctx=withAbortSignal(AbortSignal.timeout(120000),BACKGROUND_CONTEXT);
  const tmp=mkdtempSync(join(tmpdir(),"ac-team-server-"));
  const close:Array<()=>Promise<void>>=[];
  t.after(async()=>{
    try{for(const fn of close.reverse()) await fn()}
    finally{rmSync(tmp,{recursive:true,force:true})}
  });
  const folder=mkdirSync(join(tmp,"shared"),{recursive:true}) as FolderPath;
  const dir=join(tmp,"package");
  const roles=packTeam(dir);
  let server=await testServer({plugins:[TEST_MODEL_PROVIDER]},ctx);
  close.push(()=>server.close(BACKGROUND_CONTEXT));
  const installed=join(server.userRoot,"agentcraft-team");
  cpSync(dir,installed,{recursive:true,force:false,errorOnExist:true});
  rmSync(dir,{recursive:true});
  const result=await server.apply(ctx);
  assert.equal(result.stopped,undefined);
  for(const step of result.steps) for(const host of step.hosts){
    assert.notEqual(host.kind,"failed");
    if(host.kind==="reloaded") assert.deepEqual(host.report.failed,[]);
  }
  server=await server.restart(ctx);
  const machine=await server.host.root(async c=>{
    const ref=await c.get(OneThing,{kind:ThisDevice.name});
    return await until(ref.thing,id=>id!=="",c) as MachineId;
  },ctx);
  const options={plugins:[installed,...["environments","subagents","tools","mentions","prompt"].map(builtInPlugin)],
    settings:"agent thing" as const,location:{machine,folder}};
  const h=await testHarness(server,options,ctx);
  close.push(()=>h.close(BACKGROUND_CONTEXT));
  const by=await owner(server,ctx);
  const byPerson={kind:"person" as const,person:by.person};
  const marker="WORKSPACE-AC-671";
  const made=await server.host.root(async c=>{
    const things=await c.get(Things,{});
    return [await makeThing(things,InstructionsKind,{workspace:h.workspace,name:"Shared fixture",
      input:{text:marker},by:byPerson},c),await makeThing(things,SkillsKind,{workspace:h.workspace,name:"Skills",
      input:{user:false,project:false},by:byPerson},c)];
  },ctx);
  for(const thing of made) await h.held(thing.thing,()=>true,ctx);
  await h.restart(ctx);
  const priority=["analyst","developer"].map(id=>roles.find(r=>r.id===id)!);
  const selected=priority.map(r=>({roleId:r.id,override:{skills:r.catalog.slice(0,-1).map(s=>s.id)}}));
  let generation="";
  function invoke(op:"status"|"create"|"stop"|"archive"|"send",id="",text="",change?:Override,
    target=h):Promise<View>{
    return target.host.root(async c=>{
      const api=withTicks(await c.get(Management,{session:target.session}),"configure");
      assert.ok(api);
      const data=op==="status"?await api.status({},c):op==="create"
        ?await api.create({roles:selected.map(r=>({...r,override:change??r.override}))},c)
        :op==="send"?await api.send({agentInstanceId:id,text,requestId:crypto.randomUUID()},c)
        :await api.control({action:op,teamId:generation,scope:id?"instance":"team",...(id?{agentInstanceId:id}:{})},c);
      return JSON.parse(data);
    },ctx,{principal:by});
  }
  async function batch(fail=false){
    return h.host.root(async c=>{
      const api=withTicks(await c.get(Management,{session:h.session}),"configure")!;
      const items=roles.map(r=>({roleId:r.id,override:fail && r.id==="architect"?{model:"agentcraft-unavailable-model"}:{}}));
      await api.preflight({roles:items},c);
      return JSON.parse(await api.create({roles:items},c)) as View;
    },ctx,{principal:by});
  }
  const initial=await invoke("status");
  assert.deepEqual(initial.members,[]);
  assert.deepEqual(initial.roles.map(r=>r.id),roles.map(r=>r.id));
  assert.equal(initial.roles.flatMap(r=>r.skills).length,36);
  t.diagnostic("1–2 installed catalog verified");
  await assert.rejects(invoke("create","","",{communication:"strict"}));
  assert.deepEqual((await invoke("status")).members,[]);
  let requests=0;
  h.respond([()=>{requests++;return answer("unexpected")}]);
  const [first,again]=await Promise.all([invoke("create"),invoke("create")]);
  assert.equal(requests,0);
  generation=first.teamId;
  assert.equal(first.members.length,2,JSON.stringify(first.outcomes));
  const [a,d]=priority.map(r=>first.members.find(m=>m.roleId===r.id)!);
  t.diagnostic(JSON.stringify(first.members.map(m=>m.actual)));
  assert.equal(first.members.length,2);
  assert.deepEqual(first.members,again.members);
  assert.notEqual(a.conversationId,d.conversationId);
  for(const m of first.members){
    assert.equal(m.actual.location.folder,folder);
    assert.equal(m.sessionId,h.session);
    assert.equal(m.phase,"ready");
    assert.equal(m.problem,undefined);
  }
  t.diagnostic("3–4,14 registration and repeat verified");
  async function submit(m:Instance,text:string){
    const status=await invoke("send",m.agentInstanceId,text);
    const id=status.members.find(x=>x.agentInstanceId===m.agentInstanceId)!.submission;
    const sub=await (await h.harness(ctx)).durable.submission(id as SubmissionId,ctx);
    assert.ok(sub);
    return sub;
  }
  async function run(m:Instance,steps:Step[]){
    h.respond(steps);
    assert.equal((await (await submit(m,"Exercise "+m.roleId)).wait(ctx)).status,"done");
  }
  const started=new Set<string>();
  const both=Promise.withResolvers<void>();
  const probe:Step=async input=>{
    const messages=JSON.stringify(input.messages);
    const has=(s:string)=>messages.includes(JSON.stringify(s).slice(1,-1));
    const role=roles.find(r=>has("First "+r.id));
    assert.ok(role && has(role.contract.split("## Assigned Skills")[0]) && has(role.contract.split("## Quality Gates")[1]) && has(marker));
    for(const r of roles) for(const s of r.catalog){
      const included:boolean=r===role && s!==r.catalog.at(-1);
      assert.equal(has(s.description),included);
      assert.equal(has(s.id),included);
      assert.equal(has(s.assignment),included);
      assert.equal(has(s.body),r===role && !!r.settings.mandatorySkills?.includes(s.id));
    }
    started.add(role.id);
    if(started.size===2) both.resolve();
    await awaitWithContext(both.promise,withAbortSignal(AbortSignal.timeout(8000),ctx));
    return answer("Done "+role.id);
  };
  h.respond([probe,probe]);
  await Promise.all([a,d].map(async m=>assert.equal((await (await submit(m,"First "+m.roleId)).wait(ctx)).status,"done")));
  assert.equal(started.size,2);
  for(const m of (await invoke("status")).members) assert.equal(m.result,"Done "+m.roleId);
  t.diagnostic("5–7,12,18 first prompts, shared instructions and overlap verified");
  for(const [index,m] of [a,d].entries()){
    const own=priority[index].catalog.find(s=>!m.config.mandatorySkills.includes(s.id))!;
    const foreign=priority[1-index].catalog[0];
    const checks:boolean[]=[];
    const inspect=(allowed:boolean):Step=>input=>{
      const out=input.messages.findLast(x=>x.role==="toolResult");
      const data=JSON.parse(out?.content.find(x=>x.type==="text")?.text??"null");
      checks.push(data?.allowed===allowed && (allowed?data.content===own.body:!data.content.includes(foreign.body)));
      return allowed?call(loader,{name:foreign.id}):answer("done");
    };
    await run(m,[call(loader,{name:own.id}),inspect(true),inspect(false)]);
    assert.deepEqual(checks,[true,true]);
    for(const nested of [false,true]){
      const path=m.roleId+String(nested);
      const args={path,content:"checked"};
      let observed=false;
      await run(m,[nested?call("codemode",{code:"return await tools.write("+JSON.stringify(args)+")"}):call("write",args),
        input=>{
          const out=input.messages.findLast(x=>x.role==="toolResult");
          observed=!!out && !!out.isError===(index===0);
          return answer("checked");
        }]);
      assert.ok(observed);
      assert.equal(existsSync(join(folder,path)),index===1);
      if(index===1) assert.equal(readFileSync(join(folder,path),"utf8"),"checked");
    }
  }
  t.diagnostic("8–9,11,13 loader and direct/nested writes verified");
  const open=await h.harness(ctx);
  const spawn=withTicks(open.objects?.agent,"spawn");
  assert.ok(spawn);
  const key=a.conversationId as ConversationKey;
  const raw=await open.durable.commit(async tx=>(await tx.createConversation({ownership:{kind:"ownerless"}})).id,ctx);
  const fake=conversationKey(raw);
  await spawn.addAgent({conversation:fake,name:priority[0].displayName,tools:[loader]},ctx);
  await open.ready(ctx);
  let denied=false;
  h.respond([input=>{
    assert.ok(!JSON.stringify(input.messages).includes(priority[0].catalog[0].description));
    return call(loader,{name:priority[0].catalog[0].id});
  },input=>{
    const last=input.messages.findLast(m=>m.role==="toolResult");
    denied=!!last && (last.isError || JSON.stringify(last.content).includes("Skill unavailable")) &&
      !JSON.stringify(last.content).includes(priority[0].catalog[0].body.split("\n")[0]);
    return answer("denied");
  }]);
  const fakeRun=await open.submit(fake,{author:{...byPerson,name:by.name},text:"Check name",requestId:crypto.randomUUID()},ctx);
  assert.equal((await (await open.durable.submission(fakeRun,ctx))!.wait(ctx)).status,"done");
  assert.ok(denied);
  t.diagnostic("10 unbound display name denied");
  // Simulate loss of the acknowledgement write, retaining the native submission.
  const beforeCrash=(await invoke("status")).members.find(m=>m.roleId==="analyst")!;
  await open.durable.commit(async tx=>{
    const doc=await tx.doc(store);
    const team:Team=JSON.parse(doc.json);
    const member=team.members.find(m=>m.agentInstanceId===a.agentInstanceId)!;
    const history=member.deliveries!;
    history.at(-1)!.submission=null;
    member.request=history.at(-2)!.key;
    member.submission=history.at(-2)!.submission;
    doc.json=JSON.stringify(team);
  },ctx);
  await spawn.setTools({conversation:key,tools:[]},ctx);
  await open.ready(ctx);
  await assert.rejects(submit(a,"Drift"));
  await spawn.setTools({conversation:key,tools:a.config.tools},ctx);
  await h.restart(ctx);
  const restored=await invoke("status");
  assert.equal(restored.members.find(m=>m.roleId==="analyst")!.submission,beforeCrash.submission);
  for(const m of restored.members){
    assert.equal(m.problem,undefined);
    assert.equal(m.actual.model.modelId,m.config.model);
    assert.equal(m.actual.thinking,m.config.thinking);
    assert.ok(first.members.some(x=>x.agentInstanceId===m.agentInstanceId));
  }
  const live=await h.harness(ctx);
  const edit=withTicks(live.objects?.agent,"spawn")!;
  const devKey=d.conversationId as ConversationKey;
  await run(d,[async()=>{
    await edit.setTools({conversation:devKey,tools:["read"]},ctx);
    await live.ready(ctx);
    return call("codemode",{code:'return await tools.write({path:"drift",content:"blocked"})'});
  },()=>answer("drift checked")]);
  assert.ok(!existsSync(join(folder,"drift")));
  await assert.rejects(submit(d,"changed"));
  await edit.setTools({conversation:devKey,tools:d.config.tools},ctx);
  await live.ready(ctx);
  const entered=Promise.withResolvers<void>();
  h.respond([async(_,opts)=>{
    entered.resolve();
    await new Promise<void>(resolve=>opts?.signal?.addEventListener("abort",()=>resolve(),{once:true}));
    return answer("stopped");
  }]);
  const pending=await submit(a,"stop");
  await awaitWithContext(entered.promise,ctx);
  await invoke("stop");
  assert.equal((await pending.wait(ctx)).status,"unanswered");
  // Reserve a real task and conversation but interrupt before publishing its native row.
  const interrupted=crypto.randomUUID();
  const extra=roles.find(r=>r.id==="architect")!;
  const main=(await h.host.registry(SessionSettings,ctx)).value;
  assert.ok(main?.known);

  await (await h.harness(ctx)).durable.commit(async tx=>{
    const doc=await tx.doc(store);
    const team:Team=JSON.parse(doc.json);
    const taskId=await tx.createTask(ownerTask,null,{ownership:{kind:"conversation"},
      conversationId:conversationId(main.main),background:true});
    const raw=await tx.createConversation({ownership:{kind:"task",taskId}});
    team.members.push({agentInstanceId:interrupted,roleId:extra.id,sessionId:h.session,
      teamId:team.teamId,conversationId:conversationKey(raw.id),owner:taskId,revision:extra.revision,
      config:resolve(extra,a.config),phase:"pending",submission:null,request:null});
    team.members.find(m=>m.roleId==="analyst")!.phase="pending";
    doc.json=JSON.stringify(team);
  },ctx);
  await h.restart(ctx);
  assert.equal((await invoke("status")).members[0].phase,"pending");
  const recovered=await invoke("archive",interrupted);
  assert.equal(recovered.members.find(m=>m.agentInstanceId===interrupted)?.phase,"archived",JSON.stringify(recovered.outcomes));
  const resumed=await h.harness(ctx);
  let reached=false;
  h.respond([()=>{reached=true;return answer("native pending")}]);
  const nativeId=await resumed.submit(key,{text:"Native pending",requestId:crypto.randomUUID(),
    author:{...byPerson,name:by.name}},ctx);
  await (await resumed.durable.submission(nativeId,ctx))!.wait(ctx);
  assert.ok(reached);
  t.diagnostic("Native pending submission reached provider outside management");
  await invoke("archive",a.agentInstanceId);
  assert.equal((await invoke("status")).members[0].phase,"archived");
  const fresh=(await invoke("create")).members.filter(m=>m.phase==="ready");
  assert.equal(fresh.length,2);
  assert.ok(fresh.every(m=>m.conversationId!==a.conversationId));
  assert.ok((await invoke("archive")).members.every(m=>m.phase==="archived"));
  const bad=await invoke("create","","",{model:"agentcraft-unavailable-model"});
  assert.ok(bad.outcomes.length===2 && bad.outcomes.every(o=>o.state==="error"));
  assert.ok((await invoke("status")).members.every(m=>m.phase==="archived"));
  t.diagnostic("15–17 stop, archive, recovery, drift and unavailable model verified");
  const partial=await batch(true);
  assert.deepEqual(partial.outcomes.map(o=>o.state),roles.map(r=>r.id==="architect"?"error":"created"));
  const full=await batch();
  const ready=full.members.filter(m=>m.phase==="ready");
  assert.equal(ready.length,7);
  assert.equal(full.outcomes.filter(o=>o.state==="reused").length,6);
  await assert.rejects(invoke("archive"));
  generation=full.teamId;
  for(const m of ready){
    const definition=roles.find(r=>r.id===m.roleId)!;
    await run(m,[input=>{
      const text=JSON.stringify(input.messages);
      for(const skill of definition.catalog) assert.ok(text.includes(JSON.stringify(skill.description).slice(1,-1)));
      return answer("ready");
    }]);
  }
  await invoke("stop",ready[0].agentInstanceId);
  assert.ok((await invoke("archive")).members.every(m=>m.phase==="archived"));
  t.diagnostic("Seven profiles dispatched after partial creation and retry. Stale team archive rejected.");
  const other=await testHarness(server,options,ctx);
  try{
    const empty=await invoke("status","","",undefined,other);
    assert.deepEqual(empty.members,[]);
    await assert.rejects(invoke("create","","",undefined,other));
    other.respond([input=>{
      assert.ok(!JSON.stringify(input.messages).includes(marker));
      return answer("ordinary");
    }]);
    assert.equal((await other.ask("ordinary session",ctx)).status,"done");
  }finally{await other.close(BACKGROUND_CONTEXT)}
  t.diagnostic("19–20 other session and missing skill switches verified");
});
