---
description: Add a slave to the marbat (name it, point it at its Strata, put it in /models)
argument-hint: <name> <url>
---

Add a slave to the marbat: make a `marbat__slave` thing named `$1` with its Strata address `$2` (use the marbat make tool, in this session). Then:

1. Probe it right away and report what it answered: resting (🟢), hard at work (🟣, with its `phase`), off duty with no model loaded (⚪), or missing (❌, with the error).
2. Register it in the model picker: in the Pi's `models.json` (this Pi's server config folder), add a provider entry `marbat-<lowercased name>` pointing at `<url with /v1 appended if absent>`, `api: "openai-completions"`, `apiKey: "local"`, and a model entry for the model the probe reported (its `contextWindow` from `maxContext`). Keep existing entries and comments intact. If the model isn't loaded yet (⚪), add the entry with the model id the user expects and say it will appear once the model is loaded.
$ARGUMENTS