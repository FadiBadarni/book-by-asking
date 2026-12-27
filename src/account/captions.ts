import type { Offer } from "../ask/offer.ts";
import type { BookingState } from "../ask/use-booking.ts";
import { onlyHour } from "../mcp/hours.ts";
import type { DayProblem } from "../mcp/results.ts";
import { clockTimeOf, minutesOf } from "../shop/dates.ts";
import { dayInWords, hoursInWords } from "./english.ts";

/** The words beside the drawing. */
interface Caption {
	/** Stands large where the sentence has cut nothing. */
	heading?: string;
	text?: string;
	/** Whose turn it is, level with the bar that books. */
	turn?: string;
}

/** What the captions are told from. */
export type Seen = Pick<
	BookingState,
	| "sentence"
	| "reading"
	| "reply"
	| "offer"
	| "choice"
	| "askedByModel"
	| "mine"
	| "madeWith"
	| "standing"
	| "saving"
	| "trouble"
>;

const PROBLEM: Record<DayProblem, (day: string) => string> = {
	closed: (day) => `The shop is closed on ${day}`,
	full: (day) => `The shop has nothing left on ${day}`,
	past: (day) => `${day} is over for booking`,
	too_far: (day) => `The shop does not book as far ahead as ${day} yet`,
};

function onReply({ text, failed }: NonNullable<Seen["reply"]>): Caption {
	if (failed)
		return {
			heading: "The AI did not answer.",
			text: "The sentence is kept. Booking by hand still works, because the shop does not depend on the AI.",
		};
	if (/[?\u061f]\s*$/u.test(text))
		return {
			heading: "The AI asks back.",
			text: "It is told to ask only when the price depends on the answer: children without a number, or more services than one booking holds.",
		};
	return {
		heading: "The AI answered in words.",
		text: "It searched for nothing. The page signs the answer as the AI's, so nobody takes it for the shop's word.",
	};
}

/** What the drawing does not say by itself: why nothing fits, or that the AI is no longer the one choosing. */
function onOffer({ sentence, reading, choice }: Seen, offer: Offer): Caption {
	const { search, found, taken } = offer;
	if (taken)
		return { text: `Somebody else booked ${taken.time} in the meantime. The nearest free times grow back.` };
	if (!found.fits) {
		const [problem] = found.problems;
		const why = problem
			? PROBLEM[problem.problem](dayInWords(problem.day))
			: `Nothing is free ${hoursInWords(search) ?? "in the coming days"}`;
		return { text: `${why}, so the nearest free times grow back.` };
	}
	if (!sentence)
		return { heading: "No AI here.", text: "These times come straight from the shop, chosen by hand." };
	if (choice && offer !== reading?.offer)
		return { text: `${choice.time} was picked by hand, and no AI was asked again.` };
	return {};
}

/** Why this time is offered before the other free ones. */
function reasonFor({ search, found }: Offer, time: string): string | null {
	if (found.best?.time !== time) return null;
	const { near } = search;
	if (time === (near ?? onlyHour(search))) return `${time} itself is free`;
	if (!near) return `${time} is the first`;
	const before = clockTimeOf(2 * minutesOf(near) - minutesOf(time));
	const free = found.days.find(({ day }) => day === found.best?.day)?.times ?? [];
	return before < time && free.includes(before)
		? `${before} is as close as ${time}, and the later one comes first`
		: `${time} is the closest`;
}

function turnOn({ choice, askedByModel, standing, saving, trouble }: Seen, offer: Offer): string {
	if (saving) return "The shop is checking that the time is still free.";
	if (trouble === "offline")
		return "The connection broke before anything was booked. What you chose stays, so you can try again.";
	if (trouble === "unsure")
		return "The page asked the shop again and got no answer either, so it says that it does not know.";
	if (standing === "pending" || standing === "not_joined")
		return "The shop approves each new customer once. The AI may search for them, and the shop still refuses the booking.";
	if (standing === "blocked")
		return "The shop takes no online bookings from this customer, whatever the AI asks for.";
	if (!choice) return "Nothing is booked. Pick one of the times, or ask again.";
	const books =
		standing === "signed_out"
			? "Only your tap on the red bar books it, after a sign-in that no AI sees."
			: "Only your tap on the red bar books it.";
	if (askedByModel) return `The AI asked to book ${choice.time}, and the page holds that request. ${books}`;
	const reason = reasonFor(offer, choice.time);
	return `${reason ? `${reason}, but nothing` : "Nothing"} is booked yet. ${books}`;
}

/** What to say of a visit at any moment, or null before anything was asked. */
export function captionOf(seen: Seen): Caption | null {
	const { sentence, reply, offer, mine, madeWith } = seen;
	if (mine && madeWith)
		return {
			turn: `Your tap went to the shop. It checked that ${mine.time} was still free, then wrote it down.`,
		};
	if (mine)
		return {
			heading: "You have a booking.",
			text: "The shop keeps one for each customer. No sentence can cancel it, only the button on the page.",
		};
	if (reply) return onReply(reply);
	if (offer) return { ...onOffer(seen, offer), turn: turnOn(seen, offer) };
	if (!sentence) return null;
	return {
		heading: "The AI is reading.",
		text: "About you it gets only whether you may book and any booking you have, never your name or sign-in.",
	};
}
