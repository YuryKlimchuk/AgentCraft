import assert from "node:assert/strict";
import { test } from "node:test";
import { BACKGROUND_CONTEXT as ctx } from "@earendil-works/pi-roam/v1";
import type { Extension } from "@earendil-works/pi-roam/v1/worker";
import { HarnessPlugins, SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { catalog } from "../catalog.ts";
import { TOOL } from "../policy.ts";
import worker from "../worker.ts";

// Exercise the actual SDK extension. Only the host registry and conversation rows are simulated.
test("per-conversation prompt and loader on a shared worker", async () => {
  const [a,b] = catalog;
  const rows = new Map([a,b].map((p,i) => [String(i+1),{name:"ac-"+p.id,tools:[TOOL]}]));
  const registry = {value:{known:true,main:"0",conversations:rows}};
  const extensions: Extension[] = [];
  const self = {
    registry(key:unknown){assert.equal(key, SessionSettings); return registry;},
    contribute(key:unknown, values:Extension[]){assert.equal(key,HarnessPlugins); extensions.push(...values);}
  };
  worker.setup!({serve(_key:unknown,setup:Function){setup({},self);}} as never, self as never);
  const section = extensions[0].sections![0]!;
  const tool = extensions[0].tools![0]!;
  const prompt = (id:number) => section.render({conversationId:id} as never,ctx);
  assert.equal(await prompt(0),undefined);
  assert.ok((await prompt(1))?.includes(a.skills[0].description));
  assert.ok(!(await prompt(1))?.includes(b.skills[0].description));
  const call = (id:number) => tool.execute({name:a.skills[0].name} as never,{conversationId:id} as never,ctx);
  const [yes,no] = await Promise.all([call(1),call(2)]);
  assert.ok(JSON.stringify(yes).includes('"allowed":true'));
  assert.ok(JSON.stringify(no).includes('"allowed":false'));
  rows.delete("1");
  assert.ok(JSON.stringify(await call(1)).includes('"allowed":false'));
});

test("same conversation key in independent sessions, reuse and revocation", async () => {
  function session(role:string) {
    const row = {name:"ac-"+role,tools:[TOOL],archived:false};
    const value = {known:true,ended:false,main:"0",conversations:new Map([["1",row]])};
    const extensions: Extension[] = [];
    const self = {
      registry:()=>({value}),
      contribute:(_:unknown,items:Extension[])=>extensions.push(...items)
    };
    worker.setup!({serve(_:unknown,setup:Function){setup({},self);}} as never,self as never);
    const tool = extensions[0].tools![0]!;
    return {row,value,call:async (name:string)=>JSON.stringify(await tool.execute(
      {name,profile:"developer",conversationId:2} as never,{conversationId:1} as never,ctx))};
  }
  const [a,b] = catalog;
  const left = session(a.id), right = session(b.id);
  for (let i=0;i<3;i++) {
    const [yes,no] = await Promise.all([right.call(b.skills[0].name),left.call(b.skills[0].name)]);
    assert.ok(yes.includes(b.skills[0].body));
    assert.match(no,/"allowed":false/);
    assert.ok(!no.includes(b.skills[0].body));
  }
  left.row.archived=true;
  assert.match(await left.call(a.skills[0].name),/"allowed":false/);
  left.row.archived=false;
  left.value.ended=true;
  assert.match(await left.call(a.skills[0].name),/"allowed":false/);
});
