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

const scrollDialog=`(()=>{
  const dialog=document.querySelector("dialog[open]");
  const body=dialog.querySelector("[data-scroll-body]");
  const close=dialog.querySelector("header button");
  const before=close.getBoundingClientRect();
  body.scrollTop=body.scrollHeight;
  const after=close.getBoundingClientRect();
  return before.top===after.top && after.top>=0 && after.bottom<=body.getBoundingClientRect().top &&
    body.scrollTop+body.clientHeight>=body.scrollHeight-1 && body.scrollWidth<=body.clientWidth &&
    dialog.scrollHeight<=dialog.clientHeight+1 && body.getBoundingClientRect().bottom<=innerHeight;
})()`;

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
      const el=document.querySelector("dialog details textarea:not([aria-label])");
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(el,${JSON.stringify(value)});
      el.dispatchEvent(new Event("input",{bubbles:true}));
    })()`);
    await seen("Business Analyst");
    await seen("1.2.0");
    const queueSummary="[...document.querySelectorAll('dialog summary')].find(x=>x.innerText.includes('Task queue')).click()";
    await b.evaluate(queueSummary);
    await click("Add task");
    await seen("Requires task 1");
    await click("Remove last task");
    await b.evaluate(queueSummary);
    if(local){
      await b.evaluate("[...document.querySelectorAll('dialog summary')].find(x=>x.innerText.includes('Team settings')).click()");
      await b.type('dialog input[aria-label="Repository URL"]',"https://github.com/fixture/pilot");
      await b.type('dialog input[aria-label="Credential variable name"]',"AGENTCRAFT_PILOT_TOKEN");
      await click("Save task source");
      await seen("Team settings · https://github.com/fixture/pilot");
      await seen("Team profile · Session defaults");
      await b.evaluate("[...document.querySelectorAll('dialog summary')].find(x=>x.innerText.includes('Team profile')).click()");
      await b.type('dialog input[aria-label="New profile name"]',"Pilot");
      await click("Save as new profile");
      await wait("!!document.querySelector('dialog option[value=Pilot]')");
      await b.evaluate(`(()=>{
        const el=document.querySelector('dialog select[aria-label="Project profile"]');
        el.value="Pilot";el.dispatchEvent(new Event("change",{bubbles:true}));
      })()`);
      await seen("Team profile · Pilot");
      await seen("Team settings · https://github.com/fixture/pilot");
    }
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
      assert.ok(await b.evaluate(scrollDialog));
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

import {sessionOf,withTicks,type SessionId} from "@earendil-works/pi-roam/v1";
import {Management} from "../team/plugin.ts";
import type {Command} from "../team/tasks.ts";
import {makeWorkspace} from "@earendil-works/pi-roam/v1/server";
import {SessionWorkspace} from "@earendil-works/pi-roam/v1/sessions";
import {testModelProvider,callAnswer} from "@earendil-works/pi-roam/v1/testing";
import {readFileSync} from "node:fs";

for(const grouped of [false,true]) test(grouped?"BUG-02 three questions in desktop and mobile Chrome":"EstBot composer without Manage team", {timeout:90000},async t=>{
  const folder=mkdtempSync(join(tmpdir(),"estbot-")) as FolderPath;
  const dir=join(folder,"agentcraft-team");
  packTeam(dir);
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const goal="Хочу Telegram-бота, чтобы мастер составлял смету из материалов и работ и отправлял клиенту PDF. Подписку рассмотрим позже";
  const draft={goal,flow:"feature",product:true,criteria:"Смета и PDF",proposals:"Дробные количества",questions:"Нужна ли история смет?"};
  const brief=readFileSync(join(import.meta.dirname,"../../../skills/product/business-outcomes/examples/product-brief.md"),"utf8")
    .replace(/^# .*/,"# EstBot · Сметы для мастеров")
    .replace(/## Problem and goal[\s\S]*?## Success criteria/,"## Problem and goal\n\nПодготовить смету в Telegram.\n\n## Users and evidence\n\nЧастные мастера, нужна проверка спроса.\n\n## Alternatives\n\nРучная смета.\n\n## MVP scope\n\n### In scope\n\n- Материалы, работы и PDF.\n\n### Out of scope\n\n- Подписка.\n\n## Priorities\n\n1. Составить смету.\n\n## Success criteria")
    .replace(/\| B-01[\s\S]*/,"| B-01 | pre-release | 10 мастеров | Выпуск PDF | Нет данных до запуска | 8 из 10 | 5 минут | Проверка PDF |\n| B-02 | post-release | Мастера | Повторный заказ | Нет данных до запуска | 20% | 7 дней | Опрос |\n\n## Risks and assumptions\n\nНужно проверить спрос.\n\n## Decisions\n\nПодписка отложена.");
  let path="",session!:SessionId;
  const page=await openPage({plugins:[dir,TEST_MODEL_PROVIDER],viewport:{width:390,height:844,phone:true},ownServer:"EstBot",as:async(server,c)=>{
    const by=await owner(server,c);
    const pi=await server.host.root(async root=>(await root.get(Things,{})).pi({},root),c);
    const provider=await testModelProvider(server,{workspace:pi,by,script:[
      callAnswer("agentcraft_propose_task",draft),"[PERSONAL] Черновик готов.",
      ...(grouped?[JSON.stringify({questions:[1,2,3].map(i=>({question:"Уточнение "+i+"?",options:["Да","Нет"],consequences:"Уточняем MVP"}))})]:[]),
      JSON.stringify({artifact:brief,message:"[PERSONAL] Готово"}),
      JSON.stringify({artifact:brief.replace("- Материалы","- История смет.\n- Материалы")}),
      JSON.stringify({question:"Округлять строки или итог?",options:["Строки","Итог"],consequences:"Суммы могут различаться."})
    ]},c);
    await server.host.root(async root=>{
      const machine=await until((await root.get(OneThing,{kind:ThisDevice.name})).thing,id=>!!id,root) as MachineId;
      const things=await root.get(Things,{});
      const author={kind:"person" as const,person:by.person};
      const {workspace}=await makeWorkspace(things,SessionWorkspace,{workspace:pi,name:"EstBot",input:{
        model:{provider,model:"faux-1" as never,thinking:"off"},location:{kind:"folder",location:{machine,folder}}},by:author},root);
      await makeThing(things,SkillsKind,{workspace,name:"Skills",input:{user:true,project:false},by:author},root);
      session=sessionOf(workspace);
      path="/w/"+pi+"/"+session+"?app=pi.coding.app";
    },c);
    return by;
  }},ctx);
  const b=page.browser;
  const wait=async(expression:string)=>{
    for(let i=0;i<120;i++){
      if(await b.evaluate(expression))return;
      await new Promise(resolve=>setTimeout(resolve,125));
    }
    await b.screenshot("/private/tmp/estbot-problem.png");
    assert.fail(expression+" "+JSON.stringify(b.errors).slice(-600)+" "+await b.evaluate("document.body.innerText.slice(-900)"));
  };
  const seen=(s:string)=>wait("document.querySelector('.ac-chat')?.innerText.includes("+JSON.stringify(s)+")");
  const click=async(s:string)=>{
    const find="[...document.querySelectorAll('.ac-chat button')].find(x=>x.innerText==="+JSON.stringify(s)+" && !x.disabled && x.offsetWidth)";
    await wait("!!"+find);await b.evaluate(find+".click()");
  };
  try{
    await page.open(path);
    await wait("!!document.querySelector('[contenteditable=true]')");
    await b.type("[contenteditable=true]",goal);await b.click("[data-composer-send]");
    await seen("Запустить");
    const by=await owner(page.server,ctx);
    const client=async(user:typeof by)=>{
      const host=await page.server.client(user,ctx);
      return (cmd:Command)=>host.root(async c=>{
        const api=withTicks(await c.get(Management,{session}),"configure");
        assert.ok(api,"Editor required");
        return JSON.parse(await api.execution(cmd,c));
      },ctx);
    };
    const first=await client(by);
    const read={action:"card",version:0} as const;
    assert.equal((await first(read)).proposal.goal,goal);
    await click("Настроить Skills");
    await click("Подтвердить отключение");
    await wait("![...document.querySelectorAll('.ac-chat button')].some(x=>x.innerText.includes('отключение'))");
    await click("Изменить");
    await seen("Критерии для запуска");
    const toggleSpec="[...document.querySelectorAll('.ac-chat label')].find(x=>x.innerText.includes('OpenSpec')).querySelector('input').click()";
    await b.evaluate(toggleSpec);
    await seen("Этапы и результат · 10");
    await b.evaluate(toggleSpec);
    await seen("Этапы и результат · 8");
    await click("Готово");
    await b.screenshot("/private/tmp/estbot-draft.png");
    await click("Запустить");
    await seen("1/8 · Product Owner");
    await b.open("about:blank");
    await new Promise(resolve=>setTimeout(resolve,2500));
    if(grouped) await b.size(DESKTOP);
    await page.open(path);
    if(grouped){
      await seen("Ожидают ответа · 3");
      const revision=(await first(read)).revision;
      await click("Схема работы · 1/8");
      const diagram='.ac-chat dialog[open] nav';
      await wait("document.querySelectorAll('"+diagram+" button').length===8");
      assert.ok(await b.evaluate("document.querySelector('"+diagram+" [aria-current=step]').innerText.includes('Ожидает решения')"));
      await b.click(diagram+" div:nth-child(3) button");
      await wait("document.querySelector('.ac-chat dialog[open] h3').innerText.includes('Architect')");
      await click("Закрыть");
      assert.equal((await first(read)).revision,revision,"Diagram inspection must be read-only");
      await seen("Ожидают ответа · 3");
      const selector='.ac-chat [role="group"] button';
      const visible='.ac-chat div:not([hidden]) > label > textarea';
      await b.click(selector);
      await seen("Уточнение 1?");
      await b.type(visible,"Ввод с телефона");
      await new Promise(resolve=>setTimeout(resolve,2700));
      assert.equal(await b.evaluate("document.querySelector('"+visible+"').value"),"Ввод с телефона");
      await b.click(selector+":nth-child(2)");
      await seen("Уточнение 2?");
      await b.click(selector);
      await seen("Уточнение 1?");
      assert.equal(await b.evaluate("document.querySelector('"+visible+"').value"),"Ввод с телефона");
      await b.type(visible.replace("label","label + label"),"Пилот");
      await click("Ответить");
      await seen("Ожидают ответа · 2");
      const answered=(await first(read)).task.questions;
      assert.equal(answered.filter((q:{answer?:unknown})=>q.answer).length,1);
      assert.equal(answered[0].answer.value,"Ввод с телефона");
      await b.open("about:blank");
      await b.size({width:360,height:800,phone:true});
      await page.open(path);
      await click("Схема работы · 1/8");
      assert.ok(await b.evaluate(scrollDialog));
      await b.escape();
      await seen("Ожидают ответа · 2");
      await b.click(selector);
      await seen("Уточнение 2?");
      await b.type(visible.replace("label","label + label"),"Пилот");
      await click("Да");
      await seen("Ожидают ответа · 1");
      await seen("Уточнение 3?");
      await b.type(visible.replace("label","label + label"),"Пилот");
      await click("Нет");
      await seen("версия 2");
      const result=(await first(read)).task;
      assert.deepEqual(result.questions.slice(0,3).map((q:{answer:{value:string}})=>q.answer.value),["Ввод с телефона","Да","Нет"]);
      assert.equal(result.artifacts[0].body,brief);
      return;
    }
    await seen("версия 2");
    await seen("PASS");
    await b.evaluate("document.querySelector('.ac-chat details').open=true");
    await wait("!!document.querySelector('.ac-chat details[open] pre')");
    assert.ok(await b.evaluate("Array.from(document.querySelectorAll('.ac-chat details[open] pre')).every(x=>getComputedStyle(x).whiteSpace==='pre-wrap' && x.scrollWidth<=x.clientWidth)"));
    await b.evaluate("document.querySelector('.ac-chat details').open=false");
    assert.equal(await b.evaluate("document.querySelector('.ac-chat').innerText.includes('FAILED:')"),false);
    assert.ok(await b.evaluate("(()=>{const x=document.querySelector('.ac-chat');return x.scrollWidth<=x.clientWidth && x.getBoundingClientRect().right<=innerWidth})()"));
    const before=await first(read);
    assert.equal(before.canApprove,true);
    assert.equal(before.task.artifacts[0].body,brief);
    await b.screenshot("/private/tmp/estbot-pass.png");
    await b.evaluate("[...document.querySelectorAll('.ac-chat button')].find(x=>x.innerText==='Открыть документ').focus()");
    await b.enter();
    await wait("document.querySelector('.ac-chat dialog[open]')?.innerText.includes('EstBot')");
    await b.screenshot("/private/tmp/estbot-document.png");
    assert.ok(await b.evaluate("(()=>{const d=document.querySelector('.ac-chat dialog[open] [data-scroll-body]');return d.scrollHeight>d.clientHeight && d.scrollWidth<=d.clientWidth})()"));
    assert.ok(await b.evaluate(scrollDialog));
    await click("Закрыть");
    await b.type(".ac-chat textarea","Включи историю смет, подписку пока оставь за рамками");
    await click("Вернуть на доработку");
    await seen("версия 3");
    await b.screenshot("/private/tmp/estbot-revised.png");
    await b.size({width:360,height:800,phone:true});
    await click("Изменения");
    await wait("document.querySelector('.ac-chat dialog[open]')?.innerText.includes('История смет')");
    await b.screenshot("/private/tmp/estbot-diff.png");
    assert.ok(await b.evaluate(scrollDialog));
    await b.escape();
    await b.type(".ac-chat textarea","История включена");
    await click("Согласовать");
    await seen("2/8 · Analyst");
    await b.open("about:blank");
    await new Promise(resolve=>setTimeout(resolve,2500));
    const second=await client(by);
    const current=await second(read);
    assert.equal(current.task.index,1);
    assert.equal(current.task.bindings[0].conversationId,before.task.bindings[0].conversationId);
    await page.open(path);
    await seen("Округлять");
    await click("Схема работы · 2/8");
    await wait("document.querySelector('.ac-chat dialog[open] [aria-current=step]')?.innerText.includes('Требования')");
    await wait("document.querySelector('.ac-chat dialog[open] nav button')?.innerText.includes('Завершено')");
    await click("Закрыть");
    await b.screenshot("/private/tmp/estbot-analyst.png");
    assert.ok(await b.evaluate("(()=>{const x=document.querySelector('.ac-chat');return x.scrollWidth<=x.clientWidth && x.getBoundingClientRect().right<=innerWidth})()"));
    const question=current.task.questions.at(-1);
    const command:Command={action:"answer",projectId:current.projectId,task:current.task.id,version:current.revision,
      question:question.id,answer:"Stop",grounds:"Button label"};
    const viewer=await client(await person(page.server,{name:"Viewer",in:[session],role:"viewer"},ctx));
    await assert.rejects(viewer(command));
    await assert.rejects(first({...command,version:before.revision}));
    const race=await Promise.allSettled([first(command),second(command)]);
    assert.equal(race.filter(x=>x.status==="fulfilled").length,1);
    const after=await second(read);
    assert.equal(after.task.questions.filter((q:{id:string})=>q.id===question.id).length,1);
    assert.equal(after.task.questions.find((q:{id:string})=>q.id===question.id).answer.value,"Stop");
    assert.notEqual(after.task.status,"CANCELLED");
    assert.equal(await b.evaluate("document.querySelectorAll('.ac-chat').length"),1);
    assert.equal(await b.evaluate("!!document.querySelector('dialog.agentcraft')"),false);
  }finally{await page.close(ctx)}
});
