# Implement Plan

Read `inputPath` (`triage.json`) and implement the smallest clean change that satisfies the plan.
Stay within the allowed paths in `config.json` and do not modify protected files.

After verifying your change, write valid JSON to `outputPath` (`implementation.json`):

```json
{
  "summary": "What changed and how it was verified",
  "prTitle": "Short imperative PR title",
  "filesChanged": ["path/to/file.ts"]
}
```
