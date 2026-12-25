---
description: Add a slave to the marbat (name it, point it at its Strata)
argument-hint: <name> <url>
---

Add a slave to the marbat: make a `marbat__slave` thing named `$1` with its Strata address `$2` (use the marbat make tool, in this session). Then probe it right away and report what it answered: resting (🟢), hard at work (🟣, with its `phase`), off duty with no model loaded (⚪), or missing (❌, with the error).
$ARGUMENTS