import { plugin, obj, Session, SessionId, method, bool, int, str, arr, opt, oneOf } from "@earendil-works/pi-roam/v1";
import { Override,ProfileChange } from "./schema.ts";

export const teamPlugin=plugin("agentcraft.team");
export const Management=teamPlugin.remote("management",{
  version:10,params:{session:SessionId},hostAddress:({session})=>Session({session}),admission:obj({}),
  methods:{
    execution:method(obj({
      action:oneOf("retry","card","dismiss","inspect","start","advance","pause","resume","cancel","answer","authorize","recheck","revoke","recommend"),version:int({min:0}),
      decisions:opt(arr(str({min:1,max:100}))),plan:opt(arr(obj({number:opt(int({min:1})),goal:str({min:1,max:8000}),criteria:str({min:1,max:4000}),
        flow:oneOf("feature","bug-fix","documentation-only","market-research"),dependencies:arr(int({min:1,max:10}))}))),
      policy:opt(oneOf("pause-batch","continue-independent")),snapshot:opt(str()),
      profileRevision:opt(int({min:0})),product:opt(bool()),guide:opt(bool()),reviewRecord:opt(str({max:4000})),openSpec:opt(bool()),checklist:opt(bool()),metrics:opt(bool()),
      delegation:opt(obj({excluded:opt(arr(str({min:1,max:1000}))),steps:arr(str({min:1,max:40})),limit:int({min:1,max:50}),grounds:str({min:1,max:2000})})),
      digest:opt(str()),draftId:opt(str()),projectId:opt(str()),
      task:opt(str()),goal:opt(str({max:8000})),criteria:opt(str({max:4000})),question:opt(str()),
      flow:opt(oneOf("feature","bug-fix","market-research","documentation-only")),
      mode:opt(oneOf("SUPERVISED","AUTONOMOUS")),gate:opt(oneOf("Approve","Rework","Stop")),answer:opt(str({max:4000})),grounds:opt(str({max:4000}))
    }),str()),
    milestone:method(obj({task:str(),index:int({min:0}),version:int({min:0})}),str()),
    issueChange:method(obj({id:str(),confirm:bool()}),str()),
    source:method(obj({revision:int({min:0}),settings:opt(obj({url:str({max:300}),variable:str({max:100}),conventions:str({max:2000})}))}),str()),
    readAccess:method(obj({revision:int({min:0}),allow:bool()}),str()),
    issues:method(obj({revision:int({min:0}),action:oneOf("check","list","share","clear"),snapshot:opt(str()),numbers:opt(arr(int({min:1}))),
      requested:opt(arr(obj({number:int({min:1}),flow:oneOf("feature","bug-fix","market-research","documentation-only")})))}),str()),
    profile:method(ProfileChange,str()),
    status:method(obj({}),str()),
    preflight:method(obj({expected:opt(str()),roles:arr(obj({roleId:str(),override:opt(Override)}))}),str()),
    create:method(obj({expected:opt(str()),roles:arr(obj({roleId:str(),override:opt(Override)}))}),str()),
    send:method(obj({agentInstanceId:str(),text:str({min:1}),requestId:str({min:1,max:128})}),str()),
    control:method(obj({action:oneOf("stop","archive"),scope:oneOf("instance","team"),teamId:str({min:1}),agentInstanceId:opt(str({min:1}))}),str())
  },
  ticks:{configure:{gives:["readAccess","source","issues","profile","execution","status","preflight","create","send","control"]}}
});
