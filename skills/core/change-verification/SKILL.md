---
name: change-verification
description: Verifies a finished change with the project's required commands and captures evidence for the implementation report. Use before declaring a change ready or after addressing review findings.
---

# Change verification

## Method

1. Locate the required commands in project instructions, build scripts, or the approved
   plan. Run a focused check for quick feedback, then run the required build, lint, and
   test checks the project actually defines. A focused pass is not the full verification.
2. Inspect the final diff and working-tree status. Check scope, unintended files, test
   changes, and any needed documentation. Do not reset or discard someone else's work.
3. Record each command and its status: passed, failed, or not run. For failures, include
   the first useful diagnostic and the affected check. If a failure appears pre-existing,
   distinguish observed evidence from inference; it is still a failure of the run.
4. After changing code or tests, repeat the checks whose evidence is now stale. Record
   blockers for an unavailable environment or missing dependency without inventing a
   substitute pass. Use the role contract to decide whether work can be handed over.
5. Summarise remaining risk and identify the locations a reviewer should inspect first.
   Present this evidence in the implementation report, not as an independent approval.
