// Independent probes so an unsupported API does not hide another result.
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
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
import { Expansion } from "@earendil-works/pi-roam/v1/worker/mentions";
import type { MentionTypeName } from "@earendil-works/pi-roam/v1/mentions";
import { SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { ownerTask } from "./ownership/worker.ts";
import { pack } from "../build.ts";
import { TOOL } from "../policy.ts";

const answer = (text:string)=>reply([fauxText(text)]);
const call = (name:string,args:Record<string,string>)=>
  reply([fauxToolCall(name,args)],{stopReason:"toolUse"});
const code = (code:string)=>call("codemode",{code});
const subagent = (operation:string,args:object)=>
  code("return await tools.pi__subagents__tools__"+operation+"("+JSON.stringify(args)+")");
const spawn = (name:string,tools:string[])=>subagent("spawn",{
  name,tools,context:"fresh",wait:true,task:"Inspect the disposable fixture"
});
type Step = Parameters<TestHarness["respond"]>[0][number];
type Factory = Exclude<Step,object & {role:string}>;

async function fixture(t:TestContext, mode:"normal"|"owner"|"install"="normal") {
  const ctx=withAbortSignal(AbortSignal.timeout(30000),BACKGROUND_CONTEXT);
  const tmp=mkdtempSync(join(tmpdir(),"ac-probe-"));
  const close:Array<()=>Promise<void>>=[];
  t.after(async ()=>{
    try { for(const fn of close.reverse()) await fn(); }
    finally { rmSync(tmp,{recursive:true,force:true}); }
  });
  const dir=join(tmp,"package");
  const roles=pack(dir);
  const folder=mkdtempSync(join(tmp,"shared-")) as FolderPath;
  const plugins=[dir];
  if(mode==="owner") plugins.push(join(import.meta.dirname,"ownership"));
  let server=await testServer({plugins:mode==="install" ? [TEST_MODEL_PROVIDER] :
    [...plugins,TEST_MODEL_PROVIDER]},ctx);
  close.push(()=>server.close(BACKGROUND_CONTEXT));
  if(mode==="install"){
    // The test server owns this root. Never address a user's installed plugin path.
    const installed=join(server.userRoot,"agentcraft-profiles");
    cpSync(dir,installed,{recursive:true,errorOnExist:true,force:false});
    rmSync(dir,{recursive:true});
    const result=await server.apply(ctx);
    assert.equal(result.stopped,undefined);
    for(const step of result.steps){
      for(const host of step.hosts){
        assert.notEqual(host.kind,"failed");
        if(host.kind==="reloaded") assert.deepEqual(host.report.failed,[]);
      }
    }
    t.diagnostic("Applied "+result.steps.map(s=>s.name).join(", "));
    server=await server.restart(ctx);
    plugins[0]=installed;
  }
  const machine=await server.host.root(async c=>{
    const ref=await c.get(OneThing,{kind:ThisDevice.name});
    return await until(ref.thing,id=>id!=="",c) as MachineId;
  },ctx);
  const h=await testHarness(server,{
    plugins:[...plugins,...["environments","subagents","tools","mentions","prompt"].map(name=>builtInPlugin(name))],
    settings:"agent thing",location:{machine,folder}
  },ctx);
  close.push(()=>h.close(BACKGROUND_CONTEXT));
  const by=await owner(server,ctx);
  const author={kind:"person",person:by.person,name:by.name} as const;
  async function ready() {
    const open=await h.harness(ctx);
    await open.ready(ctx);
    return open;
  }
  async function row(name:string) {
    const settings=await h.host.registry(SessionSettings,ctx);
    const value=await until(settings,v=>!!v?.known &&
      [...v.conversations.values()].some(r=>r.name===name),ctx);
    assert.ok(value?.known);
    const entry=[...value.conversations].find(([,v])=>v.name===name);
    assert.ok(entry);
    await ready();
    return entry[0];
  }
  async function ask(steps:Step[],expected:string) {
    h.respond(steps);
    const result=await h.ask("Run disposable probe",ctx);
    if(result.status!=="done") t.diagnostic("Submission failed "+result.reason);
    assert.equal(result.status,"done");
    const results=h.results();
    t.diagnostic(JSON.stringify(results.map(r=>({tool:r.tool,error:r.isError,matched:r.text.includes(expected)}))));
    assert.ok(results.some(r=>!r.isError && r.text.includes(expected)),"missing parent tool result");
    assert.equal(h.errors.length,0);
  }
  async function submit(key:ConversationKey,text:string) {
    const open=await ready();
    const id=await open.submit(key,{text,requestId:crypto.randomUUID(),author},ctx);
    const submission=await open.durable.submission(id,ctx);
    assert.ok(submission);
    return submission;
  }
  return {ctx,h,folder,roles,server,author,ready,row,ask,submit};
}

test("R10 install into disposable userRoot, apply and restart without the build directory",async t=>{
  const {roles,ask,server}=await fixture(t,"install");
  for(const role of roles){
    const skill=role.skills[0];
    let matched=false;
    await ask([spawn("ac-"+role.id,[TOOL]),call(TOOL,{name:skill.name}),input=>{
      const result=input.messages.findLast(m=>m.role==="toolResult");
      const text=result?.content.find(part=>part.type==="text")?.text;
      if(text && !result?.isError){
        const body=JSON.parse(text);
        matched=body.allowed===true && body.content===skill.body;
      }
      return answer("AC-INSTALLED");
    },answer("done")],"AC-INSTALLED");
    t.diagnostic(JSON.stringify({role:role.id,fullBodyMatched:matched}));
    assert.ok(matched);
  }
  assert.equal(server.errors.length,0);
});

test("R2/R7 fresh concurrent first requests on a restarted worker",async t=>{
  const {h,ctx,roles,ask,row}=await fixture(t);
  await h.restart(ctx);
  const started=new Set<string>();
  const together=Promise.withResolvers<void>();
  const requests=roles.map(role=>({
    name:"ac-"+role.id,context:"fresh",wait:true,task:"AC-FIRST-"+role.id,tools:[TOOL]
  }));
  const probe:Factory=async input=>{
    const messages=JSON.stringify(input.messages);
    const role=roles.find(r=>messages.includes("AC-FIRST-"+r.id));
    if(!role) return answer("AC-MISSING");
    const present=(text:string)=>messages.includes(JSON.stringify(text).slice(1,-1));
    if(!present(role.contract) || role.skills.some(s=>!present(s.description) || present(s.body)) ||
      roles.some(r=>r!==role && (present(r.contract) || r.skills.some(s=>present(s.description) || present(s.body)))))
      return answer("AC-WRONG-PROMPT");
    started.add(role.id);
    if(started.size===2) together.resolve();
    // Require both real provider callbacks to be in flight before either child answers.
    await awaitWithContext(together.promise,withAbortSignal(AbortSignal.timeout(5000),ctx));
    return answer("AC-OVERLAP-"+role.id);
  };
  await ask([code("return await Promise.all("+JSON.stringify(requests)+
    ".map(x=>tools.pi__subagents__tools__spawn(x)))"),probe,probe,answer("done")],"AC-OVERLAP");
  const keys=[];
  for(const role of roles){
    assert.ok(h.results().some(r=>r.text.includes("AC-OVERLAP-"+role.id)));
    keys.push(await row("ac-"+role.id));
  }
  assert.equal(new Set(keys).size,2);
  t.diagnostic(JSON.stringify({overlap:true,roles:[...started],keys}));
});

test("R3 configured Workspace Instructions survive scoped catalog rendering",async t=>{
  const {h,ctx,server,roles,author,ask}=await fixture(t);
  const marker="AC-INSTRUCTIONS-831";
  const made=await server.host.root(async c=>{
    const things=await c.get(Things,{});
    return makeThing(things,InstructionsKind,{workspace:h.workspace,name:"Shared fixture",
      input:{text:marker},by:{kind:"person",person:author.person}},c);
  },ctx);
  await h.held(made.thing,()=>true,ctx);
  for(const role of roles){
    let shared=false, own=false, foreign=false;
    await ask([spawn("ac-"+role.id,[TOOL]),input=>{
      const system=JSON.stringify(input.messages.filter(m=>m.role==="system"));
      shared=system.includes(marker);
      own=system.includes(role.skills[0].description);
      foreign=roles.some(r=>r!==role && system.includes(r.skills[0].description));
      return answer("AC-SHARED-OK");
    },answer("done")],"AC-SHARED-OK");
    t.diagnostic(JSON.stringify({role:role.id,shared,own,foreign}));
    assert.ok(shared && own && !foreign);
  }
});

test("R5 child may list but cannot manage a sibling via Code Mode",async t=>{
  const {h,ctx,ask,row}=await fixture(t);
  await ask([spawn("ac-developer",[TOOL]),answer("AC-READY"),answer("done")],"AC-READY");
  const key=await row("ac-developer");
  const probes=[
    subagent("list",{}),
    subagent("update",{name:"ac-developer",tools:[]}),
    subagent("stop",{name:"ac-developer",archive:true}),
    subagent("spawn",{name:"ac-unexpected",task:"No work",tools:[],wait:true})
  ];
  const outcomes:boolean[]=[];
  const step:Factory=input=>{
    const last=input.messages.findLast(m=>m.role==="toolResult");
    assert.equal(last?.toolName,"codemode");
    const listed=JSON.stringify(last.content).includes("ac-developer");
    outcomes.push(outcomes.length===0 ? listed && !last.isError : last.isError);
    return probes[outcomes.length] ?? answer("AC-MANAGEMENT");
  };
  await ask([spawn("ac-analyst",[TOOL]),probes[0],...probes.map(()=>step),
    answer("done")],"AC-MANAGEMENT");
  const state=(await h.host.registry(SessionSettings,ctx)).value;
  assert.ok(state?.known);
  const target=state.conversations.get(key);
  t.diagnostic(JSON.stringify({listSucceeded:outcomes[0],updateDenied:outcomes[1],
    stopDenied:outcomes[2],spawnDenied:outcomes[3],targetTools:target?.tools}));
  assert.deepEqual(outcomes,[true,true,true,true]);
  assert.ok(target && !target.archived && target.tools?.includes(TOOL));
  assert.ok(![...state.conversations.values()].some(r=>r.name==="ac-unexpected"));
});

test("R4 disabling native skill sources blocks a previously offered mention",async t=>{
  const {h,ctx,server,folder,author,ready,row,ask}=await fixture(t);
  const name="ac-foreign-control";
  const directory=join(folder,".pi","skills",name);
  mkdirSync(directory,{recursive:true});
  writeFileSync(join(directory,"SKILL.md"),[
    "---","name: "+name,"description: AC-CONTROL-DESC","---","AC-CONTROL-BODY"
  ].join("\n"));
  await h.restart(ctx);
  let offered=false;
  await ask([spawn("ac-analyst",[TOOL]),input=>{
    offered=JSON.stringify(input.messages).includes("AC-CONTROL-DESC");
    return answer("AC-OFFERED");
  },answer("done")],"AC-OFFERED");
  assert.ok(offered,"native positive control missing");
  const made=await server.host.root(async c=>{
    const things=await c.get(Things,{});
    return makeThing(things,SkillsKind,{workspace:h.workspace,name:"Skills",
      input:{user:false,project:false},by:{kind:"person",person:author.person}},c);
  },ctx);
  await h.held(made.thing,()=>true,ctx);
  // A fresh worker and conversation avoid retained descriptions from the control.
  await h.restart(ctx);
  let hidden=false;
  await ask([spawn("ac-developer",[TOOL]),input=>{
    hidden=!JSON.stringify(input.messages).includes("AC-CONTROL-DESC");
    return answer("AC-HIDDEN");
  },answer("done")],"AC-HIDDEN");
  const conversation=await row("ac-developer");
  const open=await ready();
  let requests=0, exposed=false;
  h.respond([input=>{
    requests++;
    exposed=JSON.stringify(input.messages).includes("AC-CONTROL-BODY");
    return answer("AC-MENTION");
  }]);
  await h.host.root(async c=>{
    const expansion=await c.get(Expansion,{});
    const text="@"+name;
    const mentions=[{type:"pi.prompt.skill" as MentionTypeName,subject:{name},label:name,at:0,end:text.length}];
    const id=await open.submit(conversation,{
      author,text,requestId:crypto.randomUUID(),
      mentions:(deadline,context)=>expansion.expand({conversation,text,mentions,deadline},context)
    },c);
    assert.equal((await (await open.durable.submission(id,c))!.wait(c)).status,"done");
  },ctx);
  t.diagnostic(JSON.stringify({offered,hidden,requests,exposed}));
  assert.ok(hidden && requests===1 && !exposed);
});

test("R8 effective settings after configure, row update and worker restart",async t=>{
  const {h,ctx,ready,row,ask}=await fixture(t);
  await ask([spawn("ac-developer",[TOOL]),answer("AC-READY"),answer("done")],"AC-READY");
  const key=await row("ac-developer");
  async function current(){
    const open=await ready();
    const c=await open.durable.conversation(conversationId(key),ctx);
    assert.ok(c);
    return c;
  }
  const marker="AC-DIRECT-CONFIG-267";
  async function snapshot(stage:string){
    const agent=await (await current()).agent(ctx);
    const result={stage,key,model:agent.model?.modelId,thinking:agent.thinkingLevel,
      tools:agent.tools.map(t=>t.name).sort(),instructions:agent.instructions===marker};
    t.diagnostic(JSON.stringify(result));
    return result;
  }
  const before=await snapshot("native");
  const child=await current();
  const {model}=await child.agent(ctx);
  assert.ok(model && before.model==="faux-1");
  await child.configure({model:{provider:model.provider,modelId:"faux-thinking"},
    thinkingLevel:"high",tools:[],instructions:marker},ctx);
  const direct=await snapshot("configure");
  const open=await ready();
  assert.ok(open.objects);
  const spawnTick=withTicks(open.objects.agent,"spawn");
  assert.ok(spawnTick);
  await spawnTick.setTools({conversation:key,tools:[TOOL,"read"]},ctx);
  await until(await h.host.registry(SessionSettings,ctx),
    s=>!!s?.known && !!s.conversations.get(key)?.tools?.includes("read"),ctx);
  await snapshot("updated row");
  await h.restart(ctx);
  assert.equal(await row("ac-developer"),key);
  await snapshot("restarted");
  assert.ok(direct.instructions && direct.model==="faux-thinking" && direct.thinking==="high");
  assert.equal(h.errors.length,0);
});

for(const taskOwned of [false,true]) test("R1 registration without a model decision, task ownership="+taskOwned,async t=>{
  const {h,ctx,ready,row,submit,roles,ask}=await fixture(t,taskOwned?"owner":"normal");
  const open=await ready();
  assert.ok(open.objects);
  const spawnTick=withTicks(open.objects.agent,"spawn");
  const archiveTick=withTicks(open.objects.agent,"archive");
  assert.ok(spawnTick && archiveTick);
  let requests=0, scoped=false;
  const first:Factory=input=>{
    requests++;
    scoped=JSON.stringify(input.messages).includes(roles[0].skills[0].description);
    return answer("AC-FIRST");
  };
  h.respond([first]);
  // Explicit negative control for ownership. A registry row does not create an anchor.
  const parent=await open.durable.root(ctx);
  const created=await open.durable.commit(async tx=>{
    if (!taskOwned) {
      const raw=await tx.createConversation({ownership:{kind:"ownerless"}});
      return {id:raw.id};
    }
    const taskId=await tx.createTask(ownerTask,null,{
      ownership:{kind:"conversation"},conversationId:parent.id,background:true
    });
    const raw=await tx.createConversation({ownership:{kind:"task",taskId}});
    return {id:raw.id,taskId};
  },ctx);
  const child=await open.durable.conversation(created.id,ctx);
  assert.ok(child);
  const key=conversationKey(child.id);
  const record=await open.durable.commit(tx=>tx.conversation(child.id),ctx);
  assert.ok(record);
  if (taskOwned) {
    assert.equal(record.owner?.conversationId,parent.id);
    assert.equal(record.owner?.taskId,created.taskId);
  } else assert.equal(record.owner,undefined);
  const initial=(await h.host.registry(SessionSettings,ctx)).value;
  assert.ok(initial?.known);
  t.diagnostic(JSON.stringify({key,owner:record.owner??null,registeredBeforeAdd:initial.conversations.has(key)}));
  await spawnTick.addAgent({conversation:key,name:"ac-analyst",tools:[TOOL]},ctx);
  assert.equal(await row("ac-analyst"),key);
  const view=withTicks(open.objects.agent,"read");
  assert.ok(view);
  const listed=await until(view.subagents,v=>v.rows.some(r=>r.conversation===key),ctx);
  assert.ok(listed.rows.some(r=>r.conversation===key && r.name==="ac-analyst"));
  t.diagnostic(JSON.stringify({registered:true,subagentsBarSource:true,requestsBeforeSubmit:requests}));
  assert.equal(requests,0);
  assert.equal((await (await submit(key,"First request")).wait(ctx)).status,"done");
  assert.equal(requests,1);
  assert.ok(scoped);
  const entered=Promise.withResolvers<void>();
  h.respond([async (_,options)=>{
    entered.resolve();
    const signal=options?.signal;
    assert.ok(signal);
    if(!signal.aborted) await new Promise<void>(resolve=>{
      signal.addEventListener("abort",()=>resolve(),{once:true});
      const limit=setTimeout(resolve,5000);
      limit.unref();
    });
    return answer("AC-CANCEL");
  }]);
  const pending=await submit(key,"Cancel this request");
  await awaitWithContext(Promise.race([entered.promise,pending.wait(ctx).then(()=>{
    throw Error("settled before cancellation");
  })]),ctx);
  await child.abort(ctx);
  const cancelled=await pending.wait(ctx);
  t.diagnostic(JSON.stringify({cancelled:cancelled.status,reason:cancelled.reason}));
  assert.equal(cancelled.status,"unanswered");
  assert.equal(cancelled.reason,"aborted");
  h.respond([answer("AC-REUSED")]);
  assert.equal((await (await submit(key,"Reuse")).wait(ctx)).status,"done");
  let delivered=false;
  await ask([subagent("send",{to:"ac-analyst",message:"AC-INBOUND-517",wait:true}),input=>{
    delivered=JSON.stringify(input.messages).includes("AC-INBOUND-517");
    return answer("AC-OUTBOUND-518");
  },answer("done")],"AC-OUTBOUND-518");
  assert.ok(delivered);
  await archiveTick.archiveAgent({conversation:key,archived:true},ctx);
  await until(await h.host.registry(SessionSettings,ctx),
    s=>!!s?.known && !!s.conversations.get(key)?.archived,ctx);
  await until(view.archivedSubagents,v=>v.rows.some(r=>r.conversation===key),ctx);
  await until(view.subagents,v=>!v.rows.some(r=>r.conversation===key),ctx);
  if(created.taskId) await open.durable.abortTask(created.taskId,ctx);
  t.diagnostic("Cancelled, reused, received native send and moved from active to archived rows.");
  assert.equal(h.errors.length,0);
});

test("R9 shared file and sibling messages can relay a loaded marker",async t=>{
  const {folder,roles,ask}=await fixture(t);
  const skill=roles[1].skills[0];
  const marker=skill.body.split("\n")[0];
  assert.ok(marker.length>0);
  let loaded=false,read=false,delivered=false,returned=false;
  const path="role-output.txt";
  await ask([spawn("ac-developer",[TOOL,"write"]),call(TOOL,{name:skill.name}),input=>{
    const result=input.messages.findLast(m=>m.role==="toolResult");
    loaded=!!result && !result.isError && JSON.stringify(result.content).includes(marker);
    return call("write",{path,content:loaded?marker:"NO-LOAD"});
  },answer("AC-WRITTEN"),answer("done")],"AC-WRITTEN");
  assert.ok(loaded);
  assert.equal(readFileSync(join(folder,path),"utf8"),marker);
  const token="AC-SIBLING-456";
  await ask([spawn("ac-analyst",[TOOL,"read"]),call("read",{path}),input=>{
    const result=input.messages.findLast(m=>m.role==="toolResult");
    read=!!result && !result.isError && JSON.stringify(result.content).includes(marker);
    return subagent("send",{to:"ac-developer",message:token,wait:true});
  },input=>{
    delivered=JSON.stringify(input.messages).includes(token);
    return answer(delivered?"AC-REPLY-789":"NO-DELIVERY");
  },input=>{
    const result=input.messages.findLast(m=>m.role==="toolResult");
    returned=!!result && !result.isError && JSON.stringify(result.content).includes("AC-REPLY-789");
    return answer("AC-RELAYED");
  },answer("done")],"AC-RELAYED");
  t.diagnostic(JSON.stringify({loaded,read,delivered,returned}));
  assert.ok(read && delivered && returned);
});

test("R6 main and unknown conversations receive a content-free refusal",async t=>{
  const {h,roles,ask}=await fixture(t);
  const skill=roles[0].skills[0];
  const refusal="Skill unavailable for this conversation.";
  const load=()=>call(TOOL,{name:skill.name});
  await ask([load(),answer("done")],refusal);
  assert.ok(!JSON.stringify(h.results()).includes(skill.body.split("\n")[0]));
  let denied=false;
  await ask([spawn("ac-unknown",[TOOL]),load(),input=>{
    const result=input.messages.findLast(m=>m.role==="toolResult");
    const output=JSON.stringify(result?.content??[]);
    denied=result?.toolName===TOOL && !result.isError && output.includes(refusal) &&
      !output.includes(skill.body.split("\n")[0]);
    return answer("AC-UNKNOWN");
  },answer("done")],"AC-UNKNOWN");
  assert.ok(denied);
});
