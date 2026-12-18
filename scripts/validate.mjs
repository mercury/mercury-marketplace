#!/usr/bin/env node
// Repo-level checks that `claude plugin validate` does not cover:
//  - every skills/<dir>/SKILL.md has name (== dir) and description frontmatter
//  - every skill listed in the Claude/Cursor manifests exists, and every skill dir is listed
//  - every MCP tool a skill declares in metadata.tools is one the production server exposes
//  - the plugins/mercury mirror resolves
//  - the root plugin.json and mcp.json conform to Agent Plugins 1.0.0 (Cursor, Grok Bot, other hosts)
//    and share the version in the Claude and Cursor manifests; the Cursor logo path resolves
//  - the Antigravity manifest (.antigravity-plugin/plugin.json) and mcp_config.json are well formed,
//    share the version, and point at the production server; the Antigravity logo path resolves
import { promises as fs } from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];
const err = (m) => errors.push(m);

// Tools exposed by the production Mercury MCP server (https://mcp.mercury.com/mcp).
// Read tools come from the public OpenAPI operationIds plus two custom tools; the
// server enables no write tools in production. Keep in sync with mercury-mcp.
const PRODUCTION_TOOLS = new Set([
  "getCurrentDate", "getCashflowSummary",
  "getAccounts", "getAccount", "getAccountCards", "getAccountStatements",
  "listTransactions", "getTransaction", "getTransactionById",
  "listCategories", "listCards", "getCard", "listMerchants",
  "getRecipients", "getRecipient", "listRecipientInvites", "getRecipientInvite", "listRecipientsAttachments",
  "getTreasury", "getTreasuryTransactions", "listCredit", "getInvest", "getInvestActivity",
  "getOrganization", "getUsers", "getUser",
  "listInvoices", "getInvoice", "listInvoiceAttachments", "getAttachment", "listCustomers", "getCustomer",
  "listBudgets", "getBudget", "getBudgetMembers", "getBudgetExpenditures",
  "listReceipts", "getReceipt", "listReimbursements", "getReimbursement",
  "getSafeRequests", "getSafeRequest", "getWebhooks", "getWebhook",
  "listSendMoneyApprovalRequests", "listTransferMoneyApprovalRequests", "getTransferMoneyApprovalRequest",
]);

const readJson = async (p) => JSON.parse(await fs.readFile(path.join(root, p), "utf8"));

function frontmatter(md) {
  const m = md.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  const fm = {};
  let inTools = false;
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^(name|description):\s*(.*)$/);
    if (kv) fm[kv[1]] = kv[2].replace(/^"(.*)"$/, "$1");
    const tools = line.match(/^\s+tools:\s*\[(.*)\]\s*$/);
    if (tools) fm.tools = tools[1].split(",").map((t) => t.trim()).filter(Boolean);
  }
  return fm;
}

const skillDirs = (await fs.readdir(path.join(root, "skills"), { withFileTypes: true }))
  .filter((d) => d.isDirectory() && !d.name.startsWith("_") && !d.name.startsWith("."))
  .map((d) => d.name);

for (const dir of skillDirs) {
  const file = path.join(root, "skills", dir, "SKILL.md");
  let md;
  try { md = await fs.readFile(file, "utf8"); } catch { err(`skills/${dir} has no SKILL.md`); continue; }
  const fm = frontmatter(md);
  if (!fm) { err(`skills/${dir}/SKILL.md has no frontmatter`); continue; }
  if (fm.name !== dir) err(`skills/${dir}/SKILL.md name "${fm.name}" does not match directory`);
  if (!fm.description) err(`skills/${dir}/SKILL.md has no description`);
  for (const t of fm.tools ?? []) {
    if (!PRODUCTION_TOOLS.has(t)) err(`skills/${dir} depends on "${t}", which the production Mercury MCP server does not expose`);
  }
}

