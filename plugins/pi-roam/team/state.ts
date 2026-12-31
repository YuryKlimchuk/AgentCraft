import { ensure, resolve, unique, type Definition, type Team } from "./domain.ts";
import { override } from "./schema.ts";

const validId=(n:unknown)=>typeof n==="number" && Number.isSafeInteger(n) && n>0;
const text=(s:unknown)=>typeof s==="string" && !!s.trim();

// A malformed identity index has no safe first match. Leave the original document intact.
export function decode(json:string,session:string,roles:Definition[]):Team|null{
  let team:Team|null;
  try{team=JSON.parse(json)}catch{throw Error("Invalid bindings JSON")}
  if(team===null) return null;
  ensure(team.schemaVersion===1 || team.schemaVersion===2,"Unsupported bindings version");
  ensure(team.sessionId===session && text(team.teamId) && text(team.machine) && text(team.folder),"Invalid session or location");
  const rows=team.members;
  ensure(Array.isArray(rows),"Missing members");
  for(const key of ["agentInstanceId","conversationId","owner"] as const)
    unique(rows.map(m=>String(m[key])),key);
  unique(rows.filter(m=>m.phase!=="archived").map(m=>m.roleId),"active role");
  for(const m of rows){
    ensure(m.teamId===team.teamId && m.sessionId===session && text(m.agentInstanceId) &&
      text(m.conversationId) && validId(Number(m.conversationId)) && String(Number(m.conversationId))===m.conversationId &&
      validId(m.owner),"Invalid member identity");
    ensure(["pending","ready","closing","archived"].includes(m.phase),"Invalid phase");
    const role=roles.find(r=>r.id===m.roleId);
    ensure(text(m.roleId) && (role || m.phase==="archived") && text(m.revision),"Invalid role or revision");
    // A changed definition is never trusted for dispatch. Keep verified retirement available.
    const c=m.config;
    const change=override(c);
    ensure(text(c.provider) && text(c.model) && text(c.thinking) && c.communication &&
      c.tools && c.skills && c.mandatorySkills,"Incomplete policy");
    if(role && role.revision===m.revision) resolve(role,c,change);
    if(m.history!==undefined) ensure(Array.isArray(m.history) && m.history.length<=32 &&
      m.history.every(item=>text(item.action) && validId(item.at)),"Invalid member history");
    const deliveries=m.deliveries===undefined?[]:m.deliveries;
    ensure(Array.isArray(deliveries),"Invalid deliveries");
    unique(deliveries.map(d=>d.key),"request");
    for(const d of deliveries){
      ensure(text(d.key) && d.key.length<=128 && /^[a-f0-9]{64}$/.test(d.digest) &&
        (validId(d.submission) || (d===deliveries.at(-1) && d.submission===null)),"Invalid delivery");
    }
    const last=deliveries.findLast(d=>d.submission!==null);
    ensure((last?.submission??null)===m.submission && (last?.key??null)===m.request,"Invalid submission pointer");
  }
  return team;
}
