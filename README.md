# Jira → Test Cases Bot

Paste a Jira ticket key or URL into a local web form. It:

1. Pulls the ticket (summary, description, comments, labels, components) via the Jira Cloud REST API
2. Sends it to Claude, which writes a requirement summary + scope notes, and generates
   **Positive / Negative / Edge / Security** test cases
3. Returns a formatted, downloadable **.xlsx** (Summary tab + Test Cases tab)

## 1. Install

Requires Node.js 18+ (you have this already if you can run `node -v`).

```bash
cd jira-testcase-bot
npm install
```

## 2. Configure credentials

```bash
cp .env.example .env
```

Edit `.env`:

- `INPUT_SOURCE` — `file` (default) reads ticket details from `requirement.txt`, no
  Jira access needed. `jira` fetches live from Jira Cloud instead — see below.
- `ANTHROPIC_API_KEY` — create one at https://console.anthropic.com/settings/keys

Credentials stay in `.env` on your machine (never sent to the browser).

**Do not commit `.env`.** It's already listed in `.gitignore`.

## 3. Provide the ticket requirements

**Default: `INPUT_SOURCE=file`** — no Jira access required. Open `requirement.txt`
in the project root, paste in the ticket's Summary/Description/etc. (see
`requirement.example.txt` for the full field list and format), and save. Every
time you click **Generate Test Cases** the app re-reads this file, so you can
swap in a different ticket's details between runs. `requirement.txt` is
gitignored, so its contents never get committed.

**Switching to live Jira** — once you have Jira access again, set in `.env`:

```
INPUT_SOURCE=jira
JIRA_BASE_URL=https://yourcompany.atlassian.net
JIRA_EMAIL=you@yourcompany.com
JIRA_API_TOKEN=your_jira_api_token_here   # https://id.atlassian.com/manage-profile/security/api-tokens
```

That's the only change needed — the Jira-fetching code (`lib/jira.js`) is already
in place and wired up in `server.js`, just inactive while `INPUT_SOURCE=file`.
The web form automatically switches from a "reading requirement.txt" notice back
to a ticket key/URL input based on this setting.

## 4. Run

```bash
npm start
```

Open **http://localhost:3000** and click **Generate Test Cases** (in `file` mode)
or paste a ticket key/URL first (in `jira` mode). The `.xlsx` downloads
automatically once it's ready (typically 15-40 seconds depending on ticket size).

## Notes / things you may want to tweak

- **Model**: defaults to `claude-opus-4-8` (set via `CLAUDE_MODEL` in `.env`), Anthropic's
  most capable model, for the most thorough test case generation. For lower cost on
  simpler tickets, try `claude-sonnet-4-6`.
- **Comment history**: only the last 5 comments are sent to keep prompts lean — change
  the `.slice(-5)` in `lib/jira.js` if you want more/less context.
- **Test case categories/schema**: edit the prompt in `lib/claude.js` (`SYSTEM_PROMPT`)
  to change categories, add fields (e.g. "Automatable: Y/N"), or match your team's format.
- **Excel formatting**: column widths, colors, and the extra "Status"/"Notes" columns
  (for tracking execution) are in `lib/excel.js`.
- **Attachments**: the bot notes how many attachments a ticket has but doesn't read
  their contents (e.g. images/mockups) — Jira attachments would need a separate
  download + a vision-capable Claude call if you want that.
- This is a personal-use local tool as built (one person, one machine). For team-wide
  use you'd want to add authentication and move credentials to a proper secrets
  manager rather than a local `.env`.

## Troubleshooting

- **401 from Jira**: check `JIRA_EMAIL`/`JIRA_API_TOKEN` — API tokens are tied to the
  account that created them.
- **404 from Jira**: check the ticket key/URL and that your account has permission
  to view that project.
- **Claude JSON parse error**: rare, but if it happens just retry — occasionally a
  very long/messy ticket description produces an imperfect response.
