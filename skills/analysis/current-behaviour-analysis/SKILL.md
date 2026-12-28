---
name: current-behaviour-analysis
description: Establishes how an existing feature behaves before writing requirements for a bug fix or small change. Use when expected behaviour, affected callers, or regression boundaries are unclear.
---

# Current behaviour analysis

1. Identify the affected actor, operation, starting state and reported result. For a
   defect, keep reported behaviour separate from independently observed behaviour.
   Write down the expected result and say where that expectation comes from.
2. Read the closest user documentation, interface contracts and tests. Trace the
   relevant entry point into the code only far enough to understand the observable
   behaviour and affected callers. Existing code shows what the system does, not
   necessarily what it should do.
3. If permitted, inspect a safe local example, report, or existing test result. Record
   the input, starting state and observed outcome, or say that it could not be
   confirmed. Do not edit code or fixtures, write the QA test plan, or test in a
   shared environment to resolve uncertainty.
4. List the changed behaviour and plausible neighbours that should stay unchanged.
   If a requirement, current behaviour and an existing test disagree, name the
   disagreement and ask the sponsor which behaviour is intended.

**Output:** A short observed-versus-expected note, evidence pointers, the affected
surface and the boundaries that must remain stable. This can start a bounded task
directly; it does not invent a product goal or broaden a product brief.

Reference: [Matt Pocock's research skill](https://github.com/mattpocock/skills/blob/main/skills/engineering/research/SKILL.md)
for tracing claims to sources.
