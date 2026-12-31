import type { Override } from "./schema.ts";

export const loader = "agentcraft_load_skill";
export const warning = "Orchestrated by instruction only. Roam may allow direct messages and sibling answers.";
export type Skill = {assignment:string;id:string;name:string;description:string;when:string;body:string};
export type Definition = {
  id:string;version:number;revision:string;displayName:string;description:string;contract:string;
  assignments:({text:string}|{ids:string[]})[];instructions:string;catalog:Skill[];settings:Override;
};
export type Choice = {provider:string;model:string;thinking:string};
export type Effective = Choice & {
  tools:string[];skills:string[];mandatorySkills:string[];communication:"orchestrated"|"direct";
};
export type Instance = {
  agentInstanceId:string;roleId:string;teamId:string;sessionId:string;conversationId:string;
  revision:string;owner:number;config:Effective;phase:"pending"|"ready"|"closing"|"archived";
  submission:number|null;request:string|null;
  history?:{action:string;at:number}[];
  deliveries?:{key:string;digest:string;submission:number|null}[];
};
export type Team = {schemaVersion:1|2;teamId:string;sessionId:string;machine:string;folder:string;members:Instance[]};
export function ensure(value:unknown,reason:string):asserts value {
  if(!value) throw Error(reason);
}
export function unique(values:string[],subject:string){
  ensure(new Set(values).size===values.length,"Duplicate "+subject);
}
export function resolve(role:Definition,base:Choice,change:Override={}):Effective{
  const {provider,model,thinking}=base;
  const c={provider,model,thinking,...role.settings,...change};
  const communication=c.communication??"orchestrated";
  ensure(communication!=="strict","Strict communication is unavailable on this SDK");
  const skills=change.skills??role.catalog.map(s=>s.id);
  const mandatorySkills=c.mandatorySkills??[];
  const tools=c.tools??[];
  unique(skills,"assignment"); unique(mandatorySkills,"mandatory skill"); unique(tools,"tool");
  ensure(skills.every(id=>role.catalog.some(s=>s.id===id)),"Skill outside the role catalog");
  ensure(mandatorySkills.every(id=>skills.includes(id)),"Mandatory skill is not assigned");
  ensure(tools.every(tool=>role.settings.tools?.includes(tool)),"Tool exceeds role grants");
  ensure(skills.length===mandatorySkills.length || tools.includes(loader),"Missing skill loader");
  ensure(c.provider && c.model && c.thinking,"No session model");
  return {provider:c.provider,model:c.model,thinking:c.thinking,tools,skills,mandatorySkills,communication};
}
export function member(team:Team|null,session:string,key:string){
  if(!team || team.sessionId!==session) return;
  return team.members.find(m=>m.sessionId===session && m.teamId===team.teamId && m.conversationId===key);
}
export function active(team:Team|null,session:string,key:string,roles:Definition[]){
  const agent=member(team,session,key);
  const role=roles.find(r=>r.id===agent?.roleId);
  if(!role || agent?.phase!=="ready" || role.revision!==agent.revision) return;
  return {role,agent};
}
export function prompt({role,agent}:NonNullable<ReturnType<typeof active>>){
  const c=agent.config;
  const notes=new Map(role.catalog.filter(s=>c.skills.includes(s.id)).map(s=>[s.id,s.assignment]));
  const blocks=role.assignments.map(block=>"text" in block ? block.text :
    block.ids.map(id=>notes.get(id)).filter(Boolean).join("\n"));
  const visible=blocks.filter((block,i)=>block && !(block.startsWith("For ") && !blocks[i+1]));
  const contract=role.contract.replace(/^## Assigned Skills$/m,()=>["## Assigned Skills",...visible].join("\n\n"));
  const lines=[contract,role.instructions];
  if(c.tools.includes(loader)) lines.push("Before applying an on-demand skill, call "+loader+" with its exact name.");
  if(c.communication==="orchestrated") lines.push("Route results through AgentCraft. Do not send messages to other agents or read their answers.");
  for(const s of role.catalog){
    if(!c.skills.includes(s.id)) continue;
    lines.push([s.id,s.name,s.description,"Apply when: "+s.when].join(" | "));
    if(c.mandatorySkills.includes(s.id)) lines.push(s.body);
  }
  return lines.join("\n\n");
}
export function load(binding:ReturnType<typeof active>,id:string){
  const config=binding?.agent.config;
  const skill=config?.tools.includes(loader) && config.skills.includes(id)
    ? binding?.role.catalog.find(s=>s.id===id) : undefined;
  return skill ? {allowed:true,content:skill.body} : {allowed:false,content:"Skill unavailable for this conversation."};
}
