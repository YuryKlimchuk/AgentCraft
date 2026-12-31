import {parseFrontmatter} from "../../tests/frontmatter.mjs";
import { readFileSync, readdirSync, lstatSync, realpathSync, mkdirSync, copyFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { checkValue, obj, lit, arr, str } from "@earendil-works/pi-roam/v1";
import type { Profile, Skill } from "./policy.ts";

function check(valid: unknown, detail: string): asserts valid {
  if (!valid) throw new Error(detail);
}

// AgentCraft uses flat frontmatter. Reject malformed metadata instead of guessing.
export function compile(root: string): (Profile & {title?:string;summary?:string})[] {
  const base = realpathSync(root);
  function path(...parts: string[]) {
    let p = base;
    for (const part of parts) {
      p = join(p, part);
      check(!lstatSync(p).isSymbolicLink(), "Symlink rejected: " + p);
    }
    return p;
  }
  function parse(...parts: string[]) {
    const p = path(...parts);
    check(lstatSync(p).isFile(), p);
    const raw = readFileSync(p, "utf8").replaceAll("\r\n","\n");
    const parsed=parseFrontmatter(raw);
    check(parsed, "Missing or malformed frontmatter: "+p);
    const meta=new Map<string,string>();
    for(const [key,value] of Object.entries(parsed.data)){
      if(typeof value==="string") meta.set(key,value);
      else if(Array.isArray(value)){
        check(value.every(item=>typeof item==="string" && !item.includes(",")),"Invalid list item: "+p);
        meta.set(key,value.join(","));
      }
    }
    return {meta,body:parsed.body.trim()};
  }
  const skills = new Map<string,Skill>();
  const valid = /^[a-z][a-z0-9-]*$/;
  for (const group of readdirSync(path("skills"), {withFileTypes:true})) {
    if (!group.isDirectory()) continue;
    for (const dir of readdirSync(path("skills", group.name), {withFileTypes:true})) {
      if (!dir.isDirectory()) continue;
      const {meta,body} = parse("skills",group.name,dir.name,"SKILL.md");
      const name = meta.get("name");
      const description = meta.get("description");
      check(name === dir.name && valid.test(name) && description && body && !skills.has(name),
            "Invalid or duplicate skill: " + dir.name);
      skills.set(name,{name,description,body});
    }
  }
  const adapters = ["platforms","pi","agents"];
  const files = readdirSync(path(...adapters)).filter(f => f.endsWith(".md") && f !== "README.md").sort();
  check(files.length, "Empty catalog");
  return files.map(file => {
    const id = file.slice(0,-3);
    const core = parse("agents",file);
    const adapter = parse(...adapters,file);
    check(valid.test(id) && core.meta.get("id") === id && adapter.meta.get("name") === id && core.body, file);
    const names = (adapter.meta.get("skills") ?? "").split(",").map(s => s.trim()).filter(Boolean);
    check(new Set(names).size === names.length, "Duplicate assignment: " + id);
    return { id, title:core.meta.get("title"), summary:core.meta.get("summary"), contract: core.body, skills: names.map(name => {
      const value = skills.get(name);
      check(value, "Unknown skill " + name + " in " + file);
      return value;
    }) };
  });
}
const here = dirname(fileURLToPath(import.meta.url));
const schema = obj({schemaVersion: lit(1), roles: arr(str())});

export function select(all: Profile[], config: unknown) {
  const error = checkValue(schema, config);
  if (error) throw new Error(error);
  const {roles} = config as {roles: string[]};
  check(roles.length === 2 && roles.includes("analyst") && roles.includes("developer"), "Expected both PoC roles");
  return roles.map(id => {
    const profile = all.find(p => p.id === id);
    check(profile?.skills.length, "Missing role or skills: " + id);
    return profile!;
  });
}

export function pack(out: string, root = join(here, "../..")) {
  const profiles = select(compile(root), JSON.parse(readFileSync(join(here,"profiles.json"), "utf8")));
  mkdirSync(out, {mode:0o700});
  for (const file of ["package.json","tsconfig.json","plugin.json","plugin.ts","policy.ts","worker.ts"]) {
    copyFileSync(join(here,file),join(out,file));
  }
  writeFileSync(join(out,"README.md"),[
    "# AgentCraft Profiles regression fixture", "",
    "Use only in a disposable Pi Roam 1.12.0 session with a trusted parent.",
    "Create fresh ac-analyst and ac-developer conversations with agentcraft_load_skill.",
    "Names select profiles and provide no authentication. Files and history may be shared.",
    "Keep the embedded catalog private. Install Team separately in a different environment.", ""
  ].join("\n"));
  writeFileSync(join(out,"catalog.ts"), 'import type { Profile } from "./policy.ts";\nexport const catalog: Profile[] = ' +
    JSON.stringify(profiles,null,2) + ";\n", {flag:"wx",mode:0o600});
  return profiles;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ?? join(here,"dist");
  for (const p of pack(out)) console.log("ac-" + p.id, p.skills.length);
}
