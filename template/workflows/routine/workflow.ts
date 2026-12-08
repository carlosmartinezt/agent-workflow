import { defineWorkflow } from "agent-workflow";

export default defineWorkflow({
  name: "routine",
  description: "Example scheduled routine: fetch data -> LLM judgment -> deterministic delivery.",
  steps: [
    {
      id: "fetch",
      description: "Fetch raw records deterministically and write items.json.",
      outputFile: "items.json",
      async run(ctx) {
        const items = [
          { id: "1", title: "Enterprise SSO request", source: "customer-call" },
          { id: "2", title: "Audit log export timeout", source: "support-ticket" },
        ];
        ctx.writeArtifact("items.json", { items });
        return {
          status: "pass",
          summary: `Fetched ${items.length} item(s).`,
          data: { count: items.length },
          evidence: ["items.json written"],
        };
      },
    },
    {
      id: "analyze",
      description: "Read items.json and classify priorities and summaries.",
      prompt: "prompts/analyze.md",
      inputFile: "items.json",
      outputFile: "analysis.json",
      requiredFields: ["summary", "findings"],
    },
    {
      id: "deliver",
      description: "Validate analysis.json and publish to your destination (Notion, Slack, etc.).",
      inputFile: "analysis.json",
      async run(ctx) {
        const analysis = ctx.readArtifact<{ summary: string; findings: unknown[] }>("analysis.json");
        return {
          status: "pass",
          summary: ctx.dryRun
            ? `[dry run] Would deliver ${analysis.findings.length} finding(s).`
            : `Delivered ${analysis.findings.length} finding(s): ${analysis.summary}`,
          data: analysis,
          evidence: [ctx.dryRun ? "dryRun=true" : "delivery complete"],
        };
      },
    },
  ],
});
