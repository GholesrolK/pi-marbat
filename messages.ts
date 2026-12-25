// The marbat plugin's texts people read: its ticks' labels, its kind's and view's titles, the buttons and states.

import { marbatPlugin } from "./plugin.ts";

export const messages = marbatPlugin.messages({
	en: {
		kindTitle: "Slave",
		view: "Stall",
		tickRead: "Read",
		tickWrite: "Tend",
		checkNow: "Check now",
		probing: "Asking the slave…",
		stateOnline: "🟢 Online",
		stateBusy: "🟣 Hard at work",
		stateIdle: "🟢 Resting (idle)",
		stateNoModel: "⚪ Off duty (no model loaded)",
		stateOffline: "❌ Missing (no answer)",
		modelLine: "Model",
		contextLine: "Context",
		nowLine: "Doing",
		urlLine: "Strata at",
		noUrl: "No address yet — set one with /marbat or Tend.",
	},
});
