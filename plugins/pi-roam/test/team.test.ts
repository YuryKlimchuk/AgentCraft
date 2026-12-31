import { BACKGROUND_CONTEXT as ctx } from "@earendil-works/pi-roam/v1";
import { SkillsKind } from "@earendil-works/pi-roam/v1/prompt";
import { draft, backup, manager, matches, native } from "../team/roam.ts";

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registry } from "../package-team.ts";
import { active,load,prompt,resolve,loader,type Team } from "../team/domain.ts";
import { override } from "../team/schema.ts";
const root=import.meta.dirname+"/../../..";
const config=JSON.parse(readFileSync(new URL("../team/config.json",import.meta.url),"utf8"));
const roles=registry(root,config);
const base={provider:"session",model:"base",thinking:"off"};

test("validate versions, grants, duplicate IDs and mandatory subsets",()=>{
  for(const invalid of [{...config,schemaVersion:2},{...config,roles:[config.roles[0],config.roles[0]]},
    {...config,roles:[{id:"missing",version:1}]}]) assert.throws(()=>registry(root,invalid));
  for(const args of [{roleId:"developer"},{conversationId:"other"},{apiKey:"no"}])
    assert.throws(()=>override(args));
  for(const change of [{tools:["bash"]},{communication:"strict"},{skills:[]},{tools:[]},
    {skills:["unknown"]},{mandatorySkills:["unassigned"]}])
    assert.throws(()=>resolve(roles[0],base,override(change)));
});
test("session, defaults, role and instance precedence with explicit shell opt-in",()=>{
  const [role]=registry(root,{...config,defaults:{...config.defaults,model:"addon",provider:"default"},
    roles:[{...config.roles[0],model:"role",tools:[loader,"bash"]}]});
  const settings=resolve(role,base,{thinking:"high",communication:"direct",mandatorySkills:[]});
  assert.equal(settings.provider,"default");
  assert.equal(settings.model,"role");
  assert.equal(settings.thinking,"high");
  assert.ok(settings.tools.includes("bash"));
  assert.equal(resolve(role,base,{model:"instance"}).model,"instance");
});
test("all packaged policies bind to session and conversation, deny stale access",()=>{
  for(const role of roles){
    const config=resolve(role,base);
    assert.ok(!config.tools.includes("bash"));
    const team:Team={schemaVersion:1,sessionId:"s",teamId:"t",machine:"m",folder:"f",members:[{
      roleId:role.id,revision:role.revision,agentInstanceId:"i",sessionId:"s",teamId:"t",conversationId:"c",
      phase:"ready",config,owner:1,submission:null,request:null}]};
    const get=()=>active(team,"s","c",roles);
    const binding=get();
    assert.ok(binding);
    for(const skill of role.catalog){
      assert.ok(prompt(binding).includes(skill.description));
      assert.equal(prompt(binding).includes(skill.body),config.mandatorySkills.includes(skill.id));
      assert.equal(load(binding,skill.id).content,skill.body);
    }
    const foreign=roles.find(r=>r!==role)!.catalog[0];
    assert.equal(load(binding,foreign.id).allowed,false);
    assert.equal(active(team,"other","c",roles),undefined);
    assert.equal(active(team,"s","other",roles),undefined);
    team.members[0].phase="archived";
    assert.equal(get(),undefined);
    team.members[0].phase="ready";
    team.members[0].revision="changed";
    assert.equal(get(),undefined);
  }
});

test("AC-01 narrowed profiles contain only effective assignments",()=>{
  for(const role of roles) for(const count of [0,2,role.catalog.length]){
    const skills=role.catalog.slice(0,count).map(s=>s.id);
    const config=resolve(role,base,{skills,mandatorySkills:skills.slice(0,1),tools:count?[loader]:[]});
    const binding={role,agent:{config} as import("../team/domain.ts").Instance};
    const text=prompt(binding);
    for(const s of role.catalog){
      const included=skills.includes(s.id);
      for(const token of [s.id,s.description,s.assignment.split(" — ")[1]]) assert.equal(text.includes(token),included,token);
      assert.equal(text.includes(s.body.slice(0,100)),config.mandatorySkills.includes(s.id));
      assert.equal(load(binding,s.id).allowed,included);
    }
    assert.equal(text.includes(loader),!!count);
  }
});

