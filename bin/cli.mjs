#!/usr/bin/env node
import { cpSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  advanceRun,
  listRuns,
  loadConfig,
  loadManifest,
  loadWorkflows,
  runDoctor,
  recordHumanInput,
  startRun,
  stepKind,
  verifyLlmGate,
} from "../src/runner.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATE_DIR = resolve(__dirname, "..", "template");

const args = process.argv.slice(2);
const dryRun = args.includes("--dry");
const dirFlagIdx = args.indexOf("--workflows-dir");
const workflowsDirOverride = dirFlagIdx >= 0 ? args[dirFlagIdx + 1] : undefined;
const positional = args.filter((a, i) => !a.startsWith("--") && (dirFlagIdx < 0 || i !== dirFlagIdx + 1));

const [cmd, arg1, arg2] = positional;

function usage() {
  console.error(`Usage:
  agent-workflow init [targetDir]                Copy the optional starter template (never overwrites existing files)
  agent-workflow doctor [--workflows-dir <dir>]  Run deterministic preflight checks
  agent-workflow list   [--workflows-dir <dir>]  List available workflows
  agent-workflow start  [workflow] [--dry]       Start a run and advance until the first LLM step or completion
  agent-workflow answer <runId> <answerFile>    Record a human response from a UTF-8 text file
  agent-workflow next   <runId>                  Resume an existing run
  agent-workflow gate   <stepId> <runId>         Verify an LLM step's output artifact and continue
  agent-workflow status [runId]                  Show status of one run or list recent runs`);
  process.exit(2);
}

if (!cmd || cmd === "help") usage();

if (cmd === "init") {
  const target = resolve(arg1 ?? ".");
  cpSync(TEMPLATE_DIR, target, { recursive: true, force: false, errorOnExist: false });
  console.log(`Initialized starter structure in ${target} (existing files were left untouched).`);
  console.log("Next: run `npx agent-workflow doctor`");
  process.exit(0);
}

const config = loadConfig();
const workflows = await loadWorkflows(workflowsDirOverride ?? config.workflowsDir);

if (cmd === "doctor") {
  const ok = runDoctor(workflows, config);
  process.exit(ok ? 0 : 1);
}

if (cmd === "list") {
  const list = Object.values(workflows);
  if (list.length === 0) {
    console.log(`No workflows found in ${workflowsDirOverride ?? config.workflowsDir ?? "workflows"}.`);
    process.exit(0);
  }
  for (const wf of list) {
    const chain = wf.steps.map((s) => `${s.id}[${stepKind(s)}]`).join(" -> ");
    console.log(`${wf.name}: ${wf.description}\n  ${chain}`);
  }
  process.exit(0);
}

if (cmd === "start") {
  const name = arg1 ?? config.defaultWorkflow ?? Object.keys(workflows)[0];
  const wf = workflows[name];
  if (!wf) {
    console.error(`Unknown workflow "${name}". Available: ${Object.keys(workflows).join(", ") || "none"}`);
    process.exit(1);
  }
  const manifest = startRun(wf, dryRun, config);
  console.log(`Started run ${manifest.runId} (workflow: ${wf.name}${dryRun ? ", dryRun" : ""})`);
  await advanceRun(wf, manifest.runId, config);
  process.exit(process.exitCode ?? 0);
}

if (cmd === "answer") {
  if (!arg1 || !arg2) usage();
  const manifest = loadManifest(config, arg1);
  const wf = workflows[manifest.workflow];
  if (!wf) throw new Error(`Workflow "${manifest.workflow}" not found.`);
  recordHumanInput(wf, arg1, readFileSync(arg2, "utf8"), config);
  console.log(`Recorded human input. Run \`npx agent-workflow next ${arg1}\` to resume.`);
  process.exit(0);
}

if (cmd === "next") {
  if (!arg1) usage();
  const manifest = loadManifest(config, arg1);
  const wf = workflows[manifest.workflow];
  if (!wf) throw new Error(`Workflow "${manifest.workflow}" not found.`);
  if (manifest.status === "needs_input") {
    console.error(`Run needs human input. Use \`npx agent-workflow answer ${arg1} <answerFile>\` first.`);
    process.exit(1);
  }
  await advanceRun(wf, arg1, config);
  process.exit(process.exitCode ?? 0);
}

if (cmd === "gate") {
  if (!arg1 || !arg2) usage();
  const manifest = loadManifest(config, arg2);
  const wf = workflows[manifest.workflow];
  if (!wf) throw new Error(`Workflow "${manifest.workflow}" not found.`);
  await verifyLlmGate(wf, arg1, arg2, config);
  process.exit(process.exitCode ?? 0);
}

if (cmd === "status") {
  if (arg1) {
    console.log(JSON.stringify(loadManifest(config, arg1), null, 2));
  } else {
    const runs = listRuns(config);
    for (const r of runs.slice(0, 10)) {
      console.log(`${r.runId}  ${r.status.padEnd(15)}  ${r.workflow}  (${r.completedSteps.length} steps done)`);
    }
  }
  process.exit(0);
}

usage();
