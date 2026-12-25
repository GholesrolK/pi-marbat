# Marbat (مربط) — Design

> The stable where the workers talk. Marbat connects Pi Roam to a LAN of
> dedicated inference slaves running [Strata](../Strata) (llama.cpp-based engine),
> shows who is working and who is idle, and lets Pi sessions & subagents run
> inference on them with leases instead of queues.

## Vision

The 3 "slaves" are low-resource PCs dedicated to AI inference:

| Slave (working name) | Model | Context | Speed/Brain |
|---|---|---|---|
| *TBD* | Qwen3.8-Flash-Next | 128k | slower, smarter |
| *TBD* | Qwen4-35B | 256k | ~2x faster |
| *TBD* | Qwen4-35B | 256k | ~2x faster |

Goal, in order of priority:

1. **Visibility** — see at a glance which slave is running what, busy or idle.
2. **Easy connect** — make using the slaves from Pi simpler than llama.cpp extensions.
3. **Selection & run** — pick a slave, run inference on it.
4. **Never stop working** — if a slave dies mid-stream, the work continues on another slave.

Explicitly *out of scope for now*: automatic load-balanced routing, subagent
placement, queues, remote model loading. These stay as optional future layers.

## What Strata already gives us (verified 2026-02-21)

No patching needed. Each slave exposes on `:8080`:

- `GET /health` → `{ status, model, family, loaded, max_context, images, ... }`
- `GET /status` → `{ busy, queued, phase, prompt_tokens, generated, ... }`
  (`phase` is a live human-readable activity, e.g. `"writing a tool call: bash"`)
- `GET /v1/models` → loaded models with `status: "loaded"`, context lengths, modalities
- `POST /v1/chat/completions`, `/v1/messages`, `/v1/responses` — inference itself

## Architecture (hybrid, thin)

```
┌──────────────────────────────────────┐
│  Pi Roam server (main PC)            │
│  ┌────────────┐   ┌──────────────┐   │
│  │ marbat     │   │ marbat       │   │
│  │ plugin     │◄──┤ daemon       │   │
│  │ (Pi side)  │   │ (registry,   │   │
│  └────────────┘   │  health,     │   │
│        │          │  leases)     │   │
│   widget 🪪       └──────┬───────┘   │
└──────────────────────────┼───────────┘
                           │ LAN polling (/health, /status every ~2-3s)
            ┌──────────────┼──────────────┐
            ▼              ▼              ▼
        slave-1        slave-2        slave-3     (+ OCR slave, later)
        Strata:8080    Strata:8080    Strata:8080
```

- **marbat daemon**: the single source of truth. Runs on the Pi Roam server.
  Polls nodes, keeps node state, hands out leases.
- **marbat plugin (Pi side)**: registers the slaves as model providers, exposes
  tools (`marbat_status`, `marbat_acquire`, ...) and the widget.
- Data path is plain Strata API — no proxy in v1. (Proxy stays an option if
  sticky-routing/KV-cache work ever matters.)

## Node model & states

Each node has a stable identity: **name (humanoid)**, LAN address, port, models.

```
OFFLINE   — no response from /health (timeout)
READY     — up, model loaded & idle          (busy=false, queued=0)
BUSY      — up, stream in progress           (busy=true)
NO_MODEL  — up, nothing loaded               (→ marbat just says so; never
                                                   tries to load anything)
```

Marbat is **observational about models**: it reports what's loaded, it never
issues load/run commands to Strata.

## Leases (no queues, ever)

- `acquire(node)` → success or **immediate rejection** (`BUSY` / `NO_MODEL` /
  `OFFLINE`). Never waits, never queues.
- A lease is held for the duration of a stream, with a TTL heartbeat; if the
  holder disappears, the lease auto-expires so idle slaves actually free up.
- `release(node)` explicitly when done.
- Two engineers each pick a **main slave**; a second slave can be acquired for
  subagent tasks, and released when done.

## Never stop working (continuity)

- If a node dies mid-stream, the request can be **continued on another node**
  that holds the same model (re-send the conversation; KV cache is not
  portable). Marbat tracks which nodes share a model so continuation targets
  are known.
- The daemon logs every lease + stream so interrupted work is recoverable.

## Pi integration

- Model providers per slave (e.g. `marbat/slave-1 → http://192.168.x.x:8080`),
  so any Pi session/subagent can just use them like a normal local provider.
- Tools for agents: `marbat_status` (the whole stable at a glance),
  `marbat_acquire` / `marbat_release`.
- **Widget — the Stable**: humanoid characters, one per slave, themed UI:
  - 🟢 resting (READY) · 🟣 hard at work (BUSY, with `phase` text and token counts)
  - ⚪ off duty (NO_MODEL) · ❌ missing (OFFLINE)
  - Shows which engineer/session holds which slave (lease holder).

## Milestones

- **M0 — Registry & watch.** Node list in config (name, ip, port). Daemon
  polls `/health` + `/status`, exposes state. Widget shows the stable live.
  *This alone delivers the "check who is idle" joke-priority.*
- **M1 — Connect.** Plugin registers slaves as Pi model providers + the
  status/acquire/release tools. Pick-your-slave UX.
- **M2 — Leases.** Multi-user correctness: two engineers can't grab the same
  slave; TTL expiry; holder identity shown in the widget.
- **M3 — Continuity.** Mid-stream death → continue on a node with the same
  model. "The slaves never stop working."
- **Later (optional).** Auto-routing, subagent placement, OCR slave, proxy
  mode with sticky sessions, model preloading requests.

## Open questions

1. Names of the three humanoids. 🙂 (proposals pending — Ahmed picks)
2. Is the Pi Roam server itself a 4th stall, or one of the three?
3. LAN addressing: static IPs in config, or per-engineer marbat config?
4. Auth: Strata has `api_key: false` — trust the LAN as-is, or add a token
   on marbat's own API?
5. Poll interval: 2–3s feels right for a stable with 2 streams max. OK?