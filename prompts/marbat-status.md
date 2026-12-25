---
description: Check the marbat — who is working, who is idle
argument-hint: (nothing)
---

Check the marbat (the LAN inference slaves). List every slave of kind `marbat__slave` with `pi__things__workspace__things`, probe each one with its `marbat__slave__probe` tool, then report one short line per slave in this shape:

`<name> — <state> — <model> (<context>k ctx)`

States: 🟢 resting (idle, ready) · 🟣 hard at work (say what it's doing, from `phase`) · ⚪ off duty (no model loaded) · ❌ missing (offline — include the error). If there are no slaves yet, say so and suggest `/marbat-add <name> <url>`.
$ARGUMENTS