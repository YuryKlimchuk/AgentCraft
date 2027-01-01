import { obj, str, arr, lit, opt, oneOf, int, checkValue, type Static } from "@earendil-works/pi-roam/v1";

import {ModelChoice} from "@earendil-works/pi-roam/v1/harness";
export type ModelMap=Record<string,ModelChoice>;
export const ProfileChange=obj({revision:int({min:0}),name:str({max:80}),action:oneOf("save","select","customize"),
  rows:arr(obj({role:str({min:1,max:100}),choice:ModelChoice}))});
export type ProfileChange=Static<typeof ProfileChange>;

const id = str({pattern:"^[a-z][a-z0-9-]*$",max:100});
const options = {
  provider:opt(str({min:1,max:160})), model:opt(str({min:1,max:200})),
  thinking:opt(oneOf("off","minimal","low","medium","high","xhigh","max")),
  communication:opt(oneOf("orchestrated","direct","strict")),
  mandatorySkills:opt(arr(id)),
  tools:opt(arr(oneOf("read","write","edit","bash","agentcraft_load_skill")))
};
export const Override = obj({...options,skills:opt(arr(id))});
export type Override = Static<typeof Override>;
export const Config = obj({
  schemaVersion:lit(1), defaults:obj(options),
  roles:arr(obj({...options,id,version:int({min:1}),displayName:opt(str({min:1,max:100})),
    skills:opt(arr(id)),instructions:opt(id)}))
});
export function configuration(input:unknown) {
  const error=checkValue(Config,input);
  if(error) throw Error(error);
  return input as Static<typeof Config>;
}
export function override(input:unknown):Override {
  const error=checkValue(Override,input);
  if(error) throw Error(error);
  return input as Override;
}
