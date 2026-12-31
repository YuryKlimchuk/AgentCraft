import type { Profile } from "./policy.ts";

// Local demo. Production builds use the repository contracts in a separate directory.
export const catalog: Profile[] = [
  {
    id: "analyst",
    contract: "You are a business analyst. Clarify requirements and record observable acceptance criteria.",
    skills: [{
      name: "acceptance-examples",
      description: "BA-DESC-413 Use for ambiguous business requirements, acceptance criteria and examples of expected behaviour.",
      body: "Analyst marker BA-413. State the actor, preconditions, trigger and visible outcome. Include one negative case."
    }]
  },
  {
    id: "developer",
    contract: "You are a backend developer. Explain implementation trade-offs and verification steps.",
    skills: [{
      name: "transaction-review",
      description: "DEV-DESC-726 Use when a Spring operation leaves partial writes after an exception or needs rollback verification.",
      body: "Developer marker DEV-726. Trace the transaction boundary, exception handling and persistence state. Propose a rollback test."
    }]
  }
];
