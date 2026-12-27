import { flushSync } from "react-dom";

export const wantsStillness = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Swaps one picture of the page for the next. `kind` names the change on the root element while it
 * runs, for the style sheet to draw; a browser without view transitions, or a visitor who asked for
 * less motion, gets the new picture at once.
 */
export function change(kind: "send" | "yours" | "back", update: () => void): void {
	if (!document.startViewTransition || wantsStillness()) {
		update();
		return;
	}
	const { dataset } = document.documentElement;
	dataset.change = kind;
	document.startViewTransition(() => flushSync(update)).finished.finally(() => delete dataset.change);
}
