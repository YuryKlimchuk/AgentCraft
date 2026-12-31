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
    await seen("1.1.2");
    const choose=async(id:string)=>b.evaluate("document.querySelector('dialog [data-role="+id+"]').click()");
    const empty=async()=>{
      assert.equal(await b.evaluate("document.querySelectorAll('dialog [data-role]:checked').length"),0,"AC-18 empty selection");
      assert.equal(await b.evaluate("[...document.querySelectorAll('dialog button')].some(b=>b.disabled && b.innerText==='Add selected (0)')"),true);
    };
    await empty();
    await choose("analyst");
    await setOverrides('{"analyst":{"skills":["missing"]}}');
    await click("Add selected (1)");
    await seen("Skill outside the role catalog");
    assert.equal(await b.evaluate("document.body.innerText.includes('Refresh first.')"),false);
    await setOverrides('{"analyst":{"model":"agentcraft-unavailable-model"}}');
    await click("Add selected (1)");
    await seen("analyst · error");
    await seen(local?"Restore Home to true and Project to false":"Remove the new session Skills override");
    await setOverrides("{}");
    await choose("developer");
    await click("Add selected (2)");
    await seen("developer · ready");
    const ids=()=>b.evaluate("[...document.querySelectorAll('article > p')].filter(p=>p.innerText.startsWith('ID ')).slice(0,2).map(p=>p.innerText).join('|')");
    const original=await ids();
    assert.ok(original);
    await click("Close");
    await wait("!document.querySelector('dialog.agentcraft')");
    await wait("document.activeElement?.innerText==='Manage team'");
    await click("Manage team");
    await seen("My Team (2)");
    await wait("document.querySelector('[aria-label=\"Team members\"]')?.innerText.includes('2')");
    await seen("Available Agents (5)");
    await click("Refresh status and results");
    await empty();
    for(const viewport of [DESKTOP,{width:360,height:800,phone:true},{width:390,height:844,phone:true}]){
      await b.size(viewport);
      await b.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
      assert.ok(await b.evaluate("(()=>{const d=document.querySelector('dialog');return d.scrollWidth<=d.clientWidth && d.getBoundingClientRect().right<=innerWidth})()"));
      await b.screenshot("/private/tmp/ac-after-"+viewport.width+".png");
    }
    await b.size(DESKTOP);
    await b.evaluate("document.querySelector('dialog').style.zoom='2'");
    await wait("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth");
    await b.screenshot("/private/tmp/ac-after-zoom.png");
    await b.evaluate("document.querySelector('dialog').style.zoom='1'");
    const result="[...document.querySelectorAll('dialog article > pre')].some(x=>x.innerText==='ok')";
    await b.evaluate(`(()=>{
      const el=document.querySelector('textarea[placeholder="Task"]');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(el,"Task");
      el.dispatchEvent(new Event("input",{bubbles:true}));
    })()`);
    await click("Send task");
    await click("Refresh status and results");
    await wait(result);
    await empty();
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
    await empty();
    await seen("My Team (2)");
    await wait("document.querySelector('[aria-label=\"Team members\"]')?.innerText.includes('2')");
    await seen("Available Agents (5)");
    assert.equal(await ids(),original);
    await choose("architect");
    await click("Add selected (1)");
    await seen("My Team (3)");
    await seen("Available Agents (4)");
    assert.equal(await ids(),original);
    await empty();
    await click("Add all (4)");
    await click("Confirm add all (4)");
    await seen("My Team (7)");
    await seen("Available Agents (0)");
    await empty();
    await wait(result);
    await click("Archive team");
    await click("Confirm archive");
    await seen("analyst · archived");
    await seen("Available Agents (7)");
    await empty();
    const openExecution=async()=>{
      await seen("Project execution");
      await b.evaluate("[...document.querySelectorAll('dialog summary')].find(x=>x.innerText.includes('Project execution')).click()");
      await click("Load project");
    };
    await openExecution();
    await seen("Start task");
    await b.evaluate(`(()=>{
      for(const field of ["Goal","Criteria"]){
        const el=[...document.querySelectorAll("dialog label")].find(x=>x.innerText.trim()===field).querySelector("textarea");
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(el,"Disconnected "+field);
        el.dispatchEvent(new Event("input",{bubbles:true}));
      }
    })()`);
    await click("Start task");
    await seen("Disconnected Goal · SUPERVISED");
    await click("Close");
    await b.open("about:blank");
    // The test provider returns "ok". Four invalid documents must exhaust
    // the rework budget with no client present and let the worker idle out.
    for(let i=0;i<150 && (await page.server.workers(ctx))[h.session];i++)
      await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal((await page.server.workers(ctx))[h.session],undefined);
    await page.open(path);
    await click("Manage team");
    await openExecution();
    await seen("Disconnected Goal · SUPERVISED · BLOCKED");
    await seen("QG-REQUIREMENTS-STRUCTURE");
    await seen("attempt 5");
  }finally{await h.close(ctx);await page.close(ctx)}
});
