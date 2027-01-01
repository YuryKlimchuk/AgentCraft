# Team 1.1.3 · Main chat controls

2027-01-01 · Tag `1.1.3` · Commit `54885bd` · Previous tag `1.1.2`

The EstBot pilot lets a person start a task, inspect the result and request
changes from the main conversation. Manage Team remains available for
manual teams, settings and diagnostics.

- A card below the composer shows the draft, current step and pending
  action. It refreshes every 1.2 seconds and reloads state when reopened.
- The main agent can suggest a response. The person can edit it, compare
  document revisions and confirm the decision in the card.
- The worker checks the owner, current question and document revision.
  Two competing answers can advance a question only once.
- A failed attempt remains in history after a successful retry. The card
  separates current blockers from earlier failures and keeps conversational
  text separate from the document.

Finish pending work before upgrading. Older approvals may lack the document
binding. The worker needs a running server. The card has no push notifications
or publishing controls.

See [ADR-0028](../../decisions/ADR-0028-chat-task-control.md),
[test results](tests.md) and [follow-ups](next.md).
