/**
 * marbat for the pi coding CLI (`pi install git:github.com/GholesrolK/pi-marbat`).
 *
 * The same stable, the same rules: the LAN inference slaves running Strata, who is working and who is idle.
 * The pi CLI has no things layer, so the slaves live in ~/.config/marbat/slaves.json — the same file the
 * marbat_* tools keep; point both at it and the Pi Roam plugin and the pi CLI share a registry by hand.
 *
 * Tools: marbat_status (probe them all), marbat_probe (one or all), marbat_add, marbat_rename, marbat_remove.
 * Commands: /marbat-status, /marbat-add <name> <url>, /marbat-rename <old> <new> — they ask the agent to use
 * the tools and report in the stable's words.
 *
 * Observational by design: probes read Strata's /health and /status; nothing here loads, starts or stops a model.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

/** One slave: a name and its Strata address. */
type Slave = { name: string; url: string };

/** What a probe saw. */
type Probe = {
	online: boolean;
	loaded: boolean;
	busy: boolean;
	phase?: string;
	model?: string;
	maxContext?: number;
	error?: string;
};

const FILE = join(homedir(), ".config", "marbat", "slaves.json");
const TIMEOUT_MS = 3000;

async function load(): Promise<Slave[]> {
	try {
		const parsed: unknown = JSON.parse(await readFile(FILE, "utf8"));
		return Array.isArray(parsed)
			? (parsed as Slave[]).filter((s) => typeof s?.name === "string" && typeof s?.url === "string")
			: [];
	} catch {
		return [];
	}
}

async function save(slaves: Slave[]): Promise<void> {
	await mkdir(dirname(FILE), { recursive: true });
	await writeFile(FILE, `${JSON.stringify(slaves, null, 2)}\n`, "utf8");
}

