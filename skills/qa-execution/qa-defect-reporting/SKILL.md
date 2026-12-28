---
name: qa-defect-reporting
description: Turns observed discrepancies into reproducible findings and evidence-based criterion outcomes. Use to explain failed or uncertain results and derive the plan's exit verdict.
---

# QA defect reporting

1. Locate the first verified divergence. Name the scenario, candidate, environment and
   fixture, then give the shortest observed steps that reach it. Describe the approved
   expectation, actual values, evidence reference and impact. Keep a suspected cause
   distinct from an observed symptom. “Two active rows after one Start” is actionable;
   “the transaction is broken” is a hypothesis without further evidence.
2. Give the issue a stable ID such as `F-01` and use it in the affected result row. If
   several cases expose the same issue, retain the evidence for each. Do not merge
   unrelated failures merely because they occur on the same screen. Report an incidental
   out-of-scope observation as a finding, not an extra approved case.
3. On the same record line give the shared fields: `severity` for impact, `category` for
   the kind of issue, `blocking` for its effect on handoff, `userDecisionRequired` for a
   decision the sponsor must make, a concrete `recommendation` and `resolution`. Start
   unresolved defects as `open`. Do not infer a fix from a code change or human risk
   acceptance from silence. Identify who can resolve a test, environment or plan defect.
4. Read each acceptance mapping **from the criterion to the results**. Cite every linked
   case and its status. A demonstrated violation means `not met`; missing proof without
   a demonstrated violation means `not determined`. Use `met` only when the evidence
   establishes the whole criterion. A case may fail a separate assertion unrelated to
   that criterion: explain the distinction. For a pre-release measure, retain its agreed
   population, threshold, window and evidence source. A simulated user cannot establish
   how many real participants succeeded unaided.
5. Assess named risks separately. Report what the evidence rules out and what remains
   unknown. Apply each exit condition literally, including required execution, blocking
   issues and any sponsor decision. An unmet or unverified requirement for exit prevents
   an overall positive verdict. Check each claim against the actual boundary, including
   what a screen, double or independent read could not show. Do not average away a
   blocking failure with a pass rate.

See the [ISTQB Foundation Level syllabus](https://istqb.org/certifications/certified-tester-foundation-level-ctfl-v4-0/),
sections 5.3 and 5.5, for test reporting and defect management.
