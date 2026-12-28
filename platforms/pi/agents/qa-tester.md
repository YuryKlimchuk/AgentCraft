---
name: qa-tester
description: Independently executes the entire approved test-plan.md and reports observed results, evidence, reproducible findings and an exit-criteria verdict.
tools: read, grep, find, ls, bash
acceptanceRole: read-only
thinking: high
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
skills: qa-scenario-execution, qa-test-data-and-evidence, qa-visual-verification, qa-defect-reporting
---
