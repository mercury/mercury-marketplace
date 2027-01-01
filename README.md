# Mercury Plugins and Skills

Agent skills and plugins for [Mercury](https://mercury.com) business banking. Install them so your coding agent can answer questions about your accounts, analyze spend, flag unusual activity, and prepare reconciliation workpapers, all through the hosted Mercury MCP server with OAuth sign-in.

Supports Claude Code, Codex CLI, Cursor, Google Antigravity, Grok Bot, and any agent that reads [Agent Skills](https://agentskills.io/specification) or [Agent Plugins](https://agent-plugins.org).

## Installation

### Claude Code (plugin marketplace)

Add the marketplace and install:

```
/plugin marketplace add MercuryTechnologies/mercury-marketplace
/plugin install mercury@mercury-marketplace
```

Or from a terminal:

```bash
claude plugin marketplace add MercuryTechnologies/mercury-marketplace
claude plugin install mercury@mercury-marketplace
```

The first time a Mercury tool runs, Claude Code opens Mercury's OAuth sign-in. No API keys are stored in the plugin. Skills are available as `/mercury:<skill>` and also trigger automatically when a request matches.

### Codex CLI

```bash
codex plugin marketplace add MercuryTechnologies/mercury-marketplace
```

Then run `/plugins` in Codex, select **Mercury**, and choose **Install Plugin**.

### Cursor and Grok Bot

Once the plugin is listed in the Cursor Marketplace, open **Customize** in Cursor, find **Mercury**, and click **Install**. Cursor opens Mercury's OAuth sign-in the first time a tool runs.

To try an unpublished checkout, copy (don't symlink) this repository to `~/.cursor/plugins/local/mercury`, run **Developer: Reload Window**, and check under Customize that the plugin lists the `mercury` MCP server and the skills.

Grok Bot and other hosts of the [Agent Plugins](https://agent-plugins.org) standard read the same root files: `plugin.json`, `skills/`, and `mcp.json`.

### Google Antigravity

Install the plugin from this repository with the Antigravity CLI:

```bash
agy plugin install https://github.com/mercury/mercury-marketplace
```

Or, in an interactive session, run `/plugin install https://github.com/mercury/mercury-marketplace`.

The plugin installs in the enabled state. It needs no API key. The first time a Mercury tool runs, Antigravity opens Mercury's sign-in page in your browser. Antigravity registers its own OAuth client with Mercury, so you do not need to set up anything in Mercury first. The plugin works in the Antigravity App, CLI, and IDE, and in Remote Agents.

The plugin adds:

- The `mercury` MCP server (shown as `mercury_mercury`).
- The four skills below. Use `/<skill-name>` to start one, or ask a question and Antigravity loads the applicable skill.
- The `mercury-analyst` subagent.
- An always-on rule (`rules/AGENTS.md`) that tells the agent not to invent financial data, to mask account numbers, and to confirm each change before it calls a write tool.

To check a local copy, run `agy plugin validate .` from the repository root. Antigravity reads `.antigravity-plugin/plugin.json`, `mcp_config.json`, `skills/`, `agents/`, and `rules/`.

### Agent Foundation (a13n)

Mercury is listed as a built-in remote MCP preset in [Agent Foundation (a13n)](https://a13n.dev/integrations/#mercury). Harness UI YAML configuration:

```yaml
schema_version: "2"
kind: mcp_server
id: mcp-mercury
name: Mercury
transport:
  url: https://mcp.mercury.com/mcp
  oauth:
    registration: dcr
```

This connects directly to the hosted Mercury MCP server with OAuth (DCR). The skills in this repository are not bundled.

### Other agents (skills CLI)

```bash
npx skills add MercuryTechnologies/mercury-marketplace
```

Your agent will also need the Mercury MCP server connected: `https://mcp.mercury.com/mcp` (Streamable HTTP, OAuth).

## What's included

- **MCP server**: the hosted [Mercury MCP server](https://docs.mercury.com/docs/what-is-mercury-mcp). Accounts, transactions, categories, cards, statements, recipients, treasury, credit, invoices, and a server-side monthly cashflow summary. Write tools are available only when you grant write permissions at sign-in.
- **Skills**: finance workflows written against those tools.
- **Agent** (Claude Code): `mercury-analyst`, a read-only subagent for questions that need many pages of transactions, so the pagination stays out of your main context.

## Available skills

| Skill | Description |
|-------|-------------|
| [`mercury-mcp`](skills/mercury-mcp/SKILL.md) | Answer questions about Mercury accounts, balances, and transactions using the MCP tools correctly: pagination, date anchoring, `postedStart`/`postedEnd`, debit sign, masking. The other skills build on it. |
| [`mercury-analyze-spend`](skills/mercury-analyze-spend/SKILL.md) | Categorized spend breakdown with counterparty grouping and month-over-month comparison for a set of accounts and a date range. |
| [`mercury-detect-anomaly`](skills/mercury-detect-anomaly/SKILL.md) | Builds 90-day per-counterparty and per-category baselines and flags pattern breaks in a recent window. |
| [`mercury-cash-reconciliation`](skills/mercury-cash-reconciliation/SKILL.md) | Produces the Mercury side of a cash General Ledger reconciliation workpaper for an account and period. |

Every skill declares the MCP tools it depends on under `metadata.tools`; `scripts/validate.mjs` checks those against what the production server exposes.

## Examples

- "How did our software spend change last month?"
- "Anything unusual in the operating account this week?"
- "Prep the Mercury side of the April cash rec for the operating account."
- "What came in from customers this quarter, by month?"

## Sign-in and permissions

The plugin connects to `https://mcp.mercury.com/mcp` over Streamable HTTP. It stores no credentials. Sign-in uses OAuth 2.0 with PKCE, and the client registers itself through Dynamic Client Registration.

On Mercury's consent screen, you select the account and the permissions to grant. Read access lets the agent see accounts, transactions, cards, statements, recipients, and related data. Write permissions are optional. With them, the agent can request payments and transfers, request new recipients, update transaction notes and categories, and manage budgets, receipts, and reimbursements. Payments, transfers, new recipients, and reimbursement approvals stay pending until a person approves them in Mercury. Your Mercury role and your organization's approval policies still apply. For the full list of tools and scopes, see [Connecting Mercury MCP](https://docs.mercury.com/docs/connecting-mercury-mcp).

To remove access, disconnect the Mercury server in your agent or uninstall the plugin.

## Skills that need more than the hosted server offers

Receipt matching and upload, auto-categorization, journal-entry prep with note write-back, and onboarding need writes or file uploads that the production MCP server does not expose yet. Those live in [mercury-skills](https://github.com/MercuryTechnologies/mercury-skills) for agents using the `mercury` CLI, and will move here as the server gains those tools.

## Repository layout

```
.claude-plugin/    marketplace.json (Claude Code marketplace) and plugin.json (the mercury plugin; repo root is the plugin)
.codex-plugin/     Codex plugin manifest
.cursor-plugin/    Cursor plugin manifest
plugin.json        Agent Plugins manifest (Cursor, Grok Bot, other standard hosts)
.antigravity-plugin/  Google Antigravity plugin manifest (takes precedence over plugin.json in Antigravity)
assets/            Logos for marketplace listings (logo-antigravity.svg is padded for light and dark themes)
.agents/plugins/   Codex marketplace manifest, pointing at plugins/mercury
.mcp.json          Hosted Mercury MCP server (Claude Code, Codex)
mcp.json           Same server, Agent Plugins format (Cursor, Grok Bot)
mcp_config.json    Same server, Antigravity format
rules/             Antigravity always-on rule (AGENTS.md)
skills/            Canonical skill sources
agents/            Subagents (Claude Code, Antigravity)
plugins/mercury/   Symlink mirror of the plugin for the Codex marketplace
scripts/           Repo validation
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

## Disclosures

Mercury is a fintech company, not an FDIC-insured bank. Banking services provided through Choice Financial Group and Column N.A., Members FDIC. AI-generated responses and suggested actions may vary and are not guaranteed. Please review outputs before taking action.
