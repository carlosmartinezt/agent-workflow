# agent-workflow

Zero-dependency TypeScript/Node 22+ library and CLI for **deterministic + LLM agent workflows** and **software factories** with **no LLM API keys**.

**Core principle:** *LLM for judgment, code for protocol.* Your host coding agent (Replit Routine, Claude Code, Codex, etc.) is the runtime. Code owns step order, schemas, scope gates, run state, and human pause/resume.

## Install in any project

```bash
npm install github:carlosmartinezt/agent-workflow
```

Optional: scaffold the recommended self-contained workflow layout (never overwrites existing files):

```bash
npx agent-workflow init
```

## Recommended client structure

Each workflow owns its own folder (`workflows/<name>/workflow.ts`), with its steps and prompts right next to it. Single-file workflows (`workflows/<name>.ts`) also work.

```text
my-project/
├── AGENTS.md                  # 15-line universal agent loop
├── config.json                # Optional config + allowed/protected git scopes
└── workflows/
    ├── routine/
    │   ├── workflow.ts        # Steps with `run(ctx)` are code; steps with `prompt` are LLM
    │   └── prompts/
    │       └── analyze.md
    └── factory/
        ├── workflow.ts
        └── prompts/
            ├── triage.md
            └── implement.md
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

## Built-in deterministic gates

Import helpers directly from `"agent-workflow"`:

- `defineWorkflow(def)` — typed workflow definition (steps with `run(ctx)` run as code; steps with `prompt` run as LLM)
- `checkJsonFields(filePath, requiredFields)` — verifies artifact exists, parses, and has required keys
- `checkGitScope(allowed, protectedPaths, baseRef)` — blocks edits to protected files or out-of-scope paths
- `checkCommand(name, cmd, args, expectedExitCodes)` — runs real tests or smoke checks as evidence
- `combineGates(checks)` — aggregates checks into a single `GateResult`
