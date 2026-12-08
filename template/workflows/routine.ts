import { defineWorkflow } from "agent-workflow";

export default defineWorkflow({
  name: "routine",
  description: "Example scheduled routine: fetch data -> LLM judgment -> deterministic delivery.",
  steps: [
    {
      id: "fetch",
      kind: "code",
      description: "Fetch raw records deterministically and write items.json.",
      outputFile: "items.json",
      requiredFields: ["items"],
      async run(ctx) {
        // Replace with your real API/DB fetch (Salesforce, Gong, Notion, Slack, etc.)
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
      kind: "llm",
      description: "Read items.json and classify priorities and summaries.",
      promptFile: "prompts/analyze.md",
      inputFile: "items.json",
      outputFile: "analysis.json",
      requiredFields: ["summary", "findings"],
    },
    {
      id: "deliver",
      kind: "code",
      description: "Validate analysis.json and publish to your destination (Notion, Slack, etc.).",
      inputFile: "analysis.json",
      async run(ctx) {
        const analysis = ctx.readArtifact<{ summary: string; findings: unknown[] }>("analysis.json");
        if (ctx.dryRun) {
          return {
            status: "pass",
            summary: `[dry run] Would deliver ${analysis.findings.length} finding(s).`,
            data: analysis,
            evidence: ["dryRun=true"],
          };
        }
        // Replace with your real delivery call (Slack post, Notion page, email, etc.)
        return {
          status: "pass",
          summary: `Delivered ${analysis.findings.length} finding(s): ${analysis.summary}`,
          data: analysis,
          evidence: ["delivery complete"],
        };
      },
    },
  ],
});