function fixture(size=3){
  const location={machine:"m",folder:"f"};
  const team:Team={schemaVersion:1,sessionId:"s",teamId:"t",...location,members:roles.slice(0,size).map((role,i)=>({
    roleId:role.id,revision:role.revision,agentInstanceId:"i"+i,sessionId:"s",teamId:"t",conversationId:String(i+1),
    phase:"ready",config:resolve(role,base),owner:i+1,submission:null,request:null}))};
  const rows=new Map(team.members.map(m=>[m.conversationId,{name:m.roleId,model:base,tools:m.config.tools,archived:false}]));
  const doc={json:JSON.stringify(team)};
  const calls:number[]=[];
  const accepted=new Map<string,{id:number}>();
  const faults={write:false,owner:0,before:false,archive:"",slow:0};
  const copy={json:"null"};
  const tx={doc:(kind:unknown)=>kind===backup?copy:doc,conversation:(id:number)=>({owner:{taskId:id===faults.owner?99:id}}),
    submissionByRequest:(_:number,key:string)=>accepted.get(key)};
  const durable={snapshot:(kind:unknown)=>kind===draft?undefined:doc,commit:async(fn:Function)=>{
    const old=doc.json;
    const value=await fn(tx);
    if(faults.write && accepted.size && old!==doc.json){doc.json=old;throw Error("disk")}
    return value;
  },conversation:(id:number)=>({id,abort:async()=>{
      if(faults.slow===id) await new Promise(resolve=>setTimeout(resolve,30));
      calls.push(id);
    },agent:()=>({model:{provider:base.provider,modelId:base.model},
    thinkingLevel:base.thinking,tools:rows.get(String(id))!.tools.map(name=>({name})),callable:[]})}),
    submission:()=>({status:()=>({status:"done"})}),getTask:()=>undefined};
  const open={durable,ready:()=>{},location:()=>location,objects:{agent:{granted:new Set(["archive","spawn"]),
    archiveAgent:({conversation:key}:{conversation:string})=>{
      if(faults.archive===key) throw Error("archive denied");
      rows.get(key)!.archived=true;
    }}},submit:(_:string,{requestId}:{requestId:string})=>{
      if(faults.before) throw Error("offline");
      const id=accepted.size+1;
      accepted.set(requestId,{id});
      return id;
    }};
  const held={things:new Map([[SkillsKind.name,[{workspace:"s",depth:0,ref:{granted:new Set(["read"]),user:{value:false},project:{value:false}}}]]])};
  function watch<T>(value:T){return {value,watch:()=>({value,stop:()=>{}})} as never}
  const access=()=>manager("s" as never,roles,watch({known:true,main:"9",location,model:base,conversations:rows}),
    watch(open),watch(held)).access(ctx);
  const send=async(key:string,text="work")=>JSON.parse(await (await access()).send("i0",text,key,{kind:"person"} as never));
  return {access,send,copy,doc,team,calls,faults,accepted,rows,held,open};
}
test("AC-02 recover acceptance after failed write without replay or rollback",async()=>{
  const f=fixture();
  f.faults.write=true;
  await assert.rejects(f.send("A"),/disk/);
  f.faults.write=false;
  assert.equal(JSON.parse(await (await f.access()).status()).members[0].submission,1);
  assert.equal((await f.send("A")).members[0].submission,1);
  await assert.rejects(f.send("A","different"));
  await f.send("B");
  assert.equal((await f.send("A")).members[0].submission,2);
  assert.equal(f.accepted.size,2);
  assert.ok(!f.doc.json.includes('"work"'));
});
test("AC-02 uncertain delivery blocks new keys until same-key retry",async()=>{
  const f=fixture();
  f.faults.before=true;
  await assert.rejects(f.send("A"));
  f.faults.before=false;
  await assert.rejects(f.send("B"));
  await f.send("A");
  assert.equal(f.accepted.size,1);
});
test("AC-03 reject ambiguous control without effects",async()=>{
  const f=fixture();
  for(const action of ["stop","archive"] as const){
    const ops=await f.access();
    for(const id of [""," ","missing"]) await assert.rejects(ops.control(action,id as never));
    for(const agentInstanceId of [""," ","missing",undefined]){
      await assert.rejects(ops.control(action,{scope:"instance",teamId:"t",agentInstanceId}));
    }
    await assert.rejects(ops.control(action,{scope:"team",teamId:"stale"}));
    await assert.rejects(ops.control(action,{scope:"team",teamId:"t",agentInstanceId:"i1"}));
    assert.deepEqual(f.calls,[]);
  }
});
test("AC-04 read and stop healthy member despite conflicting retirement",async()=>{
  const f=fixture();
  f.team.members[0].phase="closing";
  f.team.members[1].phase="pending";
  f.faults.owner=1;
  f.faults.archive="2";
  const old=f.doc.json=JSON.stringify(f.team);
  const ops=await f.access();
  const view=JSON.parse(await ops.status());
  assert.match(view.members[0].problem,/Owner mismatch/);
  assert.equal(f.doc.json,old);
  await ops.control("stop",{scope:"instance",teamId:"t",agentInstanceId:"i2"});
  assert.deepEqual(f.calls,[3]);
});
test("AC-04 and AC-08 isolate failures and retry interrupted archive before and after addAgent",async()=>{
  const f=fixture();
  f.team.members[0].phase="pending";
  f.team.members[1].phase="closing";
  f.doc.json=JSON.stringify(f.team);
  f.rows.delete("1");
  f.faults.owner=1;
  f.faults.archive="2";
  const archive=async()=>JSON.parse(await (await f.access()).control("archive",{teamId:"t",scope:"team"}));
  const result=await archive();
  assert.deepEqual(result.outcomes.map((o:{state:string})=>o.state),["error","error","archived"]);
  assert.deepEqual(f.calls,[2,3]);
  assert.equal(result.members[0].phase,"pending");
  f.faults.owner=0;
  f.faults.archive="";
  assert.ok((await archive()).members.every((m:{phase:string})=>m.phase==="archived"));
  assert.equal((await archive()).outcomes.length,0);
});
test("AC-05 preflight validates before touching local or inherited switches",async()=>{
  const f=fixture();
  const ops=await f.access();
  const row=f.held.things.get(SkillsKind.name)![0];
  row.ref.user.value=true;
  const selected=[{roleId:roles[0].id}];
  for(const workspace of ["s","parent"]){
    row.depth=workspace==="s"?0:-1;
    const before=native(f.held as never,"s" as never);
    assert.equal(before.local,workspace==="s");
    assert.deepEqual(JSON.parse(await ops.preflight(selected)),before);
    await assert.rejects(ops.preflight([{roleId:roles[0].id,override:{skills:["unknown"]}}]));
    assert.deepEqual(native(f.held as never,"s" as never),before);
  }
  f.open.objects.agent.granted.clear();
  await assert.rejects(ops.preflight(selected));
});
test("AC-06 reject unknown direct and nested capabilities",()=>{
  for(const role of roles){
    const c=resolve(role,base);
    const agent={model:{provider:c.provider,modelId:c.model},thinkingLevel:c.thinking,
      tools:c.tools.map(name=>({name})),callable:[{name:"pi__subagents__tools__answer"}]};
    assert.ok(matches(agent as never,c));
    for(const key of ["tools","callable"] as const){
      assert.ok(!matches({...agent,[key]:[...agent[key],{name:"bash"}]} as never,c));
    }
  }
});
test("AC-07 ambiguous or corrupt documents stay untouched",async()=>{
  const f=fixture();
  const [a,b]=f.team.members;
  for(const json of ["{",JSON.stringify({...f.team,schemaVersion:9}),JSON.stringify({...f.team,sessionId:"other"}),
    ...[{conversationId:a.conversationId},{agentInstanceId:a.agentInstanceId},{roleId:a.roleId},{phase:"other"},
      {teamId:"other"},{config:{...b.config,tools:["bash"]}}].map(change=>JSON.stringify({...f.team,members:[a,{...b,...change}]}))]){
    f.doc.json=json;
    const ops=await f.access();
    assert.match(JSON.parse(await ops.status()).problem,/Bindings unavailable/);
    await assert.rejects(ops.control("stop",{scope:"team",teamId:"t"}));
    assert.equal(f.doc.json,json);
    assert.deepEqual(f.calls,[]);
  }
});
test("AC-08 a slow stop and a middle owner failure leave other roles manageable",async()=>{
  const f=fixture(7);
  f.faults.slow=1;
  f.faults.owner=4;
  const ops=await f.access();
  const result=JSON.parse(await ops.control("stop",{scope:"team",teamId:"t"}));
  assert.deepEqual(f.calls,[1,2,3,5,6,7]);
  assert.equal(result.outcomes.length,7);
  assert.equal(result.outcomes[3].state,"error");
  assert.equal(result.members[6].problem,undefined);
});

