// The marbat plugin on the page: the kind's title and icon, its one view — the stall: the slave's humanoid, its
// animated moods, a "Check now" probe and what the slave is doing — and its texts.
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
import { thingMention } from "@earendil-works/pi-roam/v1/web/mentions";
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
	// Slaves in the composer's "Things here", with the kind's title and icon.
	thingMention(self, SlaveKind, { title: messages.message("kindTitle"), icon: ComputerIcon });
	self.contribute(Translations, messages.translations);
});

/** What the humanoid is doing: its mood, from the last probe (or none yet). */
type Mood = "unknown" | "idle" | "busy" | "sleeping" | "offline";

function moodOf(seen: Probe | undefined): Mood {
	if (seen === undefined) return "unknown";
	if (!seen.online) return "offline";
	if (!seen.loaded) return "sleeping";
	return seen.busy ? "busy" : "idle";
}

/** A slave: its humanoid, its address, and what its last check saw. */
function SlaveScreen({ held }: ThingViewProps<typeof SlaveKind, ["url"]>) {
	const { url } = held.data; // there: the view renders once its hold is ready
	const write = held.can.write; // undefined without Write
	const action = useAction(held);
	const { t } = useMessages(messages);
	const [seen, setSeen] = useState<Probe | undefined>(undefined);
	const mood = moodOf(seen);
	return (
		<Stack gap="small">
			<StallStyle />
			<Humanoid mood={mood} phase={seen?.phase} />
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

// ————— The stable's humanoids —————

/** The stall's keyframes, once per view. */
function StallStyle() {
	return (
		<style>{`
			@keyframes marbat-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
			@keyframes marbat-blink { 0%, 90%, 100% { transform: scaleY(1); } 94% { transform: scaleY(0.08); } }
			@keyframes marbat-type-l { 0%, 100% { transform: rotate(14deg); } 50% { transform: rotate(-10deg); } }
			@keyframes marbat-type-r { 0%, 100% { transform: rotate(-10deg); } 50% { transform: rotate(14deg); } }
			@keyframes marbat-screen { 0% { transform: translateY(0); } 100% { transform: translateY(-14px); } }
			@keyframes marbat-zzz { 0% { opacity: 0; transform: translate(0, 0) scale(0.6); } 25% { opacity: 1; } 100% { opacity: 0; transform: translate(12px, -22px) scale(1.25); } }
			@keyframes marbat-snore { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(1.06); } }
			@keyframes marbat-glitch { 0%, 86%, 100% { opacity: 0.4; } 88% { opacity: 0.12; } 91% { opacity: 0.45; } 94% { opacity: 0.08; } 97% { opacity: 0.35; } }
			@keyframes marbat-antenna { 0%, 100% { transform: rotate(-8deg); } 50% { transform: rotate(8deg); } }
			@keyframes marbat-spark { 0%, 100% { opacity: 0; } 40% { opacity: 1; } 60% { opacity: 0; } 75% { opacity: 0.9; } }
		`}</style>
	);
}

/** The slave's humanoid: one little machine with moods. */
function Humanoid({ mood, phase }: { mood: Mood; phase: string | undefined }) {
	const caption =
		mood === "busy"
			? (phase ?? "working…")
			: mood === "sleeping"
				? "no model loaded"
				: mood === "offline"
					? "no answer"
					: mood === "idle"
						? "resting"
						: "not checked yet";
	const body = mood === "offline" ? "#5a6068" : mood === "sleeping" ? "#7a8699" : "#6aa7ff";
	const trim = mood === "offline" ? "#3a3f46" : "#31506e";
	const eye = mood === "offline" ? "#8a2f2f" : mood === "sleeping" ? "#2c3442" : "#12233a";
	return (
		<svg
			data-slave-humanoid={mood}
			viewBox="0 0 160 150"
			width="180"
			height="170"
			role="img"
			aria-label={caption}
			style={{ display: "block", margin: "0 auto" }}
		>
			{/* floor shadow */}
			<ellipse cx="80" cy="142" rx="42" ry="6" fill="rgba(0,0,0,0.18)" />
			<g
				style={{
					animation:
						mood === "idle"
							? "marbat-bob 2.4s ease-in-out infinite"
							: mood === "sleeping"
								? "marbat-snore 3.2s ease-in-out infinite"
								: mood === "offline"
									? "marbat-glitch 4s steps(1) infinite"
									: undefined,
					transformOrigin: "80px 100px",
				}}
			>
				{/* antenna */}
				<g
					style={{
						animation:
							mood === "busy"
								? "marbat-antenna 0.5s ease-in-out infinite"
								: "marbat-antenna 3s ease-in-out infinite",
						transformOrigin: "80px 26px",
					}}
				>
					<line x1="80" y1="26" x2="80" y2="14" stroke={trim} strokeWidth="3" />
					<circle
						cx="80"
						cy="11"
						r="4"
						fill={mood === "busy" ? "#ffd166" : mood === "offline" ? "#5a2f2f" : "#7fe08a"}
					>
						{mood === "busy" && (
							<animate attributeName="opacity" values="1;0.3;1" dur="0.4s" repeatCount="indefinite" />
						)}
					</circle>
				</g>
				{/* head */}
				<rect x="52" y="26" width="56" height="42" rx="12" fill={body} stroke={trim} strokeWidth="2.5" />
				{/* eyes */}
				{mood === "offline" ? (
					<g stroke={eye} strokeWidth="3" strokeLinecap="round">
						<line x1="62" y1="40" x2="72" y2="50" /> <line x1="72" y1="40" x2="62" y2="50" />
						<line x1="88" y1="40" x2="98" y2="50" /> <line x1="98" y1="40" x2="88" y2="50" />
					</g>
				) : mood === "sleeping" ? (
					<g stroke={eye} strokeWidth="3" strokeLinecap="round" fill="none">
						<path d="M62 46 q5 4 10 0" /> <path d="M88 46 q5 4 10 0" />
					</g>
				) : (
					<g
						style={{
							animation: mood === "busy" ? undefined : "marbat-blink 4.5s linear infinite",
							transformOrigin: "80px 46px",
						}}
					>
						<circle cx="67" cy="46" r="5" fill={eye} />
						<circle cx="93" cy="46" r="5" fill={eye} />
						<circle cx="69" cy="44" r="1.6" fill="#cfe4ff" />
						<circle cx="95" cy="44" r="1.6" fill="#cfe4ff" />
					</g>
				)}
				{/* mouth: a small equalizer when busy, a calm line otherwise */}
				{mood === "busy" ? (
					<g fill={eye}>
						<rect x="70" y="56" width="3" height="6" rx="1">
							{" "}
							<animate attributeName="height" values="3;8;4;7;3" dur="0.5s" repeatCount="indefinite" />{" "}
						</rect>
						<rect x="76" y="56" width="3" height="8" rx="1">
							{" "}
							<animate attributeName="height" values="8;3;7;4;8" dur="0.45s" repeatCount="indefinite" />{" "}
						</rect>
						<rect x="82" y="56" width="3" height="5" rx="1">
							{" "}
							<animate attributeName="height" values="5;9;3;6;5" dur="0.55s" repeatCount="indefinite" />{" "}
						</rect>
						<rect x="88" y="56" width="3" height="7" rx="1">
							{" "}
							<animate attributeName="height" values="7;4;9;3;7" dur="0.4s" repeatCount="indefinite" />{" "}
						</rect>
					</g>
				) : (
					<line x1="72" y1="59" x2="88" y2="59" stroke={eye} strokeWidth="2.5" strokeLinecap="round" />
				)}
				{/* body */}
				<rect x="58" y="70" width="44" height="44" rx="10" fill={body} stroke={trim} strokeWidth="2.5" />
				{/* chest light */}
				<circle
					cx="80"
					cy="88"
					r="6"
					fill={mood === "busy" ? "#ffd166" : mood === "offline" ? "#40262a" : "#7fe08a"}
					stroke={trim}
					strokeWidth="2"
				>
					{mood === "busy" && (
						<animate attributeName="opacity" values="1;0.45;1" dur="0.7s" repeatCount="indefinite" />
					)}
					{mood === "idle" && (
						<animate attributeName="opacity" values="1;0.7;1" dur="2.8s" repeatCount="indefinite" />
					)}
				</circle>
				{/* arms */}
				<g
					style={{
						animation: mood === "busy" ? "marbat-type-l 0.28s ease-in-out infinite" : undefined,
						transformOrigin: "58px 76px",
					}}
				>
					<line x1="58" y1="76" x2="42" y2="96" stroke={trim} strokeWidth="5" strokeLinecap="round" />
				</g>
				<g
					style={{
						animation: mood === "busy" ? "marbat-type-r 0.28s ease-in-out infinite" : undefined,
						transformOrigin: "102px 76px",
					}}
				>
					<line x1="102" y1="76" x2="118" y2="96" stroke={trim} strokeWidth="5" strokeLinecap="round" />
				</g>
				{/* legs */}
				<line x1="70" y1="114" x2="70" y2="134" stroke={trim} strokeWidth="5" strokeLinecap="round" />
				<line x1="90" y1="114" x2="90" y2="134" stroke={trim} strokeWidth="5" strokeLinecap="round" />
			</g>
			{/* the busy one's little terminal */}
			{mood === "busy" && (
				<g>
					<rect x="112" y="96" width="38" height="28" rx="4" fill="#1c2430" stroke="#31506e" strokeWidth="2" />
					<g>
						<clipPath id="marbat-screen-clip">
							<rect x="115" y="99" width="32" height="22" rx="2" />
						</clipPath>
						<g clipPath="url(#marbat-screen-clip)" style={{ animation: "marbat-screen 0.8s steps(4) infinite" }}>
							<rect x="117" y="101" width="20" height="2.5" fill="#7fe08a" />
							<rect x="117" y="107" width="26" height="2.5" fill="#5a8fbf" />
							<rect x="117" y="113" width="16" height="2.5" fill="#7fe08a" />
							<rect x="117" y="119" width="24" height="2.5" fill="#5a8fbf" />
							<rect x="117" y="125" width="18" height="2.5" fill="#7fe08a" />
							<rect x="117" y="131" width="25" height="2.5" fill="#5a8fbf" />
						</g>
					</g>
					<circle
						cx="146"
						cy="99"
						r="2.5"
						fill="#ffd166"
						style={{ animation: "marbat-spark 0.9s linear infinite" }}
					/>
				</g>
			)}
			{/* the sleeping one's Zzz */}
			{mood === "sleeping" && (
				<g fill="#9fb2c8" fontWeight="bold" fontFamily="monospace">
					<text x="112" y="34" fontSize="14" style={{ animation: "marbat-zzz 2.6s ease-out infinite" }}>
						z
					</text>
					<text x="112" y="34" fontSize="18" style={{ animation: "marbat-zzz 2.6s ease-out 0.9s infinite" }}>
						Z
					</text>
					<text x="112" y="34" fontSize="22" style={{ animation: "marbat-zzz 2.6s ease-out 1.8s infinite" }}>
						Z
					</text>
				</g>
			)}
			{/* the unknown one's question mark */}
			{mood === "unknown" && (
				<text
					x="116"
					y="36"
					fontSize="24"
					fill="#8fa2bd"
					fontWeight="bold"
					fontFamily="monospace"
					style={{ animation: "marbat-bob 1.8s ease-in-out infinite" }}
				>
					?
				</text>
			)}
		</svg>
	);
}
