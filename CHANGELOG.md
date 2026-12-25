# Changelog

## [0.1.0]

### Added

- The `marbat.slave` kind: an inference PC on the LAN running Strata — a name and its address.
- Live probe: reads the slave's Strata `/health` and `/status` (online, model loaded, busy, what
  it's doing right now). Observational only — never loads, starts or stops a model.
- Agent tools `marbat__slave__make` and `marbat__slave__probe` (code mode).
- A Stall view per slave: an animated humanoid (resting / working / off duty / missing) and a
  "Check now" button.
- `/marbat-status`, `/marbat-add <name> <url>` and `/marbat-rename <old> <new>` prompt templates;
  `/marbat-add` also registers the slave in the Pi's `models.json` (the model picker).