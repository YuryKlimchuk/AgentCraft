import { contribute,defineFacet,obj,str,bool,type Context } from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import {
  defineExtension,section,WorkerRuntime,admitBySessionAccess,hook,GenerationTask,ToolTask
} from "@earendil-works/pi-roam/v1/worker";
import {
  answered,defineTool,HarnessPlugins,SessionSettings,SessionHarness,HeldThings
} from "@earendil-works/pi-roam/v1/worker/harness";
import { roles } from "./catalog.ts";
import { loader,load,prompt,ensure,member } from "./domain.ts";
import { Management,teamPlugin } from "./plugin.ts";
import { ownerTask,manager,readTeam,trusted,matches } from "./roam.ts";

export default defineFacet(host=>{
  let queue=Promise.resolve();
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
      status:(_,c)=>run(c,ops=>ops.status()),
      preflight:({roles},c)=>run(c,ops=>ops.preflight(roles)),
      create:({roles},c)=>run(c,ops=>ops.create(roles)),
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
    part.contribute(HarnessPlugins,[defineExtension({
      name:teamPlugin.id("roles"),tools:[tool],tasks:[ownerTask],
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
