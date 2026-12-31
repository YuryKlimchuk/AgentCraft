// Disposable subprocess only. Interrupt the actual executor at a named
// boundary. The native session is a file-backed double. Git is real.
import fs from "node:fs";
import {syncBuiltinESMExports} from "node:module";
import {gunzipSync} from "node:zlib";
import {journal,producer} from "../team/execution.ts";
import {execute} from "../team/tasks.ts";
import {homedir} from "node:os";
import {definitions} from "../team/definitions.ts";
const [point,projectId]=process.argv.slice(2);
const home=homedir();
const store=journal(home+"/.agentcraft-team",projectId);
const p=store.load()!,task=p.tasks[0];
const roleId=producer[task.steps[task.index]];
const stop=()=>process.kill(process.pid,"SIGKILL");
const link=fs.linkSync;
fs.linkSync=(src,dest)=>{
  const saved=JSON.parse(gunzipSync(fs.readFileSync(src)).toString());
  const committed=saved.audit.at(-1)?.event.startsWith("committed ");
  if(committed && point==="commit") stop();
  link(src,dest);
  if(committed && point==="confirmed") stop();
};
syncBuiltinESMExports();
const path=home+"/native";
const status=()=>fs.existsSync(path)?fs.readFileSync(path,"utf8"):'{"members":[]}';
const created={agentInstanceId:"a",teamId:"t",conversationId:"1",roleId,revision:"1",sessionId:"session",phase:"ready",config:{tools:[]}};
const ops={project:()=>projectId,location:()=>task.folder,folder:()=>task.folder,status,preflight:()=>{},
  create(){
    fs.writeFileSync(path,JSON.stringify({teamId:"t",members:[created]}),{flag:"wx"});
    if(point==="registration") stop();
    return status();
  },
  send(_:string,body:string,key:string){
    const previous=JSON.parse(status()).members[0];
    if(previous.submission){
      if(previous.request!==key || previous.body!==body) throw Error("Duplicate send");
      return status();
    }
    fs.appendFileSync(home+"/sends","1");
    fs.writeFileSync(path,JSON.stringify({teamId:"t",members:[{...created,body,submission:1,request:key,run:"done",
      result:roleId==="developer"?"Implementation":JSON.stringify({question:"Label?",options:["A","B"],consequences:"Layout"})}]}));
    if(point==="send") stop();
    return status();
  }};
if(roleId==="developer"){
  for(const file of fs.readdirSync("../../quality-gates").filter(f=>f.startsWith("QG-")))
    definitions[file.slice(0,-3)]=fs.readFileSync("../../quality-gates/"+file,"utf8");
}
await execute(ops as never,{action:"advance",task:task.id,version:p.revision},{kind:"person",person:"owner",name:"Owner"} as never,
  "session",[{id:roleId,catalog:[]}] as never);
