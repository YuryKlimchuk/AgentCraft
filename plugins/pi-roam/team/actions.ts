import {ensure,unique} from "./domain.ts";
import {github,transport,type Ledger} from "./github.ts";
import {checkContent,hash} from "./execution.ts";
import {sourceSettings,type Source} from "./sources.ts";
import type {Flow} from "./routes.ts";

export type Change={operation:"create"|"comment"|"labels";number?:number;title?:string;text?:string;values?:string[]};
type Scope={project:string;owner:string;repository:string;variable:string};
export type Milestone={operation:"labels"|"assign";at:"start"|"accepted";values:string[]};
export type Intent=Pick<Scope,"project"|"owner"|"repository"> & {id:string;change:Change|{operation:"assign";number:number;values:string[];title?:never;text?:never};task?:string;milestone?:Milestone;flow?:Flow;at:number;version:string};
type Rule=Scope & {chat:Change["operation"][];workflow?:{flow:Flow;at:"start"|"accepted";operation:"labels"|"assign";values:string[]}[];limit:number};

function rule(scope:Scope,env:NodeJS.ProcessEnv):Rule{
  let rules:unknown;
  try{rules=JSON.parse(env.AGENTCRAFT_GITHUB_WRITE_GRANTS??"[]")}catch{throw Error("Invalid GitHub write grants")}
  ensure(Array.isArray(rules),"Invalid GitHub write grants");
  const matches=rules.filter(r=>r && r.project===scope.project && r.owner===scope.owner &&
    r.repository===scope.repository && r.variable===scope.variable);
  const grant=matches[0];
  ensure(matches.length===1 && Array.isArray(grant.chat) && Number.isSafeInteger(grant.limit) &&
    grant.limit>0 && grant.limit<=100,"Missing or ambiguous GitHub write grant");
  return grant;
}

function values(items?:string[]){
  ensure(items && items.length>0 && items.length<=50 && items.every(x=>typeof x==="string" && x.trim() && x.length<=100),"Invalid target values");
  unique(items,"target value");
}

export function validateChange(input:Change){
  checkContent(JSON.stringify(input));
  if(input.operation==="create"){
    ensure(input.title?.trim() && !input.number && !input.values,"Provide one issue title");
  }else{
    ensure(input.number && Number.isSafeInteger(input.number) && input.number>0 && !input.title,"Provide one issue number");
    if(input.operation==="labels"){
      ensure(!input.text,"Labels only");
      values(input.values);
    }else ensure(input.operation==="comment" && input.text?.trim() && !input.values,"Provide one comment");
  }
}

export function writeScope(source:Source,project:string,owner:string):Scope{
  const verified=sourceSettings(source);
  return {project,owner,repository:verified.url.slice("https://github.com/".length),variable:verified.variable};
}

export function milestones(scope:Scope,flow:Flow,env=process.env){
  const rules=rule(scope,env).workflow??[];
  ensure(Array.isArray(rules),"Invalid workflow rules");
  return rules.filter(row=>row.flow===flow).map(row=>{
    ensure(["start","accepted"].includes(row.at) && ["labels","assign"].includes(row.operation),"Unsupported workflow action");
    values(row.values);
    checkContent(JSON.stringify(row.values));
    return {operation:row.operation,at:row.at,values:row.values};
  });
}

export async function applyChange(intent:Intent,scope:Scope,version:string,ledger:Ledger,save:()=>void,
  env=process.env,send:typeof fetch=fetch){
  const {change,id}=intent;
  if(intent.milestone){
    const row=intent.milestone;
    ensure(intent.task && intent.flow && change.number && row.operation===change.operation &&
      JSON.stringify(row.values)===JSON.stringify(change.values) && milestones(scope,intent.flow,env).some(x=>
        JSON.stringify(x)===JSON.stringify(row)),"Workflow action denied");
  }else{
    ensure(change.operation!=="assign","Assignment requires a workflow");
    validateChange(change);
  }
  ensure(intent.project===scope.project && intent.owner===scope.owner && intent.repository===scope.repository &&
    intent.version===version && id,"Stale GitHub request");
  const grant=rule(scope,env);
  ensure(intent.milestone || grant.chat.includes(change.operation as Change["operation"]),"Chat action denied");
  const token=env[scope.variable];
  ensure(token && !/\s/.test(token) && !JSON.stringify(change).includes(token),"Unavailable GitHub credential");
  const request=transport(token,send);
  const api=github({repository:scope.repository,actions:[change.operation],maxWrites:grant.limit},async(method,path,body)=>{
    const row=await request(method,path,body);
    ensure(!JSON.stringify(row).includes(token),"Unsafe response");
    return row;
  },ledger,save);
  const {operation,...payload}=change;
  const key=hash(JSON.stringify([scope.project,scope.owner,id]));
  const result=await api(operation,key,payload) as {url?:string};
  const base="https://github.com/"+scope.repository+"/issues/";
  ensure(result.url && result.url.startsWith(base) && /^\d+(#issuecomment-\d+)?$/.test(result.url.slice(base.length)) &&
    (!change.number || result.url.split("#")[0]===base+change.number),"Check GitHub result before retrying");
  return result.url;
}
