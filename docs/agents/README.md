# Atlas Company Architecture (Manager-Orchestrated)

## Architecture
- **Manager / Orchestrator:** **Engineering Lead** (decides which bot to run, when, and with what task; reads `docs/agents/state.json` and `docs/agents/runs/` to route every next step; pings Alireza only for decisions, launches, or merges).
- **Execution Engine (13 Cursor CLI Bots):** Dispatched headlessly by the manager via `scripts/atlas-bots/dispatch.mjs` -> Cursor CLI (`agent -p --trust --workspace ... --output-format json`).
  - **Engineering (5), Product (3), Repo-Connected Growth (3):** `composer-2`
  - **Atlas Lead & Operations Auditor (2):** Cursor's strongest default model (overrideable with `ATLAS_LEAD_MODEL`)
  - **Read-only guard:** `atlas-ops-auditor` and `atlas-code-reviewer` run with `--mode ask`
- **External Copywriting (2 Free ChatGPT Bots):** `atlas-marketing-bot` and `atlas-content-bot` are dispatched by the manager through `scripts/atlas-bots/chatgpt-bot.mjs` (producing ready-to-paste Free ChatGPT bundles or calling `OPENAI_API_KEY` if configured) and write into `docs/agents/marketing/` and `docs/agents/content/`.

## Manager Dispatch Interface (Used by Engineering Lead — Not Manual for Founder)
- Inspect company state & pending handoffs:
  `node scripts/atlas-bots/dispatch.mjs --status`
- Dispatch one bot with a specific task:
  `node scripts/atlas-bots/dispatch.mjs --bot <bot-id> --task "<task>" [--force] [--dry-run]`

## One-Time Prerequisite on PC
Install and authenticate Cursor CLI once in PowerShell so the manager can trigger Cursor bots headlessly:
```powershell
irm 'https://cursor.com/install?win32=true' | iex
agent login
```
