# Zendesk Agent CLI

Small TypeScript CLI for Zendesk ticket workflows, paired with a Codex skill that calls the CLI instead of talking to Zendesk directly.

## Important

The Zendesk API token shared earlier should be treated as compromised. Rotate it in Zendesk before using this project.

## Prerequisites

- Node 20 or newer
- Zendesk API token authentication enabled in Zendesk

## Setup

1. Install Node 20+.
2. Copy `.env.example` to `.env`.
3. Fill in:
   - `ZENDESK_SUBDOMAIN`
   - `ZENDESK_EMAIL`
   - `ZENDESK_API_TOKEN`
4. Install dependencies:

```bash
npm install
```

5. Build the CLI:

```bash
npm run build
```

## Usage

Built CLI:

```bash
node dist/cli.js --json auth whoami
node dist/cli.js --json tickets mine
node dist/cli.js --json tickets views
node dist/cli.js --json tickets view 12345
node dist/cli.js --json tickets search --query "status:open tags:billing"
node dist/cli.js --json tickets content-candidates --pages 2
node dist/cli.js --json tickets get 12345 --comments 25
node dist/cli.js --json tickets note 12345 --body "Customer confirmed the workaround."
node dist/cli.js --json tickets note 12345 --body "Attached homepage screenshot." --file /absolute/path/to/screenshot.png
```

Development entrypoint:

```bash
npx tsx src/cli.ts --json tickets mine
```

Extra paging controls:

```bash
node dist/cli.js --json --page-size 50 tickets mine --page 2
node dist/cli.js --json --page-size 100 tickets search --query "assignee:me status<solved" --page 3
```

## Commands

- `auth whoami`
- `tickets mine [--page <n>]`
- `tickets views [--page <n>]`
- `tickets view <viewId> [--page <n>]`
- `tickets search --query "<zendesk query>" [--page <n>]`
- `tickets content-candidates [--pages <n>]`
- `tickets get <ticketId> [--comments <n>]`
- `tickets note <ticketId> --body "<note text>"`
- `tickets note <ticketId> --body "<note text>" [--file <path>]`

All commands support:

- `--json`
- `--timeout <ms>`
- `--page-size <n>`

## Skill

This implementation also installs a local Codex skill at:

`/Users/gordonlewis/.codex/skills/zendesk-ticketing/SKILL.md`

The skill will:

- use the CLI with `--json`
- summarize ticket results instead of dumping raw JSON
- use `tickets mine` for broad ticket reviews
- use `tickets views` and `tickets view` when a view is referenced
- use `tickets get` for specific ticket inspection
- use `tickets content-candidates` when the user wants likely website/content-update tickets without relying only on `nuxt` tags
- use `tickets note` for internal notes when the ticket ID and note body are explicit
- use `tickets note --file ...` when the note should include an attachment such as a screenshot

## Example prompts

- “Look through all my Zendesk tickets”
- “Show me ticket 12345 and who owns it”
- “Search Zendesk for open billing tickets”
- “Find all likely website content-update tickets, even if some are missing the nuxt tag”
- “Add an internal note to ticket 12345 saying the customer confirmed the workaround”
- “Take a screenshot of roostergrin.com and attach it as an internal note to ticket 12345”

## Tests

Run once Node dependencies are installed:

```bash
npm test
```

## Scope

V1 supports:

- listing assigned tickets
- listing views
- searching tickets
- opening a ticket with requester, assignee, submitter, and recent comments
- posting private internal notes

V1 does not support:

- public replies
- changing assignee, status, or tags
- attachments
- ticket creation
- OAuth
