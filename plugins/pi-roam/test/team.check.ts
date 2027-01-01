import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync,cpSync,mkdtempSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BACKGROUND_CONTEXT as ctx, type SessionId } from "@earendil-works/pi-roam/v1";
import { testPlugin } from "@earendil-works/pi-roam/v1/testing";
import { packTeam } from "../package-team.ts";
test("standalone Team Management package and worker facet",async()=>{
  const tmp=mkdtempSync(join(tmpdir(),"ac-team-"));
  try{
    const out=join(tmp,"agentcraft-team");
    const source=join(tmp,"source");
    for(const dir of ["agents","skills","quality-gates","platforms/pi/agents"])
      cpSync(join(import.meta.dirname,"../../..",dir),join(source,dir),{recursive:true});
    const roles=packTeam(out,source);
    rmSync(source,{recursive:true});
    const bodies=roles.flatMap(r=>r.catalog.map(s=>s.body)).join("\n");
    assert.doesNotMatch(bodies,/\]\(examples\//);
    assert.equal(bodies.match(/omitted from Team/g)?.length,7);
    const manifest=JSON.parse(readFileSync(join(out,"plugin.json"),"utf8"));
    assert.equal(manifest.version,"1.2.0");
    assert.equal(JSON.parse(readFileSync(join(out,"package.json"),"utf8")).version,manifest.version);
    assert.ok(readFileSync(join(out,"web.tsx"),"utf8").includes(manifest.version));
    assert.equal(roles.length,7);
    assert.equal(new Set(roles.flatMap(r=>r.catalog.map(s=>s.id))).size,36);
    assert.deepEqual((await import(pathToFileURL(join(out,"catalog.ts")).href)).roles,roles);
    assert.ok(readdirSync(out).includes("web.tsx"));
    const host=await testPlugin(out,{kind:"worker",session:"fixture" as SessionId},ctx);
    try{assert.deepEqual(host.errors,[])}finally{await host.close(ctx)}
  }finally{rmSync(tmp,{recursive:true,force:true})}
});
