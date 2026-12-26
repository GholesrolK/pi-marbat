# Marbat

مربط — the stable where the workers talk. A Pi Roam plugin that connects Pi to LAN inference slaves running
[Strata](https://github.com/Niko1221/Strata) (llama.cpp-based). Each slave is a `marbat.slave` thing — a name and a
Strata address — and its probe reads the slave's `/health` and `/status` live: who is resting, who is hard at work,
who has no model loaded, who is missing. Observational by design: marbat never loads, starts or stops a model; it
only tells you what it sees.

**Install on any Pi** (terminal, or paste to its agent):

```sh
pi-roam plugin install git:github.com/GholesrolK/pi-marbat
```

## Install

Marbat ships as two things — install the one(s) you need:

**On a Pi Roam** (the plugin — tools, mentions, stall view, model-picker entries):

```sh
pi-roam plugin install git:github.com/GholesrolK/pi-marbat
```

**In the pi coding CLI** (the extension — `marbat_*` tools and `/marbat-*` commands; slaves live in
`~/.config/marbat/slaves.json`):

```sh
pi install git:github.com/GholesrolK/pi-marbat
```

Both need Pi Roam / pi ≥ 1.11.0-ish era builds; the slaves just have to be reachable on the LAN.

### Pi Roam details

On each Pi (requires Pi Roam ≥ 1.11.0), from a terminal:

```sh
pi-roam plugin install git:github.com/GholesrolK/pi-marbat
```

or from the page: **Plugins → Add plugin → `git:github.com/GholesrolK/pi-marbat`**.

Install a specific release instead (stable):

```sh
pi-roam plugin install git:github.com/GholesrolK/pi-marbat@v0.1.0
```

Working from a clone of the repo instead (developers):

```sh
git clone https://github.com/GholesrolK/pi-marbat.git
cd pi-marbat
npm install --ignore-scripts
pi-roam plugin install .
```

## For Pi agents

A Pi agent can install marbat itself, given Work on This device:

```js
await tools.pi__control__plugins__install({ source: "git:github.com/GholesrolK/pi-marbat" });
```

After the plugin loads, the session's agents get `marbat__slave__make` and `marbat__slave__probe` in code mode
(`api("marbat__slave")` lists them), and slaves are mentionable: `@<slave>` in a message expands to a live probe of
that slave. To also give the person the slash commands, write the repo's `prompts/marbat-*.md` files to the session
machine's `~/.config/pi/prompts/` (fetch them from this repository's `prompts/` folder).

## Use

In any session, type:

- `/marbat-add <name> <url>` — add a slave (e.g. `/marbat-add Salem http://192.168.1.21:8080`); it also registers
  the slave in the model picker (`models.json`)
- `/marbat-status` — who is resting 🟢, hard at work 🟣, off duty ⚪, missing ❌
- `/marbat-rename <old> <new>` — rename a slave

Agents get `marbat__slave__make` and `marbat__slave__probe` (code mode) and `@<slave>` mentions (a live probe inline);
each slave also has a stall view with an animated humanoid and a "Check now" button.

Each Pi keeps its own slave list; the slaves just have to be reachable on the LAN from that Pi's machine.

Leases, continuation and the stable dashboard are on the roadmap (`DESIGN.md`).