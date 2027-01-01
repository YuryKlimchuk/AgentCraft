# Team 1.1.4 · Local stabilization pilot

Installed 2027-01-01 · Tag `1.1.4` · Previous release
[1.1.3](../1.1.3/tests.md) at `54885bd`. The local archive
`agentcraft-team-1.1.4.tar.gz` has SHA-256
`f65edae9439164a9f7c9c26063d043f3c726c25175e504870cf6a59bc03ee929`.

- **BUG-02**. Numbered buttons replace the supervised question selector.
  Switching questions and refreshing the card preserve unsent input.
- **BUG-03**. Confirmed owner rework starts a fresh automatic retry budget
  for the step. Attempt numbers and previous documents remain in history.
  A matching 1.1.3 brief blocked by the old shared limit can be resumed
  explicitly from the original session. Opening the session does not retry.
- **IMP-01**. The card displays the remaining question count, brings the
  question area into view and indicates when work resumes.
- **IMP-02**. The brief request explains that Team runs the packaged
  structure check and no local gate file is needed.
- **IMP-03**. Long gate messages wrap in the history panel.

The existing workflows, role definitions and approval rules remain in
place. See [verification](tests.md) and [follow-ups](next.md).
