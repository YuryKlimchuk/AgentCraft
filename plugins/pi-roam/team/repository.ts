import {execFileSync,spawnSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {tmpdir} from "node:os";
import {mkdtempSync,rmSync,lstatSync,realpathSync} from "node:fs";
import {ensure} from "./domain.ts";
import {checks,runGate} from "./gates.ts";
import {hash,type Evidence} from "./execution.ts";
import {definitions} from "./definitions.ts";

// This adapter runs on the repository machine only, never on a remote session path.
export type Repo={root:string;remote:string;baseBranch:string;base:string;folder:string;branch:string;paths:string[]};
export type Intent={id:string;parent:string;branch:string;tree:string;paths:string[];policy:string};
function git(cwd:string,...args:string[]){return indexed(cwd,undefined,...args)}
function indexed(cwd:string,index:string|undefined,...args:string[]){
  try{
    return execFileSync("git",["-c","core.hooksPath=/dev/null","--literal-pathspecs",...args],{
      cwd,encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:30000,
      env:{GIT_INDEX_FILE:index,PATH:process.env.PATH,HOME:process.env.HOME,GIT_TERMINAL_PROMPT:"0",LC_ALL:"C"}
    }).trimEnd();
  }catch{throw Error("Git "+args[0]+" failed. Check permissions and reconcile remote state.")}
}
export function repository(r:Repo){
  const valid=(s:string)=>/^[a-zA-Z0-9][a-zA-Z0-9_./-]*$/.test(s) && !s.includes("..");
  ensure(valid(r.baseBranch) && valid(r.branch) && r.branch.startsWith("agentcraft/") && r.branch!==r.baseBranch &&
    /^[a-f0-9]{40}$/.test(r.base) && r.paths.length && r.paths.every(path=>valid(path) && !path.includes("/.git/")),"Invalid repository policy");
  const remote=(name:string)=>git(r.root,"ls-remote","--heads","origin","refs/heads/"+name).split("\t")[0];
  const clean=(cwd:string)=>ensure(!git(cwd,"status","--porcelain","--untracked-files=all"),"Unexpected local changes");
  function preflight(){
    ensure(git(r.root,"remote","get-url","--all","origin")===r.remote &&
      git(r.root,"remote","get-url","--push","--all","origin")===r.remote,"Remote mismatch");
    ensure(remote(r.baseBranch)===r.base,"Base changed");
  }
  function owned(){
    preflight();
    ensure(realpathSync(r.folder)===git(r.folder,"rev-parse","--show-toplevel") &&
      git(r.folder,"branch","--show-current")===r.branch &&
      git(r.folder,"rev-parse","--path-format=absolute","--git-common-dir")===
      git(r.root,"rev-parse","--path-format=absolute","--git-common-dir"),"Wrong worktree");
  }
  function verify(candidate:string){
    owned();clean(r.folder);
    ensure(git(r.folder,"rev-parse","HEAD")===candidate && !git(r.folder,"rev-list","--merges",r.base+"..HEAD") && !git(r.folder,"merge-base","--is-ancestor",r.base,"HEAD"),"Unexpected candidate");
    const paths=git(r.folder,"diff","--no-renames","--name-only","-z",r.base,candidate,"--").split("\0").filter(Boolean);
    ensure(paths.length && paths.every(x=>r.paths.includes(x)),"Unexpected candidate paths");
  }
  function plan(parent=r.base):Intent{
    owned();
    ensure(git(r.folder,"rev-parse","HEAD")===parent,"Unexpected parent");
    const rows=git(r.folder,"status","--porcelain=v1","-z","--untracked-files=all").split("\0").filter(Boolean);
    ensure(rows.length && rows.every(row=>[" M ","?? "].includes(row.slice(0,3)) && r.paths.includes(row.slice(3)) &&
      lstatSync(r.folder+"/"+row.slice(3)).isFile()),"Unapproved changes or index");
    const paths=rows.map(row=>row.slice(3));
    const temp=mkdtempSync(tmpdir()+"/ac-index-");
    try{
      const run=(...args:string[])=>indexed(r.folder,temp+"/index",...args);
      run("read-tree",parent);
      run("add","--",...paths);
      return {id:randomUUID(),parent,branch:r.branch,tree:run("write-tree"),paths,policy:hash(JSON.stringify(r))};
    }finally{rmSync(temp,{recursive:true,force:true})}
  }
  function reconcile(op:Intent){
    owned();
    const head=git(r.folder,"rev-parse","HEAD");
    ensure(op.policy===hash(JSON.stringify(r)) && op.branch===r.branch &&
      git(r.folder,"show","-s","--format=%P%n%T%n%s",head)===[op.parent,op.tree,"feat: implement "+r.branch+" "+op.id].join("\n"),
      "Commit outcome uncertain");
    verify(head);
    return head;
  }
  return {
    owned,plan,reconcile,
    ready(){owned();clean(r.folder);ensure(git(r.folder,"rev-parse","HEAD")===r.base,"Unexpected base")},
    prepare(){
      preflight();clean(r.root);
      ensure(!remote(r.branch),"Branch already published");
      git(r.root,"worktree","add","-b",r.branch,r.folder,r.base);
      owned();
    },
    diff(candidate:string){
      verify(candidate);
      const diff=git(r.folder,"diff","--no-color","--no-ext-diff","--no-textconv",r.base,candidate,"--");
      ensure(diff.length<=120000,"Diff exceeds context limit");
      return diff;
    },
    commit(parent=r.base,op=plan(parent)){
      owned();
      ensure(op.parent===parent && op.policy===hash(JSON.stringify(r)) && git(r.folder,"rev-parse","HEAD")===parent,"Unexpected parent");
      git(r.folder,"add","--",...op.paths);
      ensure(git(r.folder,"write-tree")===op.tree,"Tree changed");
      git(r.folder,"commit","-m","feat: implement "+r.branch+" "+op.id);
      return reconcile(op);
    },
    verify,
    push(candidate:string,evidence:Evidence[]){
      verify(candidate);
      ensure(checks.slice(0,4).every(id=>evidence.some(e=>e.id===id && e.code===0 && e.result==="PASS" &&
        e.base===r.base && e.candidate===candidate)),"Missing mandatory evidence");
      const prior=remote(r.branch);
      if(prior===candidate) return candidate;
      ensure(!prior,"Remote branch conflict");
      git(r.folder,"push","--set-upstream","origin","refs/heads/"+r.branch+":refs/heads/"+r.branch);
      ensure(remote(r.branch)===candidate,"Unconfirmed push");
      return candidate;
    }
  };
}

// A trusted, independently isolated verifier owns test discovery and project-specific policy.
// Never take its executable or arguments from a task, repository file or model.
export function verifyCandidate(r:Repo,candidate:string,verifier:string,source=definitions){
  const repo=repository(r);
  repo.verify(candidate);
  const gates=checks.map((id,i):Evidence=>{
    if(i>2) return runGate(id,[],{definitions:source,repo:r.folder,base:r.base,candidate});
    ensure(verifier.startsWith("/") && lstatSync(verifier).isFile() && source[id],"Missing trusted verifier or gate");
    const run=spawnSync(verifier,[id,r.base,candidate],{cwd:r.folder,timeout:60000,
      env:{PATH:"/usr/bin:/bin",LC_ALL:"C"},encoding:"utf8"});
    return {id,version:hash(source[id]),input:hash(r.base+candidate),base:r.base,candidate,mandatory:true,
      result:run.status===0?"PASS":run.status===1?"FAIL":"BLOCKED",code:run.status,
      log:"Verifier exit "+(run.status??"unavailable")+" · output digest "+hash(run.stdout??"")};
  });
  repo.verify(candidate);
  return gates;
}
