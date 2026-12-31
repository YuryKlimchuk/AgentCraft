import {lstatSync,readFileSync,realpathSync,existsSync} from "node:fs";
import {homedir} from "node:os";
import {hash} from "./execution.ts";
import {ensure} from "./domain.ts";
import {repository,type Repo} from "./repository.ts";

export type Runner={repo:Repo;verifier:string;digest:string};
export function policyPath(project:string){
  return homedir()+"/.agentcraft-team/"+hash(project)+".runner.json";
}
// Installed by the server operator outside every session workspace.
// A role cannot choose a path, executable, interpreter or arguments.
export function configured(project:string,folder:string):Runner|undefined{
  const path=policyPath(project);
  if(!existsSync(path)) return;
  const secure=(name:string,dir=false)=>{
    const info=lstatSync(name);
    ensure(realpathSync(name)===name && (dir?info.isDirectory():info.isFile()) &&
      info.uid===process.getuid?.() && !(info.mode&0o077),"Unsafe runner policy");
  };
  secure(homedir()+"/.agentcraft-team",true);
  secure(path);
  const input=readFileSync(path,"utf8");
  const {repo,verifier,projectId,verifierHash}=JSON.parse(input);
  ensure(projectId===project && folder===repo.folder && realpathSync(folder)===folder &&
    realpathSync(repo.root)===repo.root && repo.remote.startsWith("/") && realpathSync(repo.remote)===repo.remote &&
    ![path,verifier].some(x=>x.startsWith(folder+"/") || x.startsWith(repo.root+"/")),"Runner location mismatch");
  secure(verifier);
  ensure(lstatSync(verifier).mode&0o100 && hash(readFileSync(verifier,"utf8"))===verifierHash,"Verifier changed");
  repository(repo);
  return {repo,verifier,digest:hash(input)};
}
