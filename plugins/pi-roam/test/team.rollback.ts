import {test} from "node:test";
import assert from "node:assert/strict";
import {join} from "node:path";
import {cpSync,mkdirSync,mkdtempSync,renameSync,rmSync,readFileSync,writeFileSync} from "node:fs";
import {homedir,tmpdir} from "node:os";
import {BACKGROUND_CONTEXT,until,withTicks,withAbortSignal,type FolderPath} from "@earendil-works/pi-roam/v1";
import {ThisDevice,type MachineId} from "@earendil-works/pi-roam/v1/environments";
import {OneThing,Things,makeThing} from "@earendil-works/pi-roam/v1/server";
import {SkillsKind} from "@earendil-works/pi-roam/v1/prompt";
import {testServer,owner,testHarness,builtInPlugin,TEST_MODEL_PROVIDER} from "@earendil-works/pi-roam/v1/testing";
import {Management} from "../team/plugin.ts";
import {packTeam} from "../package-team.ts";

test("R14 cold profile upgrade and rollback on a real session worker",async t=>{
  const ctx=withAbortSignal(AbortSignal.timeout(60000),BACKGROUND_CONTEXT);
  const legacy=join(import.meta.dirname,"../legacy-team");
  const old=(await import(join(legacy,"plugin.ts"))).Management as typeof Management;
  const tmp=mkdtempSync(join(tmpdir(),"rollback-"));
  const folder=join(tmp,"work") as FolderPath;
  mkdirSync(folder);
  const privateDir=join(homedir(),".agentcraft-team");
  assert.ok(homedir().startsWith("/private/tmp/ac."));
  mkdirSync(privateDir,{recursive:true,mode:0o700});
  const sentinel=join(privateDir,"rollback-probe");
  writeFileSync(sentinel,"old");
  const options={plugins:[TEST_MODEL_PROVIDER]};
  let server=await testServer(options,ctx);
  t.after(async()=>{await server.close(BACKGROUND_CONTEXT);rmSync(tmp,{recursive:true,force:true})});
  const installed=join(server.userRoot,"agentcraft-team");
  cpSync(legacy,installed,{recursive:true});
  await server.apply(ctx);
  const machine=await server.host.root(async c=>await until((await c.get(OneThing,{kind:ThisDevice.name})).thing,id=>!!id,c) as MachineId,ctx);
  const h=await testHarness(server,{plugins:[installed,...["environments","subagents","tools","mentions","prompt"].map(builtInPlugin)],
    settings:"agent thing",location:{machine,folder}},ctx);
  const by=await owner(server,ctx);
  await server.host.root(async c=>makeThing(await c.get(Things,{}),SkillsKind,{workspace:h.workspace,name:"Skills",
    input:{user:false,project:false},by:{kind:"person",person:by.person}},c),ctx);
  await h.close(ctx);
  async function run(contract:typeof Management,create=false){
    const client=await server.client(by,ctx);
    return client.root(async c=>{
      const api=withTicks(await c.get(contract,{session:h.session}),"configure")!;
      const roles=contract===old?[{roleId:"analyst"}]:[{roleId:"analyst"},{roleId:"developer"}];
      const data=JSON.parse(create?await api.create({roles},c):await api.status({},c));
      assert.equal(data.members.length,contract===old?1:2);
      if(contract!==old) assert.equal(data.bindingsVersion,2);
      return data.members[0];
    },ctx);
  }
  const member=await run(old,true);
  assert.equal(member.phase,"ready");
  const dataDir=server.dataDir;
  await server.stop(ctx);
  const backup=join(tmp,"backup");
  cpSync(dataDir,backup,{recursive:true,verbatimSymlinks:true});
  cpSync(privateDir,join(tmp,"journal"),{recursive:true});
  renameSync(installed,join(tmp,"previous"));
  packTeam(installed);
  writeFileSync(sentinel,"new");
  server=await testServer({...options,dataDir},ctx);
  const upgraded=await run(Management,true);
  assert.equal(upgraded.agentInstanceId,member.agentInstanceId);
  assert.equal(upgraded.conversationId,member.conversationId);
  server=await server.restart(ctx);
  assert.equal((await run(Management)).conversationId,member.conversationId);
  const clients=await Promise.all([server.client(by,ctx),server.client(by,ctx)]);
  await clients[0].root(async c=>{
    const api=withTicks(await c.get(Management,{session:h.session}),"configure")!;
    await api.control({action:"archive",scope:"team",teamId:upgraded.teamId},c);
  },ctx);
  const attempts=await Promise.allSettled(clients.map(client=>client.root(async c=>{
    const api=withTicks(await c.get(Management,{session:h.session}),"configure")!;
    return api.execution({action:"start",mode:"SUPERVISED",version:0,goal:"Reconnect",criteria:"One task",flow:"feature"},c);
  },ctx)));
  assert.equal(attempts.filter(x=>x.status==="fulfilled").length,1);
  const inspect=async()=> (await server.client(by,ctx)).root(async c=>{
    const api=withTicks(await c.get(Management,{session:h.session}),"configure")!;
    return JSON.parse(await api.execution({action:"inspect",version:0},c));
  },ctx);
  const original=await inspect();
  assert.equal(original.tasks.length,1);
  server=await server.restart(ctx);
  const resumed=await inspect();
  assert.equal(resumed.owner,original.owner);
  assert.equal(resumed.tasks.length,1);
  assert.equal(resumed.tasks[0].id,original.tasks[0].id);
  await server.stop(ctx);
  renameSync(dataDir,join(tmp,"new-data"));
  renameSync(privateDir,join(tmp,"new-journal"));
  cpSync(backup,dataDir,{recursive:true,verbatimSymlinks:true});
  cpSync(join(tmp,"journal"),privateDir,{recursive:true});
  server=await testServer({...options,dataDir},ctx);
  assert.equal(readFileSync(sentinel,"utf8"),"old");
  assert.equal(JSON.parse(readFileSync(join(server.userRoot,"agentcraft-team/plugin.json"),"utf8")).version,"1.0.0");
  const restored=await run(old);
  assert.equal(restored.agentInstanceId,member.agentInstanceId);
  assert.equal(restored.conversationId,member.conversationId);
  assert.equal(restored.phase,"ready");
});

test("SDK releases configuration watchers after repeated server shutdown",async t=>{
  const count=()=>process.getActiveResourcesInfo().filter(x=>x==="FSEventWrap" || x==="FSWatcher").length;
  const before=count(),series=[];
  const resources=()=>process.getActiveResourcesInfo().reduce<Record<string,number>>((acc,key)=>{
    acc[key]=(acc[key]??0)+1;
    return acc;
  },{});
  for(let i=0;i<3;i++){
    const server=await testServer({plugins:[TEST_MODEL_PROVIDER]},BACKGROUND_CONTEXT);
    const during=count();
    if(!i)t.diagnostic("open resources "+JSON.stringify(resources()));
    await server.close(BACKGROUND_CONTEXT);
    await new Promise(resolve=>setTimeout(resolve,150));
    series.push([during,count()]);
  }
  t.diagnostic("watch resources baseline="+before+" [active,closed]="+JSON.stringify(series));
  assert.equal(series.at(-1)![1],before);
});
