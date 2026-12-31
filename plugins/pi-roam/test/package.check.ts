import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BACKGROUND_CONTEXT as ctx, type SessionId } from "@earendil-works/pi-roam/v1";
import { testPlugin } from "@earendil-works/pi-roam/v1/testing";
import { pack, select } from "../build.ts";
import { catalog } from "../catalog.ts";

test("reject incompatible configuration, extra fields and duplicate roles", () => {
  const valid = {schemaVersion:1, roles:["analyst","developer"]};
  assert.deepEqual(select(catalog,valid),catalog);
  for (const bad of [null, {...valid,schemaVersion:2}, {...valid,other:true},
    {...valid,roles:["analyst","analyst"]}, {...valid,roles:[1]}])
    assert.throws(()=>select(catalog,bad));
});

test("build and load the standalone production facet", async () => {
  const tmp = mkdtempSync(join(tmpdir(),"ac-package-"));
  const out = join(tmp,"profiles");
  try {
    const roles = pack(out);
    assert.throws(()=>pack(out), /EEXIST/);
    assert.deepEqual(roles.map(p=>p.id),["analyst","developer"]);
    assert.deepEqual(readdirSync(out).sort(),["README.md","catalog.ts","package.json","plugin.json","plugin.ts","policy.ts","tsconfig.json","worker.ts"]);
    const bundled = await import(pathToFileURL(join(out,"catalog.ts")).href);
    assert.deepEqual(bundled.catalog,roles);
    const policy = await import(pathToFileURL(join(out,"policy.ts")).href);
    for (const role of roles) {
      const current = policy.resolve(bundled.catalog,{name:"ac-"+role.id,tools:[policy.TOOL]});
      for (const skill of role.skills) {
        assert.ok(policy.render(current).includes(skill.description));
        assert.ok(!policy.render(current).includes(skill.body));
        assert.equal(policy.loadSkill(current,skill.name).content,skill.body);
      }
    }
    const host = await testPlugin(out,{kind:"worker",session:"fixture" as SessionId},ctx);
    try { assert.deepEqual(host.errors,[]); } finally { await host.close(ctx); }
  } finally { rmSync(tmp,{recursive:true,force:true}); }
});

// Negative control for 1.12.0. testPlugin alone has no harness worker.
// Only the disposable server experiment can exercise a registered task.
test("isolated testPlugin reports the absent harness registry for the R1 fixture", async () => {
  const root = join(import.meta.dirname,"ownership");
  const host = await testPlugin(root,{kind:"worker",session:"fixture" as SessionId},ctx);
  try {
    assert.equal(host.errors.length,1);
    const [error]=host.errors;
    assert.equal(error.kind,"registry_undeclared");
    assert.equal(error.registry,"pi.harness.plugins");
  } finally { await host.close(ctx); }
});
