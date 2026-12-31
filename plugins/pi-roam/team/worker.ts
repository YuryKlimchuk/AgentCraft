import {drive} from "./background.ts";
import {checkContent} from "./execution.ts";
import {execute} from "./tasks.ts";
import { contribute,defineFacet,obj,str,bool,oneOf,type Context } from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import {
  defineExtension,section,LiveDoc,WorkerBusy,WorkerRuntime,admitBySessionAccess,hook,GenerationTask,ToolTask
} from "@earendil-works/pi-roam/v1/worker";
import {
  answered,defineTool,HarnessPlugins,SessionSettings,SessionHarness,HeldThings
} from "@earendil-works/pi-roam/v1/worker/harness";
import { roles } from "./catalog.ts";
import { loader,load,prompt,ensure,member } from "./domain.ts";
import { Management,teamPlugin } from "./plugin.ts";
import { assignment,draft,ownerTask,manager,readTeam,trusted,matches } from "./roam.ts";

export default defineFacet(host=>{
  let queue=Promise.resolve();
  let notify=()=>{};
  host.serve(Management,({session},principal,_admitted,self)=>{
    const runtime=self.registry(WorkerRuntime);
    const service=manager(session,roles,self.registry(SessionSettings),
      self.registry(SessionHarness),self.registry(HeldThings));
    const run=async (c:Context,
      fn:(ops:Awaited<ReturnType<ReturnType<typeof manager>["access"]>>)=>Promise<string>)=>{
      ensure(runtime.value.session===session && principal.kind==="person","Session editor required");
      const job=queue.then(async()=>fn(await service.access(c)));
      queue=job.then(()=>{},()=>{});
      return job;
    };
    return {
      execution:(cmd,c)=>run(c,async ops=>{
        try{return await execute(ops,cmd,principal,session,roles)}
        finally{if(cmd.action!=="inspect" && cmd.action!=="advance") notify()}
      }),
      status:(_,c)=>run(c,ops=>ops.status()),
      preflight:({roles,expected},c)=>run(c,ops=>ops.preflight(roles,expected)),
      create:({roles,expected},c)=>run(c,ops=>ops.create(roles,expected)),
      send:({agentInstanceId,text,requestId},c)=>run(c,ops=>{
        ensure(principal.kind==="person","Person required");
        return ops.send(agentInstanceId,text,requestId,principal);
      }),
      control:(target,c)=>run(c,ops=>ops.control(target.action,target))
    };
  },{admit:admitBySessionAccess(Management)});

  contribute(host,teamPlugin.id("profiles"),part=>{
    const settings=part.registry(SessionSettings);
    const held=part.registry(HeldThings);
    const runtime=part.registry(WorkerRuntime);
    const harness=part.registry(SessionHarness);
    const wake=part.writable(0);
    const busy=part.writable(0);
    part.contribute(WorkerBusy,busy);
    notify=()=>wake.set(wake.value+1);
    part.on(harness,()=>notify());
    part.on(wake,async({value},context)=>{
      const open=harness.value;
      if(!open || open.closing || runtime.value.ending) return;
      busy.set(1);
      try{
        await open.ready(context);
        const job=(await open.durable.snapshot(assignment,context))?.current;
        if(job) await drive(runtime.value,job,context,()=>wake.value!==value || open.closing);
      }finally{busy.set(0)}
    });
    const current=(team:Awaited<ReturnType<typeof readTeam>>,key:ReturnType<typeof conversationKey>)=>
      trusted(team,runtime.value.session,key,roles,settings.value,held.value);
    const tool=defineTool({
      name:loader,direct:true,description:"Load an assigned AgentCraft skill by exact name.",
      parameters:obj({name:str()}),structuredOutputSchema:obj({allowed:bool(),content:str()}),
      replay:"safe",
      execute:async({name},api,c)=>{
        const binding=current(await readTeam(api,c,runtime.value.session,roles),conversationKey(api.conversationId));
        return answered(load(binding && matches(await api.agent(c),binding.agent.config)?binding:undefined,name));
      }
    });
    const propose=defineTool({
      name:"agentcraft_propose_task",direct:true,replay:"safe",
      description:"Main conversation only. Draft a workflow and goal for owner review in Manage team. This never approves, starts or publishes work.",
      parameters:obj({goal:str({min:1,max:8000}),criteria:str({min:1,max:4000}),
        flow:oneOf("feature","bug-fix","documentation-only","market-research")}),
      structuredOutputSchema:obj({saved:bool()}),
      execute:async(input,api,c)=>{
        const state=settings.value;
        if(!state?.known || state.ended || state.main!==conversationKey(api.conversationId)) return answered({saved:false});
        checkContent(JSON.stringify(input));
        await api.commit(async tx=>{(await tx.doc(draft)).json=JSON.stringify(input)},c);
        return answered({saved:true});
      }
    });
    part.contribute(HarnessPlugins,[defineExtension({
      name:teamPlugin.id("roles"),tools:[tool,propose],tasks:[ownerTask],
      sections:[section("agentcraft_profile",async(input,c)=>{
        const binding=current(await readTeam(input.read,c,runtime.value.session,roles),conversationKey(input.conversationId));
        if(binding && matches(input.agent,binding.agent.config)) return prompt(binding);
      })],
      hooks:[
        hook(GenerationTask,{beforeRequest:async({messages},api,c)=>{
          const binding=current(await readTeam(api,c,runtime.value.session,roles),conversationKey(api.conversationId));
          if(binding?.agent.config.tools.includes(loader)) return;
          return {messages:messages.map(m=>m.role==="system" && m.toolsAdded?.some(t=>t.name===loader)
            ? {...m,toolsAdded:m.toolsAdded.filter(t=>t.name!==loader)} : m)};
        }}),
        hook(ToolTask,{beforeTool:async(call,api,c)=>{
          const key=conversationKey(api.conversationId);
          const state=settings.value;
          if(state?.known && key===state.main){
            const open=harness.value;
            if(!open || open.closing) return {block:"Session unavailable"};
            const decision=await open.durable.commit(async tx=>{
              const run=(await tx.doc(LiveDoc,api.conversationId)).run;
              for(const id of run?.inputs??[]){
                const input=await tx.submission(id);
                if(input?.requestId?.startsWith("agentcraft-decision-")) return true;
              }
              return false;
            },c);
            if(decision) return {block:"AgentCraft decisions cannot execute tools"};
          }
          const team=await readTeam(api,c,runtime.value.session,roles);
          if(!member(team,runtime.value.session,key)) return;
          const binding=current(team,key);
          if(!binding || !matches(await api.agent(c),binding.agent.config))
            return {block:"AgentCraft binding or settings unavailable"};
          if(call.name==="bash" && !binding.agent.config.tools.includes("bash"))
            return {block:"Shell access disabled"};
        }})
      ]
    })]);
  });
});