for (const manifest of [".claude-plugin/plugin.json", ".cursor-plugin/plugin.json"]) {
  const listed = (await readJson(manifest)).skills.map((s) => s.replace(/^\.\/skills\//, "").replace(/\/$/, ""));
  for (const s of listed) if (!skillDirs.includes(s)) err(`${manifest} lists ./skills/${s}/ which does not exist`);
  for (const d of skillDirs) if (!listed.includes(d)) err(`${manifest} does not list ./skills/${d}/`);
}

const mp = await readJson(".claude-plugin/marketplace.json");
for (const p of mp.plugins) {
  try { await fs.access(path.join(root, p.source, ".claude-plugin", "plugin.json")); }
  catch { err(`marketplace plugin "${p.name}" source ${p.source} has no .claude-plugin/plugin.json`); }
}

for (const link of ["plugins/mercury/skills", "plugins/mercury/.codex-plugin", "plugins/mercury/.mcp.json"]) {
  try { await fs.stat(path.join(root, link)); } catch { err(`${link} does not resolve`); }
}

const mcp = await readJson(".mcp.json");
if (mcp.mercpServers) err(".mcp.json: typo in mcpServers");
if (!mcp.mcpServers?.mercury?.url?.startsWith("https://mcp.mercury.com/")) err(".mcp.json does not point at https://mcp.mercury.com/");

// Agent Plugins format (https://agent-plugins.org): root plugin.json and mcp.json, read by Cursor,
// Grok Bot, and any other host of the standard. Both schemas are closed, so unknown fields fail there.
const AGENT_PLUGINS_SCHEMAS = "https://agent-plugins.org/schemas/1.0.0";
const AGENT_PLUGINS_FIELDS = new Set([
  "$schema", "name", "version", "description", "author", "homepage", "repository", "license", "keywords", "extensions",
]);
const cursorManifest = await readJson(".cursor-plugin/plugin.json");
const claudeManifest = await readJson(".claude-plugin/plugin.json");

const agentPlugin = await readJson("plugin.json");
if (agentPlugin.$schema !== `${AGENT_PLUGINS_SCHEMAS}/plugin.schema.json`) err(`plugin.json $schema must be ${AGENT_PLUGINS_SCHEMAS}/plugin.schema.json`);
if (agentPlugin.name !== "mercury") err(`plugin.json name must be "mercury", found "${agentPlugin.name}"`);
for (const key of Object.keys(agentPlugin)) {
  if (!AGENT_PLUGINS_FIELDS.has(key)) err(`plugin.json field "${key}" is not allowed by the Agent Plugins manifest schema`);
}
for (const [file, manifest] of [[".cursor-plugin/plugin.json", cursorManifest], [".claude-plugin/plugin.json", claudeManifest]]) {
  if (manifest.version !== agentPlugin.version) err(`plugin.json version ${agentPlugin.version} does not match ${file} (${manifest.version})`);
}

const agentMcp = await readJson("mcp.json");
if (agentMcp.$schema !== `${AGENT_PLUGINS_SCHEMAS}/mcp.schema.json`) err(`mcp.json $schema must be ${AGENT_PLUGINS_SCHEMAS}/mcp.schema.json`);
for (const key of Object.keys(agentMcp)) {
  if (key !== "$schema" && key !== "mcpServers") err(`mcp.json top-level field "${key}" is not allowed; servers go under mcpServers`);
}
const agentServer = agentMcp.mcpServers?.mercury;
if (!agentServer) err("mcp.json must declare mcpServers.mercury");
else {
  if (agentServer.type !== "streamable-http") err(`mcp.json mcpServers.mercury.type must be "streamable-http", found ${JSON.stringify(agentServer.type)}`);
  if (!agentServer.url?.startsWith("https://mcp.mercury.com/")) err("mcp.json does not point at https://mcp.mercury.com/");
}

async function checkLogo(file, logo) {
  if (typeof logo !== "string" || path.isAbsolute(logo) || logo.split(/[\\/]/).includes("..")) err(`${file} "logo" must be a relative path inside the repo`);
  else { try { await fs.access(path.join(root, logo)); } catch { err(`${file} logo "${logo}" does not exist`); } }
}
await checkLogo(".cursor-plugin/plugin.json", cursorManifest.logo);

// Google Antigravity: .antigravity-plugin/plugin.json takes precedence over the root plugin.json there,
// and MCP servers load from mcp_config.json. Marketplace listings need the fields checked below.
const ANTIGRAVITY_FIELDS = new Set([
  "$schema", "name", "displayName", "description", "version", "disabled", "logo", "suggestedPrompts",
  "skills", "author", "homepage", "repository", "license", "keywords", "extensions",
]);
const agManifest = await readJson(".antigravity-plugin/plugin.json");
if (agManifest.$schema !== "https://antigravity.google/schemas/v1/plugin.json") err(".antigravity-plugin/plugin.json $schema must be https://antigravity.google/schemas/v1/plugin.json");
if (agManifest.name !== "mercury") err(`.antigravity-plugin/plugin.json name must be "mercury", found "${agManifest.name}"`);
for (const key of Object.keys(agManifest)) {
  if (!ANTIGRAVITY_FIELDS.has(key)) err(`.antigravity-plugin/plugin.json field "${key}" is not allowed by the Antigravity manifest schema`);
}
for (const key of ["displayName", "description", "version", "logo", "author"]) {
  if (!agManifest[key]) err(`.antigravity-plugin/plugin.json needs "${key}" for the Antigravity Marketplace`);
}
if (agManifest.version !== agentPlugin.version) err(`.antigravity-plugin/plugin.json version ${agManifest.version} does not match plugin.json (${agentPlugin.version})`);
if (!Array.isArray(agManifest.suggestedPrompts) || agManifest.suggestedPrompts.length === 0 || agManifest.suggestedPrompts.length > 3) err(".antigravity-plugin/plugin.json suggestedPrompts must list 1 to 3 prompts");
await checkLogo(".antigravity-plugin/plugin.json", agManifest.logo);

const agMcp = await readJson("mcp_config.json");
if (Object.keys(agMcp).some((k) => k !== "mcpServers")) err("mcp_config.json must have only mcpServers at the top level");
const agServer = agMcp.mcpServers?.mercury;
if (!agServer?.serverUrl?.startsWith("https://mcp.mercury.com/")) err("mcp_config.json mcpServers.mercury.serverUrl does not point at https://mcp.mercury.com/");

if (errors.length) {
  console.error(`✖ ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`✔ ${skillDirs.length} skills, manifests, mirror, Agent Plugins files, and tool dependencies check out`);
