# agent-workflow

Zero-dependency TypeScript/Node 22+ library and CLI for **deterministic + LLM agent workflows** and **software factories** with **no LLM API keys**.

**Core principle:** *LLM for judgment, code for protocol.* Your host coding agent (Replit Routine, Claude Code, Codex, etc.) is the runtime. Code owns step order, schemas, scope gates, run state, and human pause/resume.

## Install in any project

```bash
npm install github:carlosmartinezt/agent-workflow
```

Optional: scaffold the recommended starter structure (never overwrites existing files; not required if you prefer your own layout):

```bash
npx agent-workflow init
```

## Client repo footprint

Your project stays lean and only contains your domain logic:

```text
my-project/
├── AGENTS.md           # 15-line universal agent loop
├── config.json         # Optional config + allowed/protected git scopes
├── workflows/          # Your workflow definitions (TypeScript or JS)
│   └── routine.ts
└── prompts/            # Markdown prompts for LLM-judgment steps only
    └── analyze.md
```

## CLI commands

| Command | What it does |
|---|---|
| `npx agent-workflow init [dir]` | Copies the optional starter template (routine + factory examples). |
| `npx agent-workflow doctor` | Fast preflight check (Node >=22.18, config, git, prompt files) before spending tokens. |
| `npx agent-workflow list` | Prints loaded workflows and their step chains (`code` vs `llm`). |
| `npx agent-workflow start [name] [--dry]` | Creates `runs/<runId>/manifest.json` and runs deterministic steps until the first LLM step or completion. |
| `npx agent-workflow gate <stepId> <runId>` | Verifies an LLM step's output artifact and custom gates deterministically, then advances the run. |
| `npx agent-workflow next <runId>` | Resumes a paused (`needs_input`) or interrupted run. |
| `npx agent-workflow status [runId]` | Inspects run manifests on disk. |

Pass `--workflows-dir <path>` to load workflows from any folder you choose.

## Built-in deterministic gates

Import helpers directly from `"agent-workflow"`:

- `defineWorkflow(def)` — typed workflow definition (`code` and `llm` steps)
- `checkJsonFields(filePath, requiredFields)` — verifies artifact exists, parses, and has required keys
- `checkGitScope(allowed, protectedPaths, baseRef)` — blocks edits to protected files or out-of-scope paths
- `checkCommand(name, cmd, args, expectedExitCodes)` — runs real tests or smoke checks as evidence
- `combineGates(checks)` — aggregates checks into a single `GateResult`

## Human-in-the-loop pause (`needs_input`)

Any `code` step returning `status: "needs_input"` or any `llm` step writing `"status": "needs_input"` in its output JSON pauses the run cleanly in `manifest.json`. Once the human replies, resume with `npx agent-workflow next <runId>`.
