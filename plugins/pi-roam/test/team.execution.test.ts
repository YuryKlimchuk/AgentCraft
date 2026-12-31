import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,readdirSync,rmSync,mkdirSync,renameSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {ask,control,decide,enqueue,event,journal,next,route,type Input} from "../team/execution.ts";
import {github,type Ledger} from "../team/github.ts";
import {runGate} from "../team/gates.ts";
import {repository,verifyCandidate} from "../team/repository.ts";
const dir=mkdtempSync(join(tmpdir(),"execution-"));
import {after} from "node:test";
after(()=>rmSync(dir,{recursive:true,force:true}));
const sample=(n:number):Input=>({source:"test/repo#"+n,goal:"SECRET "+n,flow:"feature",criteria:"Acceptance",constraints:"Pilot",dependencies:[]});
const owner={kind:"person" as const,id:"owner"};
const main={kind:"main" as const,id:"session"};
const question={text:"Round lines or total?",options:["lines","total"],consequences:"Totals differ"};
test("P01 two claimants and stale writes across reopen",()=>{
  const a=journal(dir,"idA"),b=journal(dir,"idA");
  const p=a.claim("session","owner"),old=b.claim("neighbor","other");
  assert.deepEqual(p,old);
  enqueue(p,[sample(12)],"SUPERVISED");a.save(p);
  assert.throws(()=>b.save(old),/EEXIST/);
  assert.deepEqual(b.load(),p);
  assert.equal(journal(dir,"idB").claim("neighbor","other").tasks.length,0);
});
test("P03 P04 P08 versioned mode and actor checks survive interruption",()=>{
  for(const mode of ["SUPERVISED","AUTONOMOUS"] as const){
    const p=journal(dir,mode).claim("session","owner");
    p.policy.delegated=["requirements"];
    const [t]=enqueue(p,[sample(12)],mode);
    event(p,t,"worker","start","RUNNING");
    const q=ask(p,t,"analyst",question);
    const old=q.revision;
    control(p,t,"pause",t.version);control(p,t,"resume",t.version);
    assert.throws(()=>decide(p,t,q.id,old,owner,"total","Pilot"));
    assert.throws(()=>decide(p,t,q.id,q.revision,{kind:"person",id:"viewer"},"total","Pilot"));
    if(mode==="SUPERVISED") assert.throws(()=>decide(p,t,q.id,q.revision,main,"total","Pilot"));
    const actor=mode==="SUPERVISED"?owner:main;
    decide(p,t,q.id,q.revision,actor,"total","Pilot");
    assert.equal(q.answer?.author,actor.kind+"/"+actor.id);
    assert.throws(()=>decide(p,t,q.id,q.revision,actor,"total","Pilot"));
    control(p,t,"cancel",t.version);
    assert.equal(next(p),undefined);
    assert.deepEqual(p.metrics,[]);
  }
});
test("P06 queue selection skips personal blocker and dependency, metrics exclude inputs",()=>{
  const p=journal(dir,"batch").claim("session","owner");
  p.policy.metrics=true;
  const inputs=Array.from({length:10},(_,i)=>sample(i+21));
  const [first]=enqueue(p,inputs,"AUTONOMOUS");
  assert.throws(()=>enqueue(p,[inputs[0]],"AUTONOMOUS"));
  const [dependent]=enqueue(p,[{...sample(31),dependencies:[first.source]}],"SUPERVISED");
  event(p,first,"worker","start","RUNNING");
  const q=ask(p,first,"gate",question,true);
  assert.throws(()=>decide(p,first,q.id,q.revision,main,"lines","Pilot"));
  for(let i=22;i<=30;i++){
    const t=next(p)!;
    assert.equal(t.source,sample(i).source);
    event(p,t,"fixture","complete","DONE");
  }
  assert.equal(next(p),undefined);
  assert.equal(dependent.status,"QUEUED");
  decide(p,first,q.id,q.revision,owner,"Approve","Reviewed");
  assert.equal(next(p),first);
  assert.doesNotMatch(JSON.stringify(p.metrics),/SECRET|Round|Pilot/);
});
test("Q-47 conditional flow routes",()=>{
  assert.equal(route({flow:"feature",product:true,checklist:true}).length,9);
  assert.equal(route({flow:"bug-fix"}).length,6);
  assert.deepEqual(route({flow:"market-research"}),["research"]);
  assert.deepEqual(route({flow:"documentation-only"}),["discovery"]);
});
const gates=join(import.meta.dirname,"../../../quality-gates");
const definitions=Object.fromEntries(readdirSync(gates).filter(f=>f.startsWith("QG-")).map(f=>[f.slice(0,-3),readFileSync(join(gates,f),"utf8")]));
test("AC-14 and P07 actual worktree, diff thresholds, old test paths and lost push receipt",()=>{
  const root=join(dir,"root"),remote=join(dir,"bare"),folder=join(dir,"work");
  mkdirSync(root);
  const git=(cwd:string,...args:string[])=>execFileSync("git",args,{cwd,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
  git(root,"init","-b","main");git(root,"config","user.email","fixture@example.org");git(root,"config","user.name","Test");
  mkdirSync(join(root,"tests"));writeFileSync(join(root,"tests/old name"),"baseline\n");
  git(root,"add",".");git(root,"commit","-m","fixture");git(root,"clone","--bare",root,remote);git(root,"remote","add","origin",remote);
  const r={root,remote,folder,branch:"agentcraft/123",baseBranch:"main",base:git(root,"rev-parse","HEAD"),paths:["feature"]};
  const repo=repository(r);
  repo.prepare();
  writeFileSync(join(folder,"feature"),"x\n".repeat(300));
  const candidate=repo.commit();
  const verifier=join(dir,"verifier");
  writeFileSync(verifier,'#!/bin/bash\ntest "$(wc -l <feature)" -eq 300\n',{mode:0o700});
  const evidence=verifyCandidate(r,candidate,verifier,definitions);
  assert.deepEqual(evidence.map(g=>g.result),Array(5).fill("PASS"));
  assert.throws(()=>repo.push(candidate,[]));
  repo.push(candidate,evidence);
  assert.equal(repository(r).push(candidate,evidence),candidate);
  assert.equal(git(root,"branch","--show-current"),"main");
  writeFileSync(join(folder,"feature"),"x\n".repeat(301));
  renameSync(join(folder,"tests/old name"),join(folder,"moved"));
  git(folder,"add","-A");git(folder,"commit","-m","rename");
  const options={definitions,repo:folder,base:r.base,candidate:git(folder,"rev-parse","HEAD")};
  assert.equal(runGate("QG-DIFF-SIZE",[],options).result,"FAIL");
  const warning=runGate("QG-EXISTING-TEST-CHANGES",[],options);
  assert.equal(warning.result,"FAIL");assert.equal(warning.mandatory,false);
  assert.match(warning.log,/WARN R/);
  writeFileSync(join(folder,"binary"),Buffer.from([0,2]));
  git(folder,"add","binary");git(folder,"commit","-m","binary");
  assert.equal(runGate("QG-DIFF-SIZE",[],{...options,candidate:git(folder,"rev-parse","HEAD")}).result,"BLOCKED");
});
test("P07 simulated GitHub lost replies, Issue state, Status, denial and retry budget",async()=>{
  const grant={repository:"example/test",actions:["create","comment","pull","close","reopen","project","merge"] as const,maxWrites:8};
  const sha="a".repeat(40);
  let snapshot="{}",calls=0;
  const rows:Record<string,object[]>={};
  const open=()=>{
    const ledger:Ledger=JSON.parse(snapshot);
    return github({...grant,actions:[...grant.actions]},async(method,path,body)=>{
      if(path.includes("/branches/")) return {commit:{sha}};
      if(method==="GET") return rows[path.split("?")[0]];
      calls++;
      if(method==="PATCH") return {id:123};
      if(path==="/graphql") return {data:{updateProjectV2ItemFieldValue:{projectV2Item:{id:"item"}}}};
      (rows[path]??=[]).push({...body,id:calls,head:{sha,ref:"agentcraft/12"},base:{ref:"main"}});
      throw Error("timeout");
    },ledger,()=>{snapshot=JSON.stringify(ledger)});
  };
  for(const op of ["create","comment","pull"] as const){
    const input={title:"Example",text:"Fixture",number:12,head:"agentcraft/12",base:"main",sha};
    await assert.rejects(open()(op,op,input),/timeout/);
    await open()(op,op,input);await open()(op,op,input);
    await assert.rejects(open()(op,op,{...input,text:"changed"}),/payload/);
  }
  assert.equal(calls,3);
  for(const op of ["close","reopen"] as const) await open()(op,op,{number:12});
  await assert.rejects(open()("project","missing"));
  await open()("project","status",{status:{projectId:"project",itemId:"item",fieldId:"field",optionId:"option"}});
  await assert.rejects(open()("merge","merge",{number:12,sha}),/disabled/);
  await assert.rejects(open()("read","read",{number:12}),/denied/);
  assert.equal(calls,6);
});

import {batch,completion,type BatchProject} from "../team/batch.ts";
import {receive} from "../team/gates.ts";
import {producer} from "../team/execution.ts";

test("P06 P07 ten local worktrees and simulated issue and PR transport",async t=>{
  const root=join(dir,"queue"),remote=join(dir,"queue.git"),worktrees=join(dir,"trees");
  mkdirSync(root);mkdirSync(worktrees);
  const git=(...args:string[])=>execFileSync("git",args,{cwd:root,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
  git("init","-b","main");git("config","user.name","Test");git("config","user.email","fixture@example.org");
  git("commit","--allow-empty","-m","fixture");git("clone","--bare",root,remote);git("remote","add","origin",remote);
  const verifier=join(dir,"batch-verifier");
  writeFileSync(verifier,'#!/bin/bash\ngrep -qx tested feature\n',{mode:0o700});
  const config={root,remote,worktrees,base:git("rev-parse","HEAD"),baseBranch:"main",paths:["feature"],push:true,
    criteria:"Fixture",constraints:"Local only",github:{repository:"test/repo",actions:["read","pull"] as ("read"|"pull")[],maxWrites:10}};
  const store=journal(dir,"queue");
  let p:BatchProject=store.claim("session","owner");
  const prs:{id:number;body:string;html_url:string;head:{sha:string;ref:string};base:{ref:string}}[]=[];
  let sha="";
  function open(){
    return batch(p,config,async(method,path,body)=>{
      if(path.includes("/issues/")) return {number:Number(path.split("/").at(-1)),title:"Synthetic issue"};
      if(path.includes("/branches/")) return {commit:{sha}};
      if(method==="GET") return prs;
      const data=body as {head:string;body:string};
      const created={id:prs.length+1,body:data.body,head:{sha,ref:data.head},base:{ref:"main"},html_url:"https://example.invalid/pr/"+(prs.length+1)};
      prs.push(created);
      if(prs.length===1) throw Error("lost reply");
      return created;
    },()=>store.save(p));
  }
  await open().select(Array.from({length:10},(_,i)=>21+i),"AUTONOMOUS");
  const blocked=open().prepare()!;
  event(p,blocked,"worker","start","RUNNING");
  const q=ask(p,blocked,"fixture",question,true);
  store.save(p);
  const fixture=(path:string)=>readFileSync(join(import.meta.dirname,"../../../skills",path),"utf8");
  const answers=[
    fixture("analysis/observable-requirements/examples/requirements.md"),
    fixture("architecture/design-to-implementation/examples/design.md"),
    fixture("qa-planning/test-plan-traceability/examples/test-plan.md"),"Implementation fixture","APPROVE",
    ["## Candidate and plan","Candidate: fixture","Plan: approved fixture","Environment: isolated",
      "## Entry criteria","Ready for synthetic execution","## Scenario results",
      "| Scenario | Status | Fixture | Expected | Actual | Evidence | Finding |","| --- | --- | --- | --- | --- | --- | --- |",
      ...[1,2,3,4].map(n=>"| S-0"+n+" | PASS | Synthetic | match | match | fixture trace | none |"),
      "## Acceptance closure","Synthetic results only","## Findings","No findings","## Exit criteria","EXIT CRITERIA MET"].join("\n")];
  const finish=async()=>{
    const task=open().prepare()!;
    const publication=p.publications![task.id];
    const repo=repository(publication.repo);

    for(const [index,answer] of answers.entries()){
      if(index===3){
        writeFileSync(join(task.folder!,"feature"),"tested\n");
        sha=repo.commit();
      }
      const binding={agentInstanceId:crypto.randomUUID(),teamId:task.id,roleId:producer[task.steps[index]],
        sessionId:p.session,conversationId:crypto.randomUUID(),revision:"fixture"};
      task.bindings.push(binding);
      event(p,task,"worker","start","RUNNING");
      receive(p,task,binding,task.version,answer,{base:config.base,candidate:sha,verify:()=>verifyCandidate(publication.repo,sha,verifier,definitions)},definitions);
      assert.notEqual(task.status,"REWORK",task.reason);
      if(task.status==="WAITING_FOR_HUMAN" || (task.status==="BLOCKED" && task.questions.at(-1)?.personal)){
        const current=task.questions.at(-1)!;
        assert.equal(current.revision,task.version,JSON.stringify([index,task.reason,task.artifacts.at(-1)?.gates]));
        decide(p,task,current.id,current.revision,owner,"Approve","Synthetic approval fixture");
      }
    }
    assert.equal(task.status,"DONE",task.reason);
    if(!prs.length){
      await assert.rejects(open().publish(task.id),/lost reply/);
      p=store.load()!;
    }
    await open().publish(task.id);
    assert.ok(completion(p,task).publication);
  };
  for(let i=0;i<9;i++) await finish();
  assert.equal(prs.length,9);
  assert.equal(next(p),undefined);
  assert.equal(p.tasks[0].status,"BLOCKED");
  decide(p,p.tasks[0],q.id,q.revision,owner,"total","Fixture");
  await finish();
  assert.equal(prs.length,10);
  assert.equal(git("branch","--show-current"),"main");
  t.diagnostic("Nine synthetic PRs before answer, ten after. Sponsor approvals and all role outputs simulated.");
});

import {transport} from "../team/github.ts";
test("GitHub transport denies permission errors, rate limits and missing Projects without leaking credentials",async()=>{
  for(const [status,problem] of [[401,/permission/],[403,/permission/],[429,/Rate limited/],[404,/HTTP 404/]] as const){
    const send=transport("fixture",async()=>new Response("private",{status}));
    await assert.rejects(send("GET","/repos/test/example/issues"),problem);
  }
  const api=github({repository:"example/test",actions:["project"],maxWrites:1},async()=>({errors:[{}]}),{},()=>{});
  await assert.rejects(api("project","status",{status:{projectId:"project",itemId:"item",fieldId:"field",optionId:"option"}}),/unconfirmed/);
});
test("reject common credentials before queue storage",()=>{
  const p=journal(dir,"sensitive").claim("session","owner");
  assert.throws(()=>enqueue(p,[{...sample(12),goal:"password=example"}],"SUPERVISED"),/credentials/);
  assert.equal(p.tasks.length,0);
});

test("P08 pause, stale submission, cancellation and credential-free metrics",()=>{
  const store=journal(dir,"interruption");
  const p=store.claim("session","owner");
  p.policy.metrics=true;
  const [task]=enqueue(p,[sample(12)],"SUPERVISED");
  const binding={agentInstanceId:"agent",teamId:"team",roleId:"analyst",sessionId:p.session,conversationId:"1",revision:"fixture"};
  task.bindings.push(binding);
  task.request={key:"reserved",text:"sensitive fixture"};
  event(p,task,"worker","start","RUNNING");
  store.save(p);
  const old=task.version;
  const resumed=store.load()!,pending=resumed.tasks[0];
  assert.equal(pending.request?.key,"reserved");
  control(resumed,pending,"pause",old);
  assert.throws(()=>receive(resumed,pending,binding,old,"late"));
  control(resumed,pending,"resume",pending.version);
  assert.throws(()=>receive(resumed,pending,{...binding,sessionId:"other"},pending.version,"forged"));
  control(resumed,pending,"cancel",pending.version);
  assert.throws(()=>receive(resumed,pending,binding,pending.version,"late"));
  store.save(resumed);
  assert.equal(store.load()!.tasks[0].status,"CANCELLED");
  assert.doesNotMatch(JSON.stringify(resumed.metrics),/SECRET|sensitive fixture/);
});
