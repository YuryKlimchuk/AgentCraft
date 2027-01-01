import type {Flow} from "./routes.ts";
import {ensure,unique} from "./domain.ts";
import {checkContent,hash} from "./execution.ts";
import {github,transport} from "./github.ts";

export type Source={kind:"github";url:string;variable:string;conventions:string};
export type Issue={number:number;title:string;labels:string[];body:string};
export type IssueList={repository:string;issues:Issue[];snapshot:string};
export type RouteChoice={number:number;flow:Flow};
export type Selection={repository:string;conventions:string;issues:Issue[];snapshot:string;requested:RouteChoice[]};
type Identity={project:string;owner:string};

export function sourceSettings(input:Source):Source{
  const {kind,url,variable,conventions}=input;
  ensure(kind==="github" && /^https:\/\/github\.com\/[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+\/?$/.test(url) &&
    !url.includes("..") && !url.endsWith("/.") && url.length<=300,"Use https://github.com/owner/repository");
  ensure(/^[A-Z][A-Z0-9_]{0,99}$/.test(variable) && !["AGENTCRAFT_GITHUB_READ_GRANTS","AGENTCRAFT_GITHUB_WRITE_GRANTS"].includes(variable),
    "Enter the approved environment variable name only");
  ensure(typeof conventions==="string" && conventions.length<=2000,"Invalid project conventions");
  const source={kind,url:url.replace(/\/$/,"").replace(/\.git$/,""),variable,conventions:conventions.trim()};
  ensure(!source.url.endsWith("/") && !source.url.endsWith("/.") && !source.url.endsWith(".git"),"Invalid repository");
  checkContent(JSON.stringify(source));
  return source;
}

function credential(source:Source,identity:Identity,env:NodeJS.ProcessEnv){
  let grants:unknown;
  try{grants=JSON.parse(env.AGENTCRAFT_GITHUB_READ_GRANTS??"[]")}catch{throw Error("Invalid GitHub read grants")}
  const repo=source.url.slice("https://github.com/".length);
  ensure(Array.isArray(grants) && grants.some(g=>g && g.owner===identity.owner && g.project===identity.project &&
    g.repository===repo && g.variable===source.variable),"No GitHub read grant for this editor, project and repository");
  const token=env[source.variable];
  ensure(token && !/\s/.test(token),"GitHub credential unavailable in the session worker");
  return token;
}

export function checkCredential(source:Source,identity:Identity){
  credential(sourceSettings(source),identity,process.env);
}

export async function listIssues(input:Source,identity:Identity,env=process.env,send:typeof fetch=fetch):Promise<IssueList>{
  const source=sourceSettings(input);
  const token=credential(source,identity,env);
  const repository=source.url.slice("https://github.com/".length);
  const read=github({repository,actions:["list"],maxWrites:0},transport(token,send),{},()=>{throw Error("Read only")});
  let rows;
  try{rows=await read("list","")}catch(error){
    const reason=error instanceof Error?error.message:"";
    if(["Rate limited","GitHub permission denied","Incomplete issue list"].includes(reason)) throw Error(reason);
    throw Error("Could not read GitHub issues. Check access and connectivity.");
  }
  ensure(Array.isArray(rows),"Invalid issue list");
  const issues:Issue[]=rows.map(row=>{
    ensure(row && Number.isSafeInteger(row.number) && row.number>0 && typeof row.title==="string" &&
      row.title.trim() && (row.body==null || typeof row.body==="string") && Array.isArray(row.labels),"Invalid GitHub issue");
    const labels=row.labels.map((label:unknown)=>{
      const name=typeof label==="string"?label:(label as {name?:unknown})?.name;
      ensure(typeof name==="string","Invalid issue label");
      return name;
    });
    const issue={number:row.number,title:row.title,labels,body:row.body??""};
    const json=JSON.stringify(issue);
    ensure(!json.includes(token),"Sensitive content in issue");
    checkContent(json);
    return issue;
  });
  unique(issues.map(x=>String(x.number)),"issue");
  ensure(JSON.stringify(issues).length<=1000000,"Issue list too large");
  return {repository,issues,snapshot:hash(JSON.stringify([identity,source,issues]))};
}

export function selectIssues(source:Source,list:IssueList,snapshot:string,numbers:number[],requested:RouteChoice[]=[]):Selection{
  ensure(snapshot===list.snapshot && source.url==="https://github.com/"+list.repository,"Issues changed. Refresh and review.");
  ensure(numbers.length>0 && numbers.length<=10,"Select one to ten issues");
  unique(numbers.map(String),"selected issue");
  unique(requested.map(x=>String(x.number)),"workflow choice");
  ensure(requested.every(x=>numbers.includes(x.number) && ["feature","bug-fix","market-research","documentation-only"].includes(x.flow)),
    "Invalid selected workflow");
  const issues=numbers.map(n=>{
    const row=list.issues.find(i=>i.number===n);
    ensure(row,"Unknown issue");
    return row;
  });
  ensure(JSON.stringify(issues).length<=60000,"Selection too large for the main conversation");
  return {repository:list.repository,conventions:source.conventions,issues,snapshot,requested};
}

// Limit the prompt independently of REST page size. Never serialize the grant.
export async function issuePage(source:Source,identity:Identity,offset:number,env=process.env,send:typeof fetch=fetch){
  const list=await listIssues(source,{owner:identity.owner,project:identity.project},env,send);
  const items=list.issues.slice(offset,offset+20).map(({number,title,labels,body})=>({
    number,title,labels,description:body.slice(0,1200),truncated:body.length>1200
  }));
  const next=offset+items.length;
  return {repository:list.repository,conventions:source.conventions,total:list.issues.length,
    items,nextOffset:next<list.issues.length?next:undefined};
}
