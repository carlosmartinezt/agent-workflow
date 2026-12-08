import { checkGitScope, combineGates, defineWorkflow } from "agent-workflow";

export default defineWorkflow({
  name: "factory",
  description: "Example software factory: fetch backlog -> LLM triage -> LLM implement -> deterministic gate & PR.",
  steps: [
    {
      id: "fetch_backlog",
      description: "Sync merged PRs and fetch the next actionable backlog item.",
      outputFile: "backlog.json",
      async run(ctx) {
        const item = {
          id: "item-1",
          title: "Example backlog task",
          description: "Replace this stub with your real tracker query.",
        };
        ctx.writeArtifact("backlog.json", { item });
        return {
          status: "pass",
          summary: `Picked backlog item: ${item.title}`,
          data: { id: item.id },
          evidence: ["backlog.json written"],
        };
      },
    },
    {
      id: "triage",
      description: "Decide whether the item is clear enough to build or needs human clarification.",
      prompt: "prompts/triage.md",
      inputFile: "backlog.json",
      outputFile: "triage.json",
      requiredFields: ["status", "summary"],
    },
    {
      id: "implement",
      description: "Implement the approved plan, run local checks, and write implementation.json.",
      prompt: "prompts/implement.md",
      inputFile: "triage.json",
      outputFile: "implementation.json",
      requiredFields: ["summary", "prTitle", "filesChanged"],
      async gate(ctx) {
        const scope = ctx.config.scope ?? {};
        return combineGates([checkGitScope(scope.allowed ?? [], scope.protected ?? [])]);
      },
    },
    {
      id: "publish",
      description: "Commit, push, open PR, and notify the owner.",
      inputFile: "implementation.json",
      async run(ctx) {
        const impl = ctx.readArtifact<{ prTitle: string; summary: string }>("implementation.json");
        return {
          status: "pass",
          summary: ctx.dryRun ? `[dry run] Would open PR: ${impl.prTitle}` : `Ready to publish PR: ${impl.prTitle}`,
          data: impl,
          evidence: [ctx.dryRun ? "dryRun=true" : "publish stub completed"],
        };
      },
    },
  ],
});
