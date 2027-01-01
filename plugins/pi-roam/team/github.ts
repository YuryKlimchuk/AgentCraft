import {ensure} from "./domain.ts";
import {hash} from "./execution.ts";

export type Operation="list"|"read"|"create"|"edit"|"comment"|"assign"|"labels"|"close"|"reopen"|
  "pull"|"updatePull"|"checks"|"merge"|"project";
export type Grant={repository:string;actions:Operation[];merge?:boolean;maxWrites:number};
export type Request=(method:string,path:string,body?:object)=>Promise<unknown>;
type Receipt={digest:string;state:"pending"|"confirmed";id?:number;url?:string};
export type Ledger=Record<string,Receipt>;
export function transport(token:string,send:typeof fetch=fetch):Request{
  return async(method,path,body)=>{
    ensure(token && path.startsWith("/") && !path.includes(".."),"Invalid GitHub request");
    const res=await send("https://api.github.com"+path,{method,signal:AbortSignal.timeout(15000),redirect:"error",
      headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"Content-Type":"application/json"},
      body:body?JSON.stringify(body):undefined});
    if(res.status===429 || (res.status===403 && res.headers.get("x-ratelimit-remaining")==="0")) throw Error("Rate limited");
    if([401,403].includes(res.status)) throw Error("GitHub permission denied");
    ensure(res.ok,"GitHub HTTP "+res.status);
    return res.status===204?{}:res.json();
  };
}
type Item={state?:string;id?:number;number?:number;body?:string;html_url?:string;head?:{sha:string;ref:string};base?:{ref:string};pull_request?:unknown};
type Payload={number?:number;title?:string;text?:string;values?:string[];head?:string;base?:string;sha?:string;
  status?:{projectId:string;itemId:string;fieldId:string;optionId:string}};
export function github(grant:Grant,request:Request,ledger:Ledger,save:()=>void){
  const repo=grant.repository;
  ensure(/^[\w-]+\/[\w.-]+$/.test(repo) && !repo.includes(".."),"Invalid repository");
  const prefix="/repos/"+repo;
  const get=async(path:string)=>request("GET",prefix+path);
  return async(op:Operation,key:string,data:Payload={})=>{
    ensure(grant.actions.includes(op),"GitHub operation denied");
    const n=data.number;
    if(!["list","create","pull","checks","project"].includes(op)) ensure(n && Number.isSafeInteger(n) && n>0,"Invalid number");
    if(op==="list"){
      const issues:Item[]=[];
      for(let page=1;page<=10;page++){
        const rows=await get("/issues?state=open&per_page=100&page="+page) as Item[];
        ensure(Array.isArray(rows) && rows.length<=100,"Incomplete issue list");
        issues.push(...rows.filter(x=>x.state==="open" && !x.pull_request));
        if(rows.length<100) return issues;
      }
      throw Error("Incomplete issue list");
    }
    if(op==="read") return get("/issues/"+n);
    if(["checks","merge","pull"].includes(op)) ensure(data.sha && /^[a-f0-9]{40}$/.test(data.sha),"Missing pinned head");
    if(op==="checks") return get("/commits/"+data.sha+"/check-runs");
    ensure(key.trim(),"Missing idempotency key");
    const identity=hash(repo+"\n"+key);
    const digest=hash(JSON.stringify([op,data]));
    const prior=ledger[identity];
    ensure(!prior || prior.digest===digest,"Key payload changed");
    if(prior?.state==="confirmed") return prior;
    const marker="<!-- agentcraft:"+identity+" -->";
    const text=(data.text??"")+"\n"+marker;
    let method="POST",path="/issues",body:object={title:data.title,body:text};
    switch(op){
      case "create":ensure(data.title,"Missing title");break;
      case "pull":{
        ensure(data.head?.startsWith("agentcraft/") && data.base && data.title,"Missing pull request binding");
        const branch=await get("/branches/"+encodeURIComponent(data.head!)) as {commit:{sha:string}};
        ensure(branch.commit.sha===data.sha,"Branch head changed");
        path="/pulls";body={title:data.title,body:text,head:data.head,base:data.base};break;
      }
      case "comment":path+="/"+n+"/comments";body={body:text};break;
      case "edit":case "updatePull":case "labels":case "assign":case "close":case "reopen":
        path=(op==="updatePull"?"/pulls/":"/issues/")+n;method="PATCH";
        body=op==="labels"?{labels:data.values}:op==="assign"?{assignees:data.values}:
          op==="close" || op==="reopen"?{state:op==="close"?"closed":"open"}:{title:data.title,body:data.text};
        break;
      case "merge":{
        ensure(grant.merge===true,"Merge disabled");
        const pr=await get("/pulls/"+n) as Item & {mergeable_state:string};
        ensure(pr.head?.sha===data.sha && pr.mergeable_state==="clean","Merge or branch policy blocked");
        path="/pulls/"+n+"/merge";method="PUT";body={sha:data.sha};break;
      }
      case "project":{
        ensure(data.status && Object.values(data.status).length===4 && Object.values(data.status).every(Boolean),"Projects Status mapping unavailable");
        path="/graphql";
        body={query:"mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$optionId:String!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{singleSelectOptionId:$optionId}}){projectV2Item{id}}}",variables:data.status};
        break;
      }
      default:throw Error("Unsupported GitHub action");
    }
    let item:Item;
    if(prior){
      ensure(["create","comment","pull"].includes(op),"Outcome uncertain. Reconcile manually.");
      const list:Item[]=[];
      const query=op==="comment"?"":op==="pull"?"state=all&base="+encodeURIComponent(data.base!)+"&":"state=all&";
      for(let page=1;page<=10;page++){
        const rows=await get(path+"?"+query+"per_page=100&page="+page) as Item[];
        ensure(Array.isArray(rows) && rows.length<=100,"Incomplete reconciliation");
        list.push(...rows);
        if(rows.length<100) break;
        ensure(page<10,"Incomplete reconciliation");
      }
      const matches=list.filter(x=>(op!=="create" || !x.pull_request) && x.body?.endsWith(marker) && (op!=="pull" ||
        (x.head?.sha===data.sha && x.head?.ref===data.head && x.base?.ref===data.base)));
      ensure(matches.length===1,"Outcome uncertain. Reconcile before retry.");
      item=matches[0];
    }else{
      ensure(Object.keys(ledger).length<grant.maxWrites,"Write limit");
      ledger[identity]={digest,state:"pending"};await save();
      const result=await request(method,op==="project"?path:prefix+path,body) as Item & {
        errors?:unknown;merged?:boolean;data?:{updateProjectV2ItemFieldValue?:{projectV2Item?:{id:string}}}
      };
      ensure(!result.errors && (op==="merge"?result.merged:op==="project"?
        result.data?.updateProjectV2ItemFieldValue?.projectV2Item?.id===data.status?.itemId:result.id),"Operation unconfirmed");
      item=result;
    }
    ledger[identity]={digest,state:"confirmed",id:item.number??item.id,url:item.html_url};
    await save();
    return ledger[identity];
  };
}
