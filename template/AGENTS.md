# Agent Workflow Loop

You are the runtime for this repository. Do not call external LLM APIs. Code owns the steps, gates, and state; you only perform `llm` steps.

## How to run
1. Run `npx agent-workflow doctor` first. Stop if any check fails.
2. Start a run: `npx agent-workflow start <workflow>` (add `--dry` if the workflow supports preview).
3. Follow the JSON action printed by the CLI:
   - `RUN_LLM_STEP`: read `promptFile` and `inputPath`, do the judgment work, write valid JSON with `requiredFields` to `outputPath`, then run `nextCommand` (`npx agent-workflow gate <step> <runId>`).
   - `NEEDS_INPUT`: notify the human with the question and stop cleanly. Record their actual response with `npx agent-workflow answer <runId> <answerFile>`, then resume with `npx agent-workflow next <runId>`.
   - `GATE_FAILED`: fix the missing fields, failing tests, or out-of-scope edits, then re-run `gate`.
   - `WORKFLOW_DONE`: summarize the result and finish.