test("P09 migration backs up v1 once and leaves retired roles inert",async()=>{
  const f=fixture();
  const old=f.team.members[1];
  old.phase="archived";
  old.roleId="removed";
  f.doc.json=JSON.stringify(f.team);
  const original=f.doc.json;
  await f.send("one");
  await f.send("two");
  assert.equal(f.copy.json,original);
  assert.equal(JSON.parse(f.doc.json).schemaVersion,2);
  assert.equal(JSON.parse(f.doc.json).members[1].roleId,"removed");
  await assert.rejects((await f.access()).create([{roleId:"removed"}]));
  f.doc.json=f.copy.json;
  assert.equal(JSON.parse(await (await f.access()).status()).members.length,3);
});
test("AC-16 retired request cannot deliver again",async()=>{
  const f=fixture();
  for(let i=0;i<70;i++) await f.send(String(i));
  assert.equal(JSON.parse(f.doc.json).members[0].deliveries.length,64);
  await assert.rejects(f.send("0"),/Retired/);
  assert.equal(f.accepted.size,70);
});

test("AC-13 status reads preserve action history and stale creates fail",async()=>{
  const f=fixture();
  const ops=await f.access();
  await f.send("once");
  await ops.control("stop",{scope:"instance",teamId:"t",agentInstanceId:"i0"});
  const before=f.doc.json;
  for(let i=0;i<2;i++){
    const member=JSON.parse(await ops.status()).members[0];
    assert.deepEqual(member.history.map((entry:{action:string})=>entry.action),["reserved","submitted","stopped"]);
  }
  await assert.rejects(ops.create([{roleId:roles[0].id}],"old"),/Team changed/);
  assert.equal(f.doc.json,before);
});
