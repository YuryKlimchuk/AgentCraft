import { plugin, obj, Session, SessionId, method, str, arr, opt, oneOf } from "@earendil-works/pi-roam/v1";
import { Override } from "./schema.ts";

export const teamPlugin=plugin("agentcraft.team");
export const Management=teamPlugin.remote("management",{
  version:1,params:{session:SessionId},hostAddress:({session})=>Session({session}),admission:obj({}),
  methods:{
    status:method(obj({}),str()),
    create:method(obj({roles:arr(obj({roleId:str(),override:opt(Override)}))}),str()),
    send:method(obj({agentInstanceId:str(),text:str({min:1}),requestId:str({min:1,max:128})}),str()),
    control:method(obj({action:oneOf("stop","archive"),agentInstanceId:opt(str())}),str())
  },
  ticks:{configure:{gives:["status","create","send","control"]}}
});