/** Probes one slave's Strata now: /health for the model, /status for the work. */
async function probe(url: string): Promise<Probe> {
	const base = url.trim().replace(/\/+$/, "");
	if (base === "") return { online: false, loaded: false, busy: false, error: "no address" };
	let health: Record<string, unknown>;
	try {
		const response = await fetch(`${base}/health`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
		if (!response.ok) return { online: false, loaded: false, busy: false, error: `HTTP ${response.status}` };
		health = (await response.json()) as Record<string, unknown>;
	} catch (cause) {
		return {
			online: false,
			loaded: false,
			busy: false,
			error: cause instanceof Error ? cause.message : String(cause),
		};
	}
	let busy = false;
	let phase: string | undefined;
	try {
		const response = await fetch(`${base}/status`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
		const status = (await response.json()) as Record<string, unknown>;
		busy = status.busy === true;
		phase = typeof status.phase === "string" ? status.phase : undefined;
	} catch {
		// /status is a nicety.
	}
	return {
		online: true,
		loaded: health.loaded === true,
		busy,
		...(phase === undefined ? {} : { phase }),
		...(typeof health.model === "string" ? { model: health.model } : {}),
		...(typeof health.max_context === "number" ? { maxContext: health.max_context } : {}),
	};
}

/** One line about a slave, in the stable's words. */
function line(slave: Slave, seen: Probe): string {
	if (!seen.online) return `${slave.name} — ❌ missing — ${seen.error ?? "no answer"}`;
	if (!seen.loaded) return `${slave.name} — ⚪ off duty (no model loaded)`;
	const model =
		seen.model === undefined
			? ""
			: ` — ${seen.model}${seen.maxContext === undefined ? "" : ` (${Math.round(seen.maxContext / 1024)}k ctx)`}`;
	return seen.busy
		? `${slave.name} — 🟣 hard at work${seen.phase === undefined ? "" : `: ${seen.phase}`}${model}`
		: `${slave.name} — 🟢 resting (idle, ready)${model}`;
}

function text(body: string) {
	return { content: [{ type: "text" as const, text: body }], details: {} };
}

async function reportAll(): Promise<string> {
	const slaves = await load();
	if (slaves.length === 0)
		return "No slaves in the marbat yet. Add one with marbat_add (or /marbat-add <name> <url>).";
	const lines: string[] = [];
	for (const slave of slaves) lines.push(line(slave, await probe(slave.url)));
	return lines.join("\n");
}

export default async function (pi: ExtensionAPI): Promise<void> {
	pi.registerTool({
		name: "marbat_status",
		label: "Marbat status",
		description:
			"The marbat: every LAN inference slave (Strata PC), probed now — who is resting, working, off duty or missing.",
		promptSnippet: "Check the LAN inference slaves (marbat): who is working, who is idle.",
		parameters: Type.Object({}),
		async execute() {
			return text(await reportAll());
		},
	});

	pi.registerTool({
		name: "marbat_probe",
		label: "Marbat probe",
		description: "Probe one marbat slave's Strata now (or all when `name` is left out).",
		parameters: Type.Object({ name: Type.Optional(Type.String({ description: "The slave's name; omit for all." })) }),
		async execute(_id, params) {
			const slaves = await load();
			if (params.name === undefined) return text(await reportAll());
			const slave = slaves.find((s) => s.name.toLowerCase() === params.name!.toLowerCase());
			if (slave === undefined) return text(`No slave named ${params.name} in the marbat.`);
			return text(line(slave, await probe(slave.url)));
		},
	});

	pi.registerTool({
		name: "marbat_add",
		label: "Marbat add",
		description:
			"Add a slave to the marbat (a name and its Strata address, e.g. http://192.168.1.21:8080), then probe it.",
		parameters: Type.Object({
			name: Type.String({ description: "The slave's name." }),
			url: Type.String({ description: "Its Strata address, e.g. http://192.168.1.21:8080." }),
		}),
		async execute(_id, params) {
			const slaves = await load();
			const existing = slaves.find((s) => s.name.toLowerCase() === params.name.toLowerCase());
			if (existing !== undefined) existing.url = params.url;
			else slaves.push({ name: params.name, url: params.url });
			await save(slaves);
			const slave = existing ?? { name: params.name, url: params.url };
			return text(`Added ${slave.name} at ${slave.url}.\n${line(slave, await probe(slave.url))}`);
		},
	});

	pi.registerTool({
		name: "marbat_rename",
		label: "Marbat rename",
		description: "Rename a slave in the marbat.",
		parameters: Type.Object({ from: Type.String(), to: Type.String() }),
		async execute(_id, params) {
			const slaves = await load();
			const slave = slaves.find((s) => s.name.toLowerCase() === params.from.toLowerCase());
			if (slave === undefined) return text(`No slave named ${params.from} in the marbat.`);
			slave.name = params.to;
			await save(slaves);
			return text(`${params.from} is now ${params.to}.\n${line(slave, await probe(slave.url))}`);
		},
	});

	pi.registerTool({
		name: "marbat_remove",
		label: "Marbat remove",
		description: "Remove a slave from the marbat's list (the slave itself is untouched).",
		parameters: Type.Object({ name: Type.String() }),
		async execute(_id, params) {
			const slaves = await load();
			const rest = slaves.filter((s) => s.name.toLowerCase() !== params.name.toLowerCase());
			if (rest.length === slaves.length) return text(`No slave named ${params.name} in the marbat.`);
			await save(rest);
			return text(`Removed ${params.name} from the marbat.`);
		},
	});

	const ask =
		(prompt: string) =>
		async (args: string, _ctx: ExtensionCommandContext): Promise<void> => {
			await pi.sendUserMessage(args.trim() === "" ? prompt : `${prompt} Its arguments: ${args.trim()}`);
		};

	pi.registerCommand("marbat-status", {
		description: "Check the marbat: who is working, who is idle",
		handler: ask(
			"Use the marbat tools (marbat_status) to report one line per slave: name — state — model (context).",
		),
	});
	pi.registerCommand("marbat-add", {
		description: "Add a slave to the marbat: /marbat-add <name> <url>",
		handler: ask(
			"Add a slave to the marbat with marbat_add using the name and Strata address in the message, then report its probe.",
		),
	});
	pi.registerCommand("marbat-rename", {
		description: "Rename a slave in the marbat: /marbat-rename <old> <new>",
		handler: ask(
			"Rename the marbat slave named in the message with marbat_rename, then confirm with one fresh probe.",
		),
	});
}
