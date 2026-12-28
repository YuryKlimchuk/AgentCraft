---
name: requirements-clarification
description: Resolves ambiguities about expected system behaviour without making product or technical decisions. Use when a request leaves actors, states, exceptions, or boundaries unclear.
---

# Requirements clarification

1. Decide what authority already exists. For product-driven work, use the agreed brief
   and work inside its scope. For a bounded bug or small change, start from the sponsor's
   task and relevant existing contracts; a product brief is not a prerequisite.
2. Gather facts you can verify without asking the sponsor. Record what you observed,
   where, and what remains uncertain. Ask for decisions, not facts already established.
3. Build a short decision table using the dimensions that can change the outcome:
   actor or permission, starting state, input class, action, and timing or repetition.
   Compare the normal path with empty, invalid, unavailable, repeated or boundary cases
   only where relevant. Include whether the system must reject the action, leave state
   unchanged, or let the user recover.
4. Ask the smallest useful set of questions. For each, provide concrete alternatives,
   a recommendation if justified, and what downstream requirement changes. Confirm
   blocking choices before calling requirements ready. Record minor assumptions only
   where they cannot change scope, behaviour or acceptance.
5. If the task turns into a new audience, value, priority or MVP decision, raise that
   to the sponsor. Do not enlarge a bounded bug fix or ask an Architect to resolve an
   unstated product choice.

**Output:** Clear behavioural decisions, named edge cases, and blocking open questions
linked to the affected parts of the requirements.

Reference: [Matt Pocock's grilling skill](https://github.com/mattpocock/skills/blob/main/skills/productivity/grilling/SKILL.md)
for separating facts from sponsor decisions and asking dependent questions in order.
