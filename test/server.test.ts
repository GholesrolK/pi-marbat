// The slave kind on the server: a make writes its address, a probe reads a fixture Strata's `/health` and `/status`
// (resting, working, offline), and a Viewer reads the address but cannot probe.
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, until, Workspace } from "@earendil-works/pi-roam/v1";
import { type KindServer, kindServer, within } from "@earendil-works/pi-roam/v1/testing";
import { SlaveKind } from "../contract.ts";
import { marbatPlugin } from "../plugin.ts";
import marbatServer from "../server.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/** The fixture Strata: what `/health` and `/status` answer, mutable per test. */
const fixture = { busy: false, phase: "idle" as string | undefined };

let k: KindServer<typeof SlaveKind>;
let strata: Server;
let url: string;

beforeEach(async () => {
	fixture.busy = false;
	fixture.phase = "idle";
	strata = createServer((req, res) => {
		res.writeHead(200, { "content-type": "application/json" });
		if (req.url === "/health")
			res.end(JSON.stringify({ status: "ok", loaded: true, model: "qwen4-35b-a3b", max_context: 262_144 }));
		else if (req.url === "/status") res.end(JSON.stringify({ busy: fixture.busy, queued: 0, phase: fixture.phase }));
		else {
			res.writeHead(404);
			res.end();
		}
	});
	await new Promise<void>((done) => strata.listen(0, "127.0.0.1", done));
	const address = strata.address();
	if (address === null || typeof address === "string") throw new Error("no port");
	url = `http://127.0.0.1:${address.port}`;
	k = await kindServer({ name: marbatPlugin.name, root: ROOT, server: marbatServer }, SlaveKind, context);
});

afterEach(async () => {
	k.close();
	await new Promise<void>((done) => strata.close(() => done()));
});

/** A slave made in the Pi with an address, as an Editor's make. */
async function makeSlave(name: string, at: string) {
	return k.host.root(async (ctx) => {
		const pi = await ctx.get(Workspace, { workspace: k.pi });
		await until(pi.state, () => pi.makeThing !== undefined, within("Make in Pi", ctx));
		return (await pi.makeThing!({ kind: SlaveKind.name, name, input: { url: at } }, ctx)).thing;
	}, context);
}

it("probes a resting slave: online, loaded, idle", async () => {
	const slave = await makeSlave("Salem", url);
	const ann = await k.person("Ann");
	await k.role(k.pi, slave, { kind: "person", person: ann.person }, "participant");
	await k.holding(ann, k.pi, slave, async (ref, ctx) => {
		const seen = await ref.probe!(ctx);
		assert.equal(seen.online, true);
		assert.equal(seen.loaded, true);
		assert.equal(seen.busy, false);
		assert.equal(seen.model, "qwen4-35b-a3b");
		assert.equal(seen.maxContext, 262_144);
	});
});

it("probes a working slave: busy, with its phase", async () => {
	fixture.busy = true;
	fixture.phase = "writing a tool call: bash";
	const slave = await makeSlave("Fares", url);
	const ann = await k.person("Ann");
	await k.role(k.pi, slave, { kind: "person", person: ann.person }, "participant");
	await k.holding(ann, k.pi, slave, async (ref, ctx) => {
		const seen = await ref.probe!(ctx);
		assert.equal(seen.busy, true);
		assert.equal(seen.phase, "writing a tool call: bash");
	});
});

it("calls a missing slave offline, not an error", async () => {
	const slave = await makeSlave("Noura", "http://127.0.0.1:1");
	const ann = await k.person("Ann");
	await k.role(k.pi, slave, { kind: "person", person: ann.person }, "participant");
	await k.holding(ann, k.pi, slave, async (ref, ctx) => {
		const seen = await ref.probe!(ctx);
		assert.equal(seen.online, false);
		assert.notEqual(seen.error, undefined);
	});
});

it("moves a slave to a new address with setUrl", async () => {
	const slave = await makeSlave("Ammar", "http://127.0.0.1:1");
	const ann = await k.person("Ann");
	await k.role(k.pi, slave, { kind: "person", person: ann.person }, "participant");
	await k.holding(ann, k.pi, slave, async (ref, ctx) => {
		await ref.setUrl!({ url }, ctx);
		const seen = await ref.probe!(ctx);
		assert.equal(seen.online, true);
	});
});

it("lets a Viewer probe (observation), not setUrl", async () => {
	const slave = await makeSlave("El-Hajj", url);
	const ann = await k.person("Ann");
	await k.role(k.pi, slave, { kind: "person", person: ann.person }, "viewer");
	await k.holding(ann, k.pi, slave, async (ref, ctx) => {
		assert.equal(ref.setUrl, undefined);
		const seen = await ref.probe!(ctx);
		assert.equal(seen.online, true);
		assert.notEqual(ref.url, undefined);
	});
});
