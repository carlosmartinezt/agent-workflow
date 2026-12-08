# Triage Backlog Item

Read `inputPath` (`backlog.json`).

Decide whether the requirement is clear enough to implement safely:
- If anything important is ambiguous, write `"status": "needs_input"` and a short, direct `"question"` for the owner. The workflow will pause cleanly.
- If it is clear, write `"status": "pass"`, a short `"summary"`, and a concrete `"plan"`.

Write valid JSON to `outputPath` (`triage.json`):

```json
{
  "status": "pass",
  "summary": "Clear scope, ready to implement",
  "plan": "1. Edit X. 2. Run test Y.",
  "question": null
}
```
