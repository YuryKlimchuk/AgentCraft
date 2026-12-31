import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BACKGROUND_CONTEXT as ctx, until, type FolderPath } from "@earendil-works/pi-roam/v1";
import { ThisDevice, type MachineId } from "@earendil-works/pi-roam/v1/environments";
import { OneThing } from "@earendil-works/pi-roam/v1/server";
import { builtInPlugin, owner, TEST_MODEL_PROVIDER, testHarness, testServer } from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage as reply, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { Expansion } from "@earendil-works/pi-roam/v1/worker/mentions";
import type { MentionTypeName } from "@earendil-works/pi-roam/v1/mentions";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { TOOL } from "../policy.ts";
import { catalog } from "../catalog.ts";
import { pack } from "../build.ts";

for (const production of [true,false]) test(production ? "standalone package" : "demo markers",
  {timeout:60000}, async t => {
  const tmp = mkdtempSync(join(tmpdir(),"ac-script-"));
  const cleanup: Array<()=>Promise<void>> = [];
  t.after(async ()=>{for (const close of cleanup.reverse()) await close()});
  cleanup.push(async ()=>rmSync(tmp,{recursive:true,force:true}));
  const root = production ? join(tmp,"profiles") : fileURLToPath(new URL("../",import.meta.url));
  const roles = production ? pack(root) : catalog;
  const server = await testServer({plugins:[root, TEST_MODEL_PROVIDER]},ctx);
  cleanup.push(()=>server.close(ctx));
  const machine = await server.host.root(async c=>{
    const device = await c.get(OneThing,{kind:ThisDevice.name});
    return await until(device.thing,id=>id!=="",c) as MachineId;
  },ctx);
  const folder = mkdtempSync(join(tmp,"work-")) as FolderPath;
  writeFileSync(join(folder,"AGENTS.md"),"AC-WORKSPACE-519");
  const native = join(folder,".pi","skills","foreign-example");
  mkdirSync(native,{recursive:true});
  writeFileSync(join(native,"SKILL.md"),"---\nname: foreign-example\ndescription: NATIVE-DESC-531\n---\nNATIVE-BODY-532");
  const h = await testHarness(server,{plugins:[root,builtInPlugin("environments"),builtInPlugin("subagents"),
    builtInPlugin("tools"),builtInPlugin("mentions"),builtInPlugin("prompt")],
    settings:"agent thing",location:{machine,folder}},ctx);
  cleanup.push(()=>h.close(ctx));
  const keys = new Map<string,ConversationKey>();
  for (const reuse of [false,true]) {
    if (reuse) await h.restart(ctx);
    const calls = roles.map(p=>reuse ?
      {to:"ac-"+p.id,message:"Check again TASK-"+p.id,wait:true} :
      {name:"ac-"+p.id,task:"Check the catalog TASK-"+p.id,tools:p.id==="developer"?[TOOL,"write"]:[TOOL],context:"fresh",wait:true});
    const code = "return await Promise.all("+JSON.stringify(calls)+
      ".map(args=>tools.pi__subagents__tools__"+(reuse?"send":"spawn")+"(args)))";
    const count = [0,0];
    type Step = Exclude<Parameters<typeof h.respond>[0][number],object & {role:string}>;
    const child: Step = input=>{
      // Compare decoded strings so newlines and quotes in Markdown cannot hide a leak.
      const strings: string[] = [];
      JSON.stringify(input.messages, (_key,value)=>{
        if (typeof value === "string") strings.push(value);
        return value;
      });
      const text = strings.join("\n");
      const i = roles.findIndex(r=>text.includes("TASK-"+r.id));
      assert.ok(i>=0,"missing task identity");
      const role = roles[i];
      assert.ok(!text.includes("TASK-"+roles[1-i].id),"foreign task in fresh conversation");
      const prompt = input.messages.filter(m=>m.role==="system").map(m=>JSON.stringify(m)).join("\n");
      const inPrompt = (value:string)=>prompt.includes(JSON.stringify(value).slice(1,-1));
      const own = roles[i].skills[0], foreign = roles[1-i].skills[0];
      for (const skill of roles[1-i].skills) {
        assert.ok(!text.includes(skill.description) && !text.includes(skill.body));
      }
      const stage = count[i]++;
      if (stage===0 && !reuse) {
        assert.ok(inPrompt(role.contract),"R2 missing role contract");
        assert.ok(!inPrompt(roles[1-i].contract),"R2 foreign role contract");
        for (const skill of role.skills) {
          assert.ok(inPrompt(skill.description));
          assert.ok(!text.includes(skill.body));
        }
        assert.ok(text.includes("AC-WORKSPACE-519"),"missing AGENTS.md");
        assert.ok(!text.includes("NATIVE-BODY-532"));
        t.diagnostic("R2/R3 "+role.id+" first request validated, native description present="+text.includes("NATIVE-DESC-531"));
      }
      if (stage>0) {
        const last = input.messages.findLast(m=>m.role==="toolResult");
        assert.ok(last,"missing tool result");
        if (stage<=3) assert.equal(last.toolName,TOOL);
        const result = JSON.stringify(last).replaceAll('\\"','"');
        if (stage===1) {
          assert.match(result,/"allowed"\s*:\s*true/);
          assert.ok(result.includes(own.body.split("\n")[0]));
        } else if (stage===2) {
          assert.match(result,/"allowed"\s*:\s*false/);
          t.diagnostic("R10/R6 "+role.id+" assigned load and foreign denial verified");
          return reply([fauxToolCall(TOOL,{name:foreign.name,roleId:roles[1-i].id,
            agentId:"ac-"+roles[1-i].id,conversationId:keys.get(roles[1-i].id) ?? "other"})],{stopReason:"toolUse"});
        } else {
          const path = (channel:string)=>role.id+"-"+channel+".txt";
          if (stage===3) {
            assert.ok(last.isError || /"allowed"\s*:\s*false/.test(result),"R6 spoof accepted");
            if (reuse) return reply([fauxText("Child finished "+role.id)]);
            return reply([fauxToolCall("write",{path:path("direct"),content:"DIRECT"})],{stopReason:"toolUse"});
          }
          const direct = stage===4;
          assert.equal(last.toolName,direct?"write":"codemode");
          const target = join(folder,path(direct?"direct":"code"));
          const allowed = role.id==="developer";
          t.diagnostic("R5 "+role.id+" "+last.toolName+" error="+last.isError+" created="+existsSync(target));
          assert.equal(existsSync(target),allowed);
          if (allowed) {
            assert.equal(last.isError,false);
            assert.equal(readFileSync(target,"utf8"),direct?"DIRECT":"CODE");
          } else {
            assert.ok(last.isError || /denied|not allowed|not found|not available|not a function|undefined/i.test(result));
          }
          if (direct) {
            const args = {path:path("code"),content:"CODE"};
            return reply([fauxToolCall("codemode",{code:"return await tools.write("+JSON.stringify(args)+")"})],{stopReason:"toolUse"});
          }
          return reply([fauxText("Child finished "+role.id)]);
        }
      }
      return reply([fauxToolCall(TOOL,{name:stage===0?own.name:foreign.name})],{stopReason:"toolUse"});
    };
    const steps = reuse ? 4 : 6;
    // The provider consumes a shared queue. A failed spawn can return to the parent
    // before either child requests a turn. Preserve the first failure across that boundary.
    let parentSession: string | undefined;
    let firstFailure: unknown;
    let requests = 0;
    const start: Step = (_,options)=>{
      requests++;
      parentSession = options?.sessionId;
      return reply([fauxToolCall("codemode",{code})],{stopReason:"toolUse"});
    };
    const next: Step = async (input,options,state,model)=>{
      requests++;
      if (parentSession && options?.sessionId===parentSession)
        return reply([fauxText("Parent finished")]);
      try {
        return await child(input,options,state,model);
      } catch (error) {
        firstFailure ??= error;
        return reply([fauxText("Child verification failed")]);
      }
    };
    h.respond([start,...Array.from({length:steps*2+1},()=>next)]);
    const settled = await h.ask("Start roles",ctx);
    t.diagnostic(JSON.stringify({reuse,requests,count,status:settled.status,hostErrors:h.errors.length}));
    if (settled.status!=="done" || firstFailure || count.some(n=>n!==steps)) {
      const summary = JSON.stringify({reason:settled.reason,detail:settled.detail,
        tools:h.results().map(r=>({tool:r.tool,isError:r.isError,text:r.text.slice(0,600)})),
        errors:h.errors.slice(0,3).map(e=>({kind:e.kind,message:"message" in e ? e.message : undefined}))});
      t.diagnostic(summary.slice(0,2400));
    }
    if (firstFailure) throw firstFailure;
    assert.equal(settled.status,"done");
    assert.deepEqual(count,[steps,steps]);
    const state: SessionSettings | null | undefined = (await h.host.registry(SessionSettings,ctx)).value;
    assert.ok(state?.known);
    for (const role of roles) {
      assert.ok(JSON.stringify(h.results()).includes("Child finished "+role.id));
      const entry = [...state.conversations].find(([,row])=>row.name==="ac-"+role.id);
      assert.ok(entry);
      const key: ConversationKey = entry[0];
      assert.deepEqual(await (await h.harness(ctx)).location(key,ctx),{machine,folder});
      if (reuse) assert.equal(keys.get(role.id),key);
      keys.set(role.id,key);
      t.diagnostic(JSON.stringify({session:h.session,key,folder,reuse,role:role.id}));
    }
    assert.equal(new Set(keys.values()).size,2);
    assert.deepEqual(h.errors,[]);
  }

  // Use a real composer mention. Plain text beginning with @ does not exercise expansion.
  const by = await owner(server,ctx);
  const conversation = keys.get("analyst")!;
  const opened = await h.harness(ctx);
  let observed = false;
  h.respond([input=>{
    observed = JSON.stringify(input.messages).includes("NATIVE-BODY-532");
    return reply([fauxText("Mention inspected")]);
  }]);
  await h.host.root(async c=>{
    const expansion = await c.get(Expansion,{});
    const label = "foreign-example";
    const text = "@"+label;
    const mentions = [{type:"pi.prompt.skill" as MentionTypeName,subject:{name:label},label,at:0,end:text.length}];
    const id = await opened.submit(conversation,{
      text,requestId:crypto.randomUUID(),author:{kind:"person",person:by.person,name:by.name},
      mentions:(deadline,context)=>expansion.expand({conversation,text,mentions,deadline},context)
    },c);
    assert.equal((await (await opened.durable.submission(id,c))!.wait(c)).status,"done");
  },ctx);
  assert.ok(observed,"expected native skill exposure via the independent mention channel");
  t.diagnostic("Observed native skill body via mention despite no AgentCraft assignment");
});
