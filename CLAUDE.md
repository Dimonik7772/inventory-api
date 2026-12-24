## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context. See `docs/agents/domain.md`.

## Ticket workflow

After implementing a ticket, leave it waiting for my review. Do not commit at the end of the implementation, even if a skill says to.

Mark a ticket as done only when I say that it passed review. Then:

1. Commit all uncommitted changes of the ticket.
2. Close the ticket:
   - Markdown tracker: set `Status: done` in the ticket file, commit that change, then push the commits.
   - GitHub Issues: push the commits, then close the issue.

Write commit messages in English in the Conventional Commits format. In ticket commits, include the ticket number and name as the scope, for example `feat(01-register): add registration endpoint`.
