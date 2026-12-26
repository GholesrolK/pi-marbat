// The slave kind (`marbat.slave`): one inference PC on the LAN running Strata. Its name is the thing's name (the
// things layer's); its state is its address and what a probe sees of it. Read sees the address; Tend (Write) probes
// it now and sets its address, and includes Read. Data only: every facet imports it.
import { bool, editor, type IdOf, int, method, obj, opt, participant, str, viewer } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { marbatPlugin } from "./plugin.ts";

/** What a probe answers: the slave's health and busyness, read from its Strata now. */
export const ProbeStatus = obj({
	/** The slave answered its Strata at all. */
	online: bool(),
	/** Strata is up and a model is loaded. */
	loaded: bool(),
	/** A stream is in progress right now. */
	busy: bool(),
	/** Requests waiting (Strata serves one or two streams; this stays 0). */
	queued: int(),
	/** What the slave is doing right now, in Strata's words (`"writing a tool call: bash"`). */
	phase: opt(str()),
	/** The loaded model's id. */
	model: opt(str()),
	/** The model's context length. */
	maxContext: opt(int()),
	/** Why the probe failed, when it did. */
	error: opt(str()),
});

/** A slave's one view (`marbat.slave`). */
export const SlaveView = marbatPlugin.view("slave");

/** A slave: an inference PC on the LAN; its probe reads its Strata live. */
export const SlaveKind = marbatPlugin.thing("slave", {
	version: 1,
	make: { atLeast: editor },
	state: { url: str() },
	methods: {
		/** Probes the slave's Strata (`/health` + `/status`) now; answers what it saw. */
		probe: method(undefined, ProbeStatus),
		/** Sets the slave's Strata address. */
		setUrl: method(obj({ url: str({ min: 1, max: 500 }) })),
	},
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["url", "probe"], atLeast: viewer },
		write: { label: messages.message("tickWrite"), gives: ["read", "setUrl"], atLeast: participant },
	},
	input: obj({ url: str({ min: 1, max: 500 }) }),
});

/** A slave's id. */
export type SlaveId = IdOf<typeof SlaveKind>;
export const SlaveId = str<SlaveId>();
