---
name: qa-visual-verification
description: Captures reproducible visible behaviour and states what a screen can prove. Use when an approved scenario depends on rendered content, layout or a user interaction.
---

# QA visual verification

Start with the claim. “Exercise 2 is visible after Start” can be checked on screen.
“Only one active lesson exists” needs a separate state read. A screenshot of a test log
adds nothing to the log's actual values.

1. Reproduce the planned screen state with the synthetic fixture. Note the build, route
   or view, account role, browser and OS versions, viewport in CSS pixels, device scale
   factor and zoom. Fix locale, time zone, theme, fonts, clock and motion settings when
   relevant. Match the approved baseline conditions before comparing captures.
2. Observe the starting screen, perform the specified interaction and wait for the agreed
   visible completion signal, not an arbitrary delay. For a static comparison, wait for
   fonts and animations to settle and confirm the region is stable on repeat capture.
   Identify the affected control, displayed text, focus or position. For a transient
   fault, record the sequence or event time; a final frame may conceal it.
3. Capture only what is useful and authorised. Inspect for personal data and secrets
   **before** capture, including browser chrome, notifications and background panels.
   Prefer a labelled, cropped view with enough context to locate the problem. Use only
   permitted temporary attachments outside the working tree. A trace can also contain
   requests, storage and page contents; do not collect it by default.
4. Pair each reference with a caption: scenario, fixture, step, expected state, actual
   state and relevant setup. For example, an illustrative observation might read:
   “S-08, FX-08, learner settings, demo-r17, Chromium 130 on Ubuntu 24.04, 360 × 800 CSS
   pixels, scale 2, en-GB, 100% zoom. Tap Save and wait for the spinner to disappear.
   Expected the full confirmation in view; the bottom bar covered its last line.” This
   is wording, not a capture. If images are prohibited, use a permitted direct observation
   when sufficient. Text presence alone cannot establish that the text was unobscured.
5. If the difference could be environmental, isolate that uncertainty before attributing
   a defect. Do not refresh a baseline or widen a comparison tolerance to hide a change.
   If the required property cannot be seen safely, report the evidence gap.

See [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots) and its
[screenshot tests](https://github.com/microsoft/playwright/blob/main/tests/playwright-test/to-have-screenshot.spec.ts)
for examples of rendering controls. These are references, not tool requirements.
