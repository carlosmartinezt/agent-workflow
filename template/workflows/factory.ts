import { checkGitScope, combineGates, defineWorkflow } from "agent-workflow";

export default defineWorkflow({
  name: "factory",
  description: "Example software factory: fetch backlog -> LLM triage -> LLM implement -> deterministic gate & PR.",
  steps: [
    {
      id: "fetch_backlog",
      kind: "code",
      description: "Sync merged PRs and fetch the next actionable backlog item.",
      outputFile: "backlog.json",
      requiredFields: ["item"],
      async run(ctx) {
        // Replace with your Notion / Linear / GitHub Issues query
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
      kind: "llm",
      description: "Decide whether the item is clear enough to build or needs human clarification.",
      promptFile: "prompts/triage.md",
      inputFile: "backlog.json",
      outputFile: "triage.json",
      requiredFields: ["status", "summary"],
    },
    {
      id: "implement",
      kind: "llm",
      description: "Implement the approved plan, run local checks, and write implementation.json.",
      promptFile: "prompts/implement.md",
      inputFile: "triage.json",
      outputFile: "implementation.json",
      requiredFields: ["summary", "prTitle", "filesChanged"],
      async gate(ctx) {
        const scope = ctx.config.scope ?? {};
        return combineGates([
          checkGitScope(scope.allowed ?? [], scope.protected ?? []),
        ]);
      },
    },
    {
      id: "publish",
      kind: "code",
      description: "Commit, push, open PR, and notify the owner.",
      inputFile: "implementation.json",
      async run(ctx) {
        const impl = ctx.readArtifact<{ prTitle: string; summary: string }>("implementation.json");
        if (ctx.dryRun) {
          return {
            status: "pass",
            summary: `[dry run] Would open PR: ${impl.prTitle}`,
            data: impl,
            evidence: ["dryRun=true"],
          };
        }
        // Replace with git push + gh pr create + Slack/Notion update
        return {
          status: "pass",
          summary: `Ready to publish PR: ${impl.prTitle}`,
          data: impl,
          evidence: ["publish stub completed"],
        };
      },
    },
  ],
});
