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
    const team:Team={sessionId:"s",teamId:"t",machine:"m",folder:"f",members:[{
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
