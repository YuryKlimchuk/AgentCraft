export type Skill = { name: string; description: string; body: string };
export type Profile = { id: string; contract: string; skills: Skill[] };
export type Row = { name?: string; archived?: boolean; tools?: readonly string[] | null };
export const TOOL = "agentcraft_load_skill";

// The worker supplies the row from its own session, never from tool arguments.
export function resolve(catalog: readonly Profile[], row?: Row) {
  if (!row || row.archived || !row.tools?.includes(TOOL)) return;
  return catalog.find(p => row.name === "ac-" + p.id);
}

export function render(profile?: Profile) {
  if (!profile) return undefined;
  return [
    profile.contract,
    "AgentCraft skills for this role. Match the task to the descriptions below.",
    "Before using a matching skill, call " + TOOL + " with its exact name.",
    "Use this catalog for AgentCraft skills. If none matches, continue without one.",
    ...profile.skills.map(s => "- " + s.name + ": " + s.description)
  ].join("\n");
}

export function loadSkill(profile: Profile | undefined, name: string) {
  const skill = profile?.skills.find(s => s.name === name);
  return skill ? { allowed: true, content: skill.body }
               : { allowed: false, content: "Skill unavailable for this conversation." };
}
