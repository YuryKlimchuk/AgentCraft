import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../catalog.ts";
import { resolve, render, loadSkill, TOOL } from "../policy.ts";
import { compile } from "../build.ts";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("no profile for a missing, archived, unknown or implicit assignment",()=>{
  const name = "ac-"+catalog[0].id;
  for(const row of [undefined,{name},{name,tools:[]},{name,tools:null},
    {name,tools:[TOOL],archived:true},{name:"unknown",tools:[TOOL]}]) {
    assert.equal(render(resolve(catalog,row)),undefined);
  }
});
test("all role/skill pairs follow the adapter assignments",()=>{
  for (const p of catalog) {
    const row = {name:"ac-"+p.id, tools:[TOOL]};
    const active = resolve(catalog,row);
    const prompt = render(active)!;
    assert.ok(prompt.includes(p.contract));
    for (const skill of catalog.flatMap(role=>role.skills)) {
      const expected = p.skills.some(s=>s.name===skill.name);
      const result = loadSkill(active,skill.name);
      assert.equal(result.allowed,expected);
      if (expected) {
        assert.equal(result.content,skill.body);
        assert.ok(prompt.includes(skill.description));
        assert.ok(!prompt.includes(skill.body));
      }
    }
  }
});
test("loader never treats names as paths and hides missing vs unassigned",()=>{
  for (const name of ["../README.md","constructor","__proto__","/tmp/demo",""])
    assert.deepEqual(loadSkill(catalog[0],name),loadSkill(undefined,name));
});
test("compiler rejects missing, duplicate and symlinked skills",()=>{
  const dir = mkdtempSync(join(tmpdir(),"ac-test-"));
  try {
    for(const d of ["agents","platforms/pi/agents","skills/example/one"]) mkdirSync(join(dir,d),{recursive:true});
    const save = (p:string,v:string) => writeFileSync(join(dir,p),"---\n"+v+"\n---\nInstructions");
    save("agents/demo.md","id: demo");
    const adapter = (s:string) => save("platforms/pi/agents/demo.md","name: demo\nskills: "+s);
    const file = "skills/example/one/SKILL.md";
    save(file,"name: one\ndescription: When needed");
    adapter("two");
    assert.throws(()=>compile(dir),/Unknown/);
    adapter("one, one");
    assert.throws(()=>compile(dir),/Duplicate/);
    adapter("one");
    assert.equal(compile(dir)[0].skills.length,1);
    rmSync(join(dir,file));
    symlinkSync(join(dir,"agents/demo.md"),join(dir,file));
    assert.throws(()=>compile(dir),/Symlink/);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
