import { execFileSync } from "node:child_process";
import { mkdtempSync,rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packTeam } from "../package-team.ts";

const tmp=mkdtempSync(join(tmpdir(),"agentcraft-check-"));
try{
  const path=join(tmp,"agentcraft-team");
  packTeam(path);
  execFileSync("pi-roam",["plugin","check",path],{stdio:"inherit"});
}finally{rmSync(tmp,{recursive:true,force:true})}
