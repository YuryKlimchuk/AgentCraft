import { plugin, obj, Session, SessionId, method, bool, int, str, arr, opt, oneOf } from "@earendil-works/pi-roam/v1";
import { Override } from "./schema.ts";

export const teamPlugin=plugin("agentcraft.team");
export const Management=teamPlugin.remote("management",{
  version:3,params:{session:SessionId},hostAddress:({session})=>Session({session}),admission:obj({}),
  methods:{
    execution:method(obj({
      action:oneOf("inspect","start","advance","pause","resume","cancel","answer"),version:int({min:0}),
      product:opt(bool()),checklist:opt(bool()),metrics:opt(bool()),
      delegation:opt(obj({question:str({min:1,max:500}),options:arr(str({min:1,max:200})),grounds:str({min:1,max:800})})),
      task:opt(str()),goal:opt(str({max:8000})),criteria:opt(str({max:4000})),question:opt(str()),
      flow:opt(oneOf("feature","bug-fix","market-research","documentation-only")),
      mode:opt(oneOf("SUPERVISED","AUTONOMOUS")),answer:opt(str({max:4000})),grounds:opt(str({max:4000}))
    }),str()),
    status:method(obj({}),str()),
    preflight:method(obj({expected:opt(str()),roles:arr(obj({roleId:str(),override:opt(Override)}))}),str()),
    create:method(obj({expected:opt(str()),roles:arr(obj({roleId:str(),override:opt(Override)}))}),str()),
    send:method(obj({agentInstanceId:str(),text:str({min:1}),requestId:str({min:1,max:128})}),str()),
    control:method(obj({action:oneOf("stop","archive"),scope:oneOf("instance","team"),teamId:str({min:1}),agentInstanceId:opt(str({min:1}))}),str())
  },
  ticks:{configure:{gives:["execution","status","preflight","create","send","control"]}}
});
