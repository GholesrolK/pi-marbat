# Marbat

مربط — the stable where the workers talk. A Pi Roam plugin that connects Pi to LAN inference slaves running
[Strata](https://github.com/Niko1221/Strata) (llama.cpp-based). Each slave is a `marbat.slave` thing — a name and a
Strata address — and its probe reads the slave's `/health` and `/status` live: who is resting, who is hard at work,
who has no model loaded, who is missing. Observational by design: marbat never loads, starts or stops a model; it
only tells you what it sees.

Agents get `marbat__slave__make` and `marbat__slave__probe` (code mode); people get `/marbat-status` and
`/marbat-add <name> <url>` prompt templates and a stall view per slave.

Leases, continuation and the stable dashboard are on the roadmap (`DESIGN.md`).