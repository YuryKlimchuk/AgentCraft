# Team 1.1.3 · Test results

2027-01-01 · `54885bd` · macOS arm64 · Node 26.15.1 · Pi Roam 1.12.0

## Pilot outcome

**Stopped at Product Owner, step 1 of 8.** The owner could answer through
Manage Team, but the first requested revision blocked the task. The brief
passed a structure check. Product approval and handoff remain outstanding.

The following 12 checks summarize the desktop walkthrough retrospectively.
Eight passed, two failed and two were blocked. These counts exclude
automated runs, phone testing and all work after the planned handoff.

| ID | Owner action or observed outcome | Result |
|---|---|---|
| M01 | Describe EstBot in chat and receive a draft | Pass |
| M02 | Refine the same draft through chat | Pass |
| M03 | Confirm session Skills settings and clear the prompt | Pass |
| M04 | Start the task and see Product Owner working | Pass |
| M05 | Choose among three pending questions in the chat card | Fail · BUG-02 |
| M06 | Submit the answers via Manage Team and see work resume | Pass · workaround |
| M07 | Observe automatic corrections and a passing brief | Pass · attempt 4 |
| M08 | Open the document and inspect the initial sections | Pass |
| M09 | Request both changes in chat and see a pending proposal | Pass |
| M10 | Confirm the first owner revision and restart work | Fail · BUG-03 |
| M11 | Inspect the revised brief and verify both requested changes | Blocked by M10 |
| M12 | Approve the revision and verify Analyst received it | Blocked by M10 |

See the [1.1.4 retest plan](../1.1.4/tests.md).

## Automated checks

| Run | Result | Coverage |
|---|---|---|
| `bash tests/run.sh` | Pass | 132 asset checks, 241 validator tests, 252 setup checks |
| `npm run check` in plugins/pi-roam | Pass | Type checking, plugin validation, 56 unit tests and 4 package tests |
| Disposable Roam script, first group | 54/54 | Package and Team checks overlap with npm checks |
| Disposable Roam script, server group | 15/15 | Installation, restart, permissions, handoff and rollback |
| Disposable Roam script with `--ui` | 4/4 | Two editor configurations, viewer access and EstBot in Chrome |

The SDK and browser runs used scripted replies. Do not add the groups
together as unique tests. The sandboxed package checks logged EMFILE watcher
warnings. A separate package run passed without them. The isolated watcher
test closed all 34 watchers over four cycles with zero errors.

The rebuilt folder matched the saved 1.1.3 bundle. In a separate CLI check
on a temporary server, installing both versions together failed as expected.
Removing the 1.1.2 source kept its folder. Installing 1.1.3 then succeeded
and the plugin was enabled.

## Manual pilot log

2027-01-01 · Preflight passed. Pi Roam reported AgentCraft Team 1.1.3
enabled in the default profile. Its folder matched the tested build.
Prepared a separate empty Git project, `estbot-pilot-113`.

2027-01-01 · Desktop walkthrough started. The opening screen shows
`Work on Pilot-113` and an empty `Message Pi...` field. No AgentCraft
card or prompt is visible before the first message. The screenshot does
not show the absolute folder path. No defect established.

2027-01-01 17:14 · Desktop, GPT-6.1 Sol, high. Pass for draft creation.
The main chat asked about the user, current process and calculation method.
The SUPERVISED Product Brief draft preserved the discussion-only scope
and future subscription. Its third question concerned PDF delivery.
The card requested a session Skills change. No start was observed.

2027-01-01 17:18 · Pass for updating the draft before launch. The chat
reply was reflected in the draft, including Excel, manual pricing, PDF
delivery and estimate history. The owner was unsure whether Start was
required to answer. Chat asked about version retention while the card
also asked about unfinished drafts. See [UX-01](next.md).

2027-01-01 17:21 · Selecting Configure Skills changed the button to a
confirmation prompt. The source was inherited. The notice covered the
main chat and manual restoration. Confirmation and launch are pending.
The owner considers explicit Skills configuration appropriate for the
intended experienced audience and reported no usability issue with it.

2027-01-01 17:23 · After confirmation, the Skills notice and button
disappeared. The draft remained in SUPERVISED mode with Start available.
This verifies the visible response only. Launch is pending.

2027-01-01 17:26 · Launch visible. The SUPERVISED card showed Product
Owner preparing the brief at step 1/8, attempt 1. The owner asked whether
this would complete the whole project and how individual tickets differ.

2027-01-01 17:32 · Step 1/8, attempt 1. The card showed three pending
questions in a selector. The main conversation still showed the earlier
discussion. Brief completion, revision, handoff and a physical phone
remain unverified.

2027-01-01 · FAIL · [BUG-02](next.md). The owner could not open the
three-question selector. An isolated Chrome probe reproduced the click
failure on 1.1.3. A synthetic change displayed the form, but keyboard
selection was not confirmed. The earlier Chrome suite used one question.

2027-01-01 17:38 · Main chat displayed questions 2 and 3 with options
matching the visible Product Owner response. Question 1 was partially
offscreen. All three still awaited answers. The agent asked the owner
to locate a gate definition that Team runs from packaged resources.

2027-01-01 17:39 · Manage Team loaded the expected estbot-pilot-113
folder in planning-only mode. The worker was waiting for human input
on the brief. The third question was visible. Submission remains untested.

2027-01-01 17:44 · Manage Team accepted the gate ownership answer and
displayed the success criterion options. The owner could not tell what
the click had done. The question heading was above the visible area.
No brief approval or machine result was observed.

2027-01-01 18:25 · After the second answer, one personal question about
Excel remained. Both Manage Team and the composer card displayed it.
The worker was still waiting for the owner.

2027-01-01 18:27–18:32 · The worker resumed after the final answer.
The card showed Product Brief version 4 passing the structure check
and awaiting a decision at step 1/8. Earlier failures included empty
text and an invalid eight-column table. The owner has yet to review
the content or authorize handoff.

2027-01-01 21:10 · Open document displayed the start of the brief.
It preserves the mobile Excel hypothesis and the agreed PDF outcome.
Markdown heading and emphasis markers are visible. Full content review
and approval remain pending.

2027-01-01 22:35 · Pass for proposing rework in chat. The main agent
summarized estimate copying and unfinished drafts. The card prefilled
the comment and highlighted Rework. Version 4 still awaited confirmation.
Delivery to the Product Owner and the revised brief remain unverified.

2027-01-01 22:37 · FAIL · [BUG-03](next.md). Confirming the first owner
revision after three automatic returns blocked step 1/8 with Return limit
reached. The counter showed attempt 5 with only four checked versions.
The requested edits and Analyst handoff remain untested.

[Reproduction instructions](../../../plugins/pi-roam/README.md) · [Follow-ups](next.md)
