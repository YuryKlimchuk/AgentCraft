import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync,rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKGROUND_CONTEXT as ctx,until,type FolderPath } from "@earendil-works/pi-roam/v1";
import { ThisDevice,type MachineId } from "@earendil-works/pi-roam/v1/environments";
import { SkillsKind } from "@earendil-works/pi-roam/v1/prompt";
import { OneThing,Things,makeThing } from "@earendil-works/pi-roam/v1/server";
import { openPage,DESKTOP,owner,person,testHarness,TEST_MODEL_PROVIDER,builtInPlugin,type TestHarness } from "@earendil-works/pi-roam/v1/testing";

import { packTeam } from "../package-team.ts";

for(const [role,local] of [["editor",false],["editor",true],["viewer",false]] as const) test("Team dialog as "+role+" local="+local,{timeout:60000},async t=>{
  const folder=mkdtempSync(join(tmpdir(),"team-ui-")) as FolderPath;
  const dir=join(folder,"agentcraft-team");
  packTeam(dir);
  let h!:TestHarness;
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const page=await openPage({plugins:[dir,TEST_MODEL_PROVIDER],viewport:DESKTOP,ownServer:"Session worker restart",
    as:async(server,c)=>{
      const machine=await server.host.root(async root=>{
        const ref=await root.get(OneThing,{kind:ThisDevice.name});
        return await until(ref.thing,id=>id!=="",root) as MachineId;
      },c);
      h=await testHarness(server,{plugins:[dir,...["environments","subagents","tools","mentions","prompt"].map(builtInPlugin)],
        settings:"agent thing",location:{machine,folder}},c);
      if(local){
        const by=await owner(server,c);
        await server.host.root(async root=>makeThing(await root.get(Things,{}),SkillsKind,{
          workspace:h.workspace,name:"Skills",input:{user:true,project:false},by:{kind:"person",person:by.person}
        },root),c);
      }
      return person(server,{name:"Test "+role,in:[h.workspace],role},c);
    }},ctx);
  try{
    const b=page.browser;
    const pi=await page.server.host.root(async c=>(await c.get(Things,{})).pi({},c),ctx);
    const path="/w/"+pi+"/"+h.session+"?app=pi.coding.app";
    const wait=async(expression:string)=>{
      for(let i=0;i<100;i++){
        if(await b.evaluate(expression)) return;
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      assert.fail(JSON.stringify(b.errors).slice(-1800)+expression+"\n"+await b.evaluate("document.body.innerText.slice(-1600)"));
    };
    const seen=(text:string)=>wait("document.querySelector('dialog[open]')?.innerText.includes("+JSON.stringify(text)+")");
    const click=async(text:string)=>{
      const button="[...document.querySelectorAll('button')].find(x=>x.innerText==="+JSON.stringify(text)+" && !x.disabled)";
      await wait("!!"+button);
      await b.evaluate(button+".click()");
    };
    await h.close(ctx);
    await page.open(path);
    await click("Manage team");
    if(role==="viewer"){
      await seen("Session editor access required");
      assert.equal(await b.evaluate("!!document.querySelector('dialog fieldset')"),false);
      return;
    }
    const setOverrides=async(value:string)=>b.evaluate(`(()=>{
      const el=document.querySelector("dialog details textarea");
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(el,${JSON.stringify(value)});
      el.dispatchEvent(new Event("input",{bubbles:true}));
    })()`);
    await seen("Business Analyst");
    await setOverrides('{"analyst":{"skills":["missing"]}}');
    await click("Create or add selected roles");
    await seen("Skill outside the role catalog");
    assert.equal(await b.evaluate("document.body.innerText.includes('Refresh first.')"),false);
    await b.evaluate("[...document.querySelectorAll('dialog input[type=checkbox]')].slice(1).forEach(el=>el.click())");
    await setOverrides('{"analyst":{"model":"agentcraft-unavailable-model"}}');
    await click("Create or add selected roles");
    await seen("analyst · error");
    await seen(local?"Restore Home to true and Project to false":"Remove the new session Skills override");
    await b.evaluate("[...document.querySelectorAll('dialog input[type=checkbox]')].filter(el=>!el.checked).forEach(el=>el.click())");
    await setOverrides("{}");
    await click("Create or add selected roles");
    await seen("developer · ready");
    await click("Create or add selected roles");
    await seen("developer · reused");
    const result="[...document.querySelectorAll('dialog article > pre')].some(x=>x.innerText==='ok')";
    await b.evaluate(`(()=>{
      const el=document.querySelector('textarea[placeholder="Task"]');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(el,"Task");
      el.dispatchEvent(new Event("input",{bubbles:true}));
    })()`);
    await click("Send task");
    await click("Refresh status and results");
    await wait(result);
    await click("Stop team");
    await seen("analyst · stopped");
    assert.equal((await page.server.workers(ctx))[h.session]?.status,"running");
    await b.open("about:blank");
    for(let i=0;i<60 && (await page.server.workers(ctx))[h.session];i++)
      await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal((await page.server.workers(ctx))[h.session],undefined);
    await page.open(path);
    await click("Manage team");
    await wait(result);
    await click("Archive team");
    await click("Confirm archive");
    await seen("analyst · archived");
  }finally{await h.close(ctx);await page.close(ctx)}
});
