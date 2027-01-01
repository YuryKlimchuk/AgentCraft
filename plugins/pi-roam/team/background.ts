import {setTimeout as delay} from "node:timers/promises";
import {withTicks,type Context} from "@earendil-works/pi-roam/v1";
import type {WorkerRuntime} from "@earendil-works/pi-roam/v1/worker";
import {focus} from "./routes.ts";
import {Management} from "./plugin.ts";
import type {Assignment} from "./roam.ts";
import type {Project} from "./execution.ts";

// A fresh admission for every step observes revoked configure access. The only
// source of the principal is the session's authenticated start transaction.
export async function drive(runtime:WorkerRuntime,job:Assignment,context:Context,changed:()=>boolean){
  const session=runtime.session;
  while(!runtime.ending && !context.abortSignal?.aborted && !changed()){
    const pending=await runtime.host.root(async c=>{
      const api=withTicks(await c.get(Management,{session}),"configure");
      if(!api) return false;
      const p:Project=JSON.parse(await api.execution({action:"inspect",version:0},c));
      if(p.session!==session || p.projectId!==job.project || p.owner!==job.person.person) return false;
      const first=p.tasks.find(t=>t.id===job.task);
      const task=first?.batch?focus(p.tasks.filter(t=>t.batch?.id===first.batch?.id)):first;
      if(!task || changed()) return false;
      const automatic=task.status==="WAITING_FOR_HUMAN" && task.mode==="AUTONOMOUS" &&
        !!task.delegation && !task.questions.at(-1)?.personal;
      if(!automatic && !(task.status==="WAITING_FOR_HUMAN" && task.questions.at(-1)?.advising) && !["QUEUED","PREPARING","RUNNING","VERIFYING","REWORK"].includes(task.status)) return false;
      const updated:Project=JSON.parse(await api.execution({action:"advance",task:task.id,version:p.revision},c));
      return updated.revision===p.revision?400:10;
    },context,{principal:job.person});
    if(!pending) return;
    await delay(pending,undefined,{signal:context.abortSignal});
  }
}
