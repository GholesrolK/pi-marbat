// The marbat kind on the server: its store, the live probe against a slave's Strata, and what a slave is for one
// caller. The probe is observational: it reads `/health` and `/status`, it never loads, starts or stops anything.
import { defineFacet, type Static } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { type ProbeStatus, SlaveKind } from "./contract.ts";
import { MarbatStore, serveStore } from "./store.ts";

/** What a probe answers, as data. */
export type Probe = Static<typeof ProbeStatus>;

/** How long a probe waits for a slave before calling it missing. */
const PROBE_TIMEOUT_MS = 3000;

/** Probes one slave's Strata now: `/health` for the model, `/status` for the work. */
export async function probeSlave(url: string): Promise<Probe> {
	const base = url.trim().replace(/\/+$/, "");
	if (base === "") return { online: false, loaded: false, busy: false, queued: 0, error: "no address yet" };
	let health: Record<string, unknown>;
	try {
		const response = await fetch(`${base}/health`, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
		if (!response.ok)
			return {
				online: false,
				loaded: false,
				busy: false,
				queued: 0,
				error: `Strata answered HTTP ${response.status}`,
			};
		health = (await response.json()) as Record<string, unknown>;
	} catch (cause) {
		return {
			online: false,
			loaded: false,
			busy: false,
			queued: 0,
			error: cause instanceof Error ? cause.message : String(cause),
		};
	}
	let busy = false;
	let queued = 0;
	let phase: string | undefined;
	try {
		const response = await fetch(`${base}/status`, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
		const status = (await response.json()) as Record<string, unknown>;
		busy = status.busy === true;
		queued = typeof status.queued === "number" ? status.queued : 0;
		phase = typeof status.phase === "string" ? status.phase : undefined;
	} catch {
		// `/status` is a nicety: health already answered.
	}
	return {
		online: true,
		loaded: health.loaded === true,
		busy,
		queued,
		...(phase === undefined ? {} : { phase }),
		...(typeof health.model === "string" ? { model: health.model } : {}),
		...(typeof health.max_context === "number" ? { maxContext: health.max_context } : {}),
	};
}

export default defineFacet((host) => {
	serveStore(host);
	thingServer(host, SlaveKind, {
		implement: ({ thing, self }) => {
			const store = self.get(MarbatStore, {});
			const read = () => self.liveQuery(store.rows.one, { slave: thing }, { first: 1 });
			let row: ReturnType<typeof read> | undefined;
			const theRow = () => {
				row ??= read();
				return row;
			};
			return {
				url: () => self.derive([theRow()], ([{ rows }]) => rows[0]?.url ?? ""),
				probe: async (ctx) => probeSlave(await store.getUrl({ slave: thing }, ctx)),
				setUrl: ({ url }, ctx) => store.setUrl({ slave: thing, url }, ctx),
			};
		},
		/** A new slave's address, before the commit that makes it; a throw makes nothing. */
		making: async ({ thing, input }, ctx) => {
			await (await ctx.get(MarbatStore, {})).setUrl({ slave: thing, url: input.url }, ctx);
		},
		/** Its row goes with it. The things layer may run this again: `clear` is safe to repeat. */
		deleted: async (thing, ctx) => {
			await (await ctx.get(MarbatStore, {})).clear({ slave: thing }, ctx);
		},
	});
});
