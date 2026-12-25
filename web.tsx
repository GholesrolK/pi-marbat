// The marbat plugin on the page: the kind's title and icon, its one view (the stall: address, a "Check now" probe
// and what the slave is doing), its texts.
import { Button, Stack, Text } from "@earendil-works/elanor-react";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	ComputerIcon,
	ErrorLine,
	type ThingViewProps,
	thingPage,
	useAction,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { SlaveKind, SlaveView } from "./contract.ts";
import { messages } from "./messages.ts";
import type { Probe } from "./server.ts";

export default defineFacet((_host, self) => {
	thingPage(self, SlaveKind, {
		title: messages.message("kindTitle"),
		icon: ComputerIcon,
		views: [{ id: SlaveView, title: messages.message("view"), area: "main", component: SlaveScreen, read: ["url"] }],
	});
	self.contribute(Translations, messages.translations);
});

/** A slave: its address, and what its last check saw. */
function SlaveScreen({ held }: ThingViewProps<typeof SlaveKind, ["url"]>) {
	const { url } = held.data; // there: the view renders once its hold is ready
	const write = held.can.write; // undefined without Write
	const action = useAction(held);
	const { t } = useMessages(messages);
	const [seen, setSeen] = useState<Probe | undefined>(undefined);
	return (
		<Stack gap="small">
			<Text data-slave-url>{url === "" ? t("noUrl") : `${t("urlLine")}: ${url}`}</Text>
			{seen !== undefined && <ProbeLine seen={seen} />}
			{write !== undefined && (
				<Button
					data-slave-check
					pending={action.pending}
					onClick={() => {
						void action
							.run((ctx) => write.probe!(ctx))
							.then((result) => {
								if (result.kind === "done") setSeen(result.value);
							});
					}}
				>
					{action.pending ? t("probing") : t("checkNow")}
				</Button>
			)}
			<ErrorLine text={action.error} />
		</Stack>
	);
}

/** What the probe saw, in the stable's words. */
function ProbeLine({ seen }: { seen: Probe }) {
	const { t } = useMessages(messages);
	if (!seen.online)
		return (
			<Text data-slave-state="offline">
				{t("stateOffline")}
				{seen.error === undefined ? "" : ` — ${seen.error}`}
			</Text>
		);
	if (!seen.loaded) return <Text data-slave-state="no-model">{t("stateNoModel")}</Text>;
	if (seen.busy)
		return (
			<Text data-slave-state="busy">
				{t("stateBusy")}
				{seen.phase === undefined ? "" : ` — ${seen.phase}`}
			</Text>
		);
	return <Text data-slave-state="idle">{t("stateIdle")}</Text>;
}
