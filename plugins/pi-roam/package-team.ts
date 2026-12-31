import { readdirSync,readFileSync,writeFileSync,mkdirSync,copyFileSync,lstatSync,realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { compile } from "./build.ts";
import { configuration,Config,Override } from "./team/schema.ts";
import { ensure,unique,resolve,type Definition } from "./team/domain.ts";

const source=join(import.meta.dirname,"team");
function read(file:string){
  const path=join(source,file);
  ensure(lstatSync(path).isFile(),"Expected regular resource "+file);
  return readFileSync(path,"utf8");
}
export function registry(root:string,input:unknown){
  const cfg=configuration(input);
  const all=compile(root);
  unique(cfg.roles.map(r=>r.id),"role");
  ensure(cfg.roles.length,"Empty team");
  return cfg.roles.map(entry=>{
    const {id,displayName,version,skills,instructions,...policy}=entry;
    const base=all.find(p=>p.id===id);
    ensure(base?.summary && base.title,"Missing contract or metadata for "+id);
    const section=/^## Assigned Skills\n([\s\S]*?)(?=^## )/m.exec(base.contract);
    ensure(section,"Missing assignments for "+id);
    const notes=new Map(Array.from(section[1].matchAll(/^- `([\w-]+)` .*(?:\n  .*)*/gm),m=>[m[1],m[0]]));
    const contract=base.contract.replace(section[0],"## Assigned Skills\n\n");
    // Keep prose and headings in their original order. Only assignment bullets are conditional.
    const assignments=section[1].trim().split(/\n\n+/).map(block=>{
      if(!block.startsWith("- ")) return {text:block};
      const ids=Array.from(block.matchAll(/^- `([\w-]+)` /gm),m=>m[1]);
      ensure(ids.map(id=>notes.get(id)).join("\n")===block,"Malformed assignment list for "+id);
      return {ids};
    });
    const guidance=read((instructions??"instructions")+".md");
    for(const {name} of base.skills){
      ensure(notes.has(name),"Missing assignment note "+name);
      ensure(![contract,guidance,...assignments.map(a=>a.text??""),...Array.from(notes,([id,note])=>id===name?"":note),...base.skills.flatMap(s=>[s.description,s.body])].some(t=>t.includes(name)),
        "Unscoped skill reference "+name);
    }
    const catalog=(skills??base.skills.map(s=>s.name)).map(name=>{
      const skill=base.skills.find(s=>s.name===name);
      ensure(skill,"Unknown assignment "+name);
      const body=skill.body.replace(/\[([^\]]+)\]\((examples\/[^)]+)\)/g,
        "$1 (source example $2 omitted from Team)");
      return {...skill,body,assignment:notes.get(name)!,id:name,when:skill.description};
    });
    const data={id,version,displayName:displayName??base.title,description:base.summary,
      contract,assignments,instructions:guidance,catalog,
      settings:{...cfg.defaults,...policy}};
    const role:Definition={...data,revision:createHash("sha256").update(JSON.stringify(data)).digest("hex")};
    // Strict is a valid request, but cannot be activated by 1.12.0.
    resolve(role,{provider:"session",model:"session",thinking:"off"},{communication:"direct"});
    return role;
  });
}
export function packTeam(out:string,root=join(import.meta.dirname,"../.."),runner?:import("./team/runner.ts").Runner){
  const roles=registry(root,JSON.parse(read("config.json")));
  mkdirSync(out,{mode:0o700});
  const save=(file:string,obj:unknown)=>writeFileSync(join(out,file),JSON.stringify(obj,null,2)+"\n");
  for(const file of ["batch.ts","runner.ts","repository.ts","github.ts","tasks.ts","execution.ts","gates.ts","domain.ts","state.ts","schema.ts","plugin.ts","worker.ts","roam.ts","web.tsx","plugin.json","README.md"])
    copyFileSync(join(source,file),join(out,file));
  for(const file of ["package.json","tsconfig.json"]) copyFileSync(join(import.meta.dirname,file),join(out,file));
  const pkg=JSON.parse(readFileSync(join(out,"package.json"),"utf8"));
  delete pkg.scripts;
  save("package.json",{...pkg,name:"agentcraft-team",version:JSON.parse(read("plugin.json")).version,description:JSON.parse(read("plugin.json")).description});
  if(runner) writeFileSync(join(out,"runner.ts"),"export const runner="+JSON.stringify(runner)+";\n");
  const gates=join(root,"quality-gates");
  const definitions=Object.fromEntries(readdirSync(gates).filter(f=>/^QG-[A-Z-]+\.md$/.test(f)).map(f=>{
    const path=join(gates,f);
    ensure(lstatSync(path).isFile(),"Unsafe gate resource");
    return [f.slice(0,-3),readFileSync(path,"utf8")];
  }));
  writeFileSync(join(out,"definitions.ts"),"export const definitions:Record<string,string>="+JSON.stringify(definitions)+";\n");
  save("config-v1.schema.json",Config);
  save("override-v1.schema.json",Override);
  writeFileSync(join(out,"catalog.ts"),'import type { Definition } from "./domain.ts";\nexport const roles:Definition[]='+JSON.stringify(roles)+';\n');
  return roles;
}
if(process.argv[1] && realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=packTeam(process.argv[2]??join(import.meta.dirname,"dist-team"));
  console.log(result.length,"roles,",result.flatMap(r=>r.catalog).length,"skills");
}
