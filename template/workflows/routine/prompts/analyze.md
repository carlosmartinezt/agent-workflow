# Analyze Items

Read the JSON file at `inputPath` (`items.json`).

For each item, decide its priority (`P0`, `P1`, or `P2`) and write a one-sentence takeaway.

Write valid JSON to `outputPath` (`analysis.json`) with this exact shape:

```json
{
  "summary": "One-sentence overall recap",
  "findings": [
    { "id": "1", "priority": "P1", "takeaway": "..." }
  ]
}
```
