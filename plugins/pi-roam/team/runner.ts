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

// Never copy operating system errors, repository paths or policy contents into the journal.
const remedies:Record<string,string>={
  "Unsafe runner policy":"Check owner-only permissions on the runner policy directory, policy and verifier.",
  "Verifier changed":"Review the verifier executable and its approved SHA-256 digest.",
  "Runner location mismatch":"Check the project ID, canonical paths and session worktree.",
  "Invalid repository policy":"Check the base SHA, branch names and allowed file paths.",
  "Remote mismatch":"Check that both origin URLs match the approved local remote.",
  "Base changed":"The remote base changed. Review the new commit and prepare a matching worktree.",
  "Unexpected base":"The worktree HEAD differs from the approved base. Check the starting commit.",
  "Wrong worktree":"Check the session folder, worktree branch and shared Git directory.",
  "Unexpected local changes":"Preserve pending edits and prepare a clean worktree.",
  "Runner not approved":"Review the new runner policy before authorizing development."
};
export function runnerDiagnostic(error:unknown){
  const detail=error instanceof Error && Object.hasOwn(remedies,error.message)?remedies[error.message]:
    "Check the runner JSON, file access and local Git setup.";
  return "Planning only. "+detail+" Then recheck the runner.";
}
