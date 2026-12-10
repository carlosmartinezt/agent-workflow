import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { advanceRun, loadWorkflows, parseYaml, runDoctor, startRun, verifyLlmGate } from "../src/index.mjs";

test("parseYaml handles maps, sequences, inline arrays, quotes, and comments", () => {
  const sample = `
# Top-level comment
name: morning-brief
description: "Daily brief: Calendar & Slack"
schedule: "10 8 * * 1-5"
steps:
  - id: collect
    prompt: ./prompts/collect.md
    required: [collectedAt, items]
    gates:
      - arrays: [items]
      - maxLength:
          items: 5
`;
  const parsed = parseYaml(sample);
  assert.equal(parsed.name, "morning-brief");
  assert.equal(parsed.description, "Daily brief: Calendar & Slack");
  assert.equal(parsed.schedule, "10 8 * * 1-5");
  assert.equal(parsed.steps.length, 1);
  assert.deepEqual(parsed.steps[0].required, ["collectedAt", "items"]);
  assert.deepEqual(parsed.steps[0].gates, [{ arrays: ["items"] }, { maxLength: { items: 5 } }]);
});

test("YAML workflow loads, passes doctor, runs code steps, and enforces declarative gates", async () => {
  const root = mkdtempSync(join(tmpdir(), "agent-wf-yaml-"));
  try {
    const wfDir = join(root, "workflows", "demo");
    mkdirSync(join(wfDir, "steps"), { recursive: true });
    mkdirSync(join(wfDir, "prompts"), { recursive: true });

    writeFileSync(
      join(wfDir, "steps", "prepare.mjs"),
      `export async function prepare(ctx) {
        ctx.writeArtifact("ctx.json", { sources: ["a", "b"] });
        return { status: "pass", summary: "prepared", data: {}, evidence: ["ctx.json"] };
      }\n`,
    );
    writeFileSync(join(wfDir, "prompts", "analyze.md"), "# Analyze\n");
    writeFileSync(
      join(wfDir, "workflow.yaml"),
      `name: demo
description: Demo YAML workflow
steps:
  - id: prepare
    description: Prepare context
    run: ./steps/prepare.mjs#prepare
    output: ctx.json
    required: [sources]
  - id: analyze
    description: Analyze data
    prompt: ./prompts/analyze.md
    input: ctx.json
    output: out.json
    required: [headline, items, status]
    gates:
      - nonEmpty: [headline]
      - arrays: [items]
      - maxLength:
          items: 2
      - mapValuesIn:
          field: status
          keysFrom: ctx.json#sources
          allowed: [ok, empty]
`,
    );

    const config = { project: "test", workflowsDir: join(root, "workflows"), runsDir: join(root, "runs"), scope: { allowed: [], protected: [] } };
    const workflows = await loadWorkflows(config.workflowsDir);
    assert.ok(workflows.demo);
    assert.equal(runDoctor(workflows, config), true);

    const manifest = startRun(workflows.demo, true, config);
    const paused = await advanceRun(workflows.demo, manifest.runId, config);
    assert.equal(paused.status, "waiting_for_llm");
    assert.deepEqual(paused.completedSteps, ["prepare"]);

    const runDir = join(config.runsDir, manifest.runId);
    // Failing gate (too many items + invalid status)
    writeFileSync(join(runDir, "out.json"), JSON.stringify({ headline: "Hi", items: [1, 2, 3], status: { a: "ok", b: "bad" } }));
    const failed = await verifyLlmGate(workflows.demo, "analyze", manifest.runId, config);
    assert.equal(failed.status, "waiting_for_llm");
    process.exitCode = 0;

    // Passing gate
    writeFileSync(join(runDir, "out.json"), JSON.stringify({ headline: "Hi", items: [1, 2], status: { a: "ok", b: "empty" } }));
    const done = await verifyLlmGate(workflows.demo, "analyze", manifest.runId, config);
    assert.equal(done.status, "done");
    assert.deepEqual(done.completedSteps, ["prepare", "analyze"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
