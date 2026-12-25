// The marbat store: one row per slave holding its Strata address, keyed by the thing's id. Server code of this plugin
// only: it checks no caller (the things layer admits them).
import { eq, type FacetHost, method, obj, type PiRoamPrincipal, queries, query, str } from "@earendil-works/pi-roam/v1";
import { SlaveId } from "./contract.ts";
import { marbatPlugin } from "./plugin.ts";

/** Every slave's address, its named query and every write. */
export const MarbatStore = marbatPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		/** Slave `slave`'s row; none until it has an address. */
		rows: queries(obj({ url: str() }), { one: obj({ slave: SlaveId }) }),
		/** Slave `slave`'s address; `""` when it has none. */
		getUrl: method(obj({ slave: SlaveId }), str()),
		/** Sets slave `slave`'s address. */
		setUrl: method(obj({ slave: SlaveId, url: str({ min: 1, max: 500 }) })),
		/** Removes a slave's row. Safe to repeat. */
		clear: method(obj({ slave: SlaveId })),
	},
});

/** One row per slave. */
const Rows = marbatPlugin.table("rows", {
	version: 1,
	columns: { slave: SlaveId, url: str() },
	key: ["slave"],
});

/** Serves `MarbatStore` on `host`. */
export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(MarbatStore, (_params, self) => {
		const rows = self.table(Rows);
		return {
			rows: self.queries(
				rows,
				{ map: ({ url }) => ({ url }), reads: ["url"] },
				{ one: ({ slave }: { slave: SlaveId }) => query(Rows).where((row) => eq(row.slave, slave)) },
			),
			getUrl: ({ slave }, ctx) => self.tx(async (tx) => (await tx.get(rows, { slave }))?.url ?? "", ctx),
			setUrl: ({ slave, url }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(rows, { slave });
					if (row === undefined) tx.put(rows, { slave, url });
					else tx.update(rows, { slave }, { url });
					return null;
				}, ctx),
			clear: ({ slave }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(rows, { slave });
					return null;
				}, ctx),
		};
	});
}
