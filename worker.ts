// The marbat kind on a session's worker: its tools in the kind's code-mode namespace `marbat__slave`: `make` a slave
// (a name and its Strata address) and `probe` one now. The agent finds slaves with `pi__things__workspace__things`.
import { agentTool, defineFacet, obj, opt, str, Workspace, WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	MAKER_NOTE,
	makeAsAgents,
	type SessionObjects,
	thingTools,
	WORKSPACE_FROM,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { thingMention } from "@earendil-works/pi-roam/v1/worker/mentions";
import { ProbeStatus, SlaveId, SlaveKind } from "./contract.ts";
import type { Probe } from "./server.ts";

/** Where a slave's id comes from, as the tools' descriptions say it. */
const SLAVE_FROM = `\`slave\` from ${agentTool(Workspace.name, "things")} or a make's answer`;

export default defineFacet((_host, self) => {
	thingTools(self, SlaveKind, {
		description: "Marbat: the LAN inference slaves (Strata PCs) — who is working, who is idle.",
		tools: ({ here }) => [make(here), probe()],
	});
	// A slave mentioned in an input (@Ghole): what the model reads of it is a live probe, one line.
	thingMention(self, SlaveKind, {
		expand: async (ref, _budget, ctx) => {
			const read = withTicks(ref, "read");
			if (read === undefined || read.probe === undefined) return { kind: "unavailable" };
			return { kind: "expanded", content: [{ type: "text", text: describe(await read.probe(ctx)) }] };
		},
	});
});

/** One line about a probe, for a mention's expansion. */
function describe(seen: Probe): string {
	if (!seen.online) return `❌ missing — ${seen.error ?? "no answer"}`;
	if (!seen.loaded) return "⚪ off duty — no model loaded";
	const model =
		seen.model === undefined
			? ""
			: ` — ${seen.model}${seen.maxContext === undefined ? "" : ` (${Math.round(seen.maxContext / 1024)}k ctx)`}`;
	return seen.busy
		? `🟣 hard at work${seen.phase === undefined ? "" : `: ${seen.phase}`}${model}`
		: `🟢 resting (idle, ready)${model}`;
}

/** marbat__slave__make: a slave in the session, or in `workspace`. */
function make(here: SessionObjects["here"]) {
	return defineTool({
		name: "make",
		description:
			`Adds a slave to the marbat: names it \`name\` at its Strata address \`url\` (e.g. "http://192.168.1.20:8080"), ` +
			`in your session or in a place (${WORKSPACE_FROM}). Answers \`{ slave }\`. ${MAKER_NOTE}`,
		parameters: obj({
			workspace: opt(WorkspaceId),
			name: str({ min: 1, max: 200 }),
			url: str({ min: 1, max: 500 }),
		}),
		structuredOutputSchema: obj({ slave: SlaveId }),
		execute: async ({ workspace, name, ...input }, _api, context) =>
			answered({
				slave: await chord((ctx) => makeAsAgents(here, workspace, SlaveKind, { name, input }, ctx), context),
			}),
	});
}

/** marbat__slave__probe: asks the slave's Strata now. */
function probe() {
	return defineTool({
		name: "probe",
		description:
			`Probes one slave's Strata now (${SLAVE_FROM}): answers \`{ online, loaded, busy, queued, phase?, model?, ` +
			`maxContext?, error? }\` — busy=false and loaded=true means resting and ready.`,
		parameters: obj({ slave: SlaveId }),
		structuredOutputSchema: ProbeStatus,
		replay: "safe",
		execute: async ({ slave }, _api, context) =>
			answered(await chord(async (ctx) => (await getThingWith(SlaveKind, slave, "write", ctx)).probe(ctx), context)),
	});
}
