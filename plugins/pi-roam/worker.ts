import { contribute, defineFacet, obj, str, bool } from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import { defineExtension, section } from "@earendil-works/pi-roam/v1/worker";
import { answered, defineTool, HarnessPlugins, SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { profiles } from "./plugin.ts";
import { catalog } from "./catalog.ts";
import { loadSkill, render, resolve, TOOL } from "./policy.ts";

export default defineFacet((host, _facet) => {
  contribute(host, profiles.id("roles"), self => {
    // Each contribution belongs to one session worker. Never cache a row across calls.
    const settings = self.registry(SessionSettings);
    function current(id: Parameters<typeof conversationKey>[0]) {
      const state = settings.value;
      if (!state?.known || state.ended) return undefined;
      const key = conversationKey(id);
      if (key === state.main) return undefined;
      return resolve(catalog, state.conversations.get(key));
    }
    const loader = defineTool({
      name: TOOL,
      direct: true,
      description: "Load an assigned AgentCraft skill by exact name from your role catalog.",
      parameters: obj({ name: str() }),
      structuredOutputSchema: obj({ allowed: bool(), content: str() }),
      replay: "safe",
      execute: async ({ name }, api) => answered(loadSkill(current(api.conversationId), name))
    });
    self.contribute(HarnessPlugins, [defineExtension({
      name: profiles.id("catalog"),
      sections: [section("agentcraft_profile", input => render(current(input.conversationId)))],
      tools: [loader]
    })]);
  });
});
