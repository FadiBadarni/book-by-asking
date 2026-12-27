import type { Offer } from "../ask/offer.ts";
import type { BookingState } from "../ask/use-booking.ts";
import { onlyHour } from "../mcp/hours.ts";
import type { DayProblem } from "../mcp/results.ts";
import { clockTimeOf, minutesOf } from "../shop/dates.ts";
import type { ClockTime, ShopFacts } from "../shop/types.ts";
import { dayInWords, hoursInWords, servicesInWords } from "./english.ts";

/** What one of the three did: the AI, the shop or the customer. */
export interface Told {
	title: string;
	text: string;
}

/** What the account is told from. */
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
	closed: (day) => `It is closed on ${day}.`,
	full: (day) => `It has nothing left on ${day}.`,
	past: (day) => `${day} is over for booking.`,
	too_far: (day) => `It does not book as far ahead as ${day} yet.`,
};

export function aboutTheAi({ sentence, reading, reply }: Seen, account: string | null): Told {
	const given = `Besides the sentence, ${account ?? "a free AI"} got the shop's public prices and hours, and whether you may book. Never your name or your sign-in.`;
	if (!sentence) return { title: "No AI here", text: "You are choosing by hand, straight from the shop." };
	if (reply?.failed)
		return {
			title: "The AI did not answer",
			text: "The sentence is kept. Booking by hand still works, because the shop does not depend on the AI.",
		};
	if (reply && /[?\u061f]\s*$/u.test(reply.text))
		return {
			title: "The AI asks back",
			text: "It is told to ask only when the price depends on the answer. Everything else it reads as a person at the counter would.",
		};
	if (reply)
		return {
			title: "The AI answered in words",
			text: "It searched for nothing. The page signs the answer as the AI's, so nobody takes it for the shop's word.",
		};
	if (!reading) return { title: "The AI is reading", text: given };
	const cut = reading.words?.some(({ parts }) => parts.length === 0);
	return { title: "The AI understood", text: cut ? `Grey words changed nothing. ${given}` : given };
}

/** Why the page offers this time and no other of the free ones. */
function whyBest({ search, found }: Pick<Offer, "search" | "found">, free: readonly ClockTime[]): string {
	const best = found.best?.time ?? "";
	const { near } = search;
	if (best === (near ?? onlyHour(search))) return `${best} itself is one of them.`;
	if (!near) return `${best} is the first, so the page offers it.`;
	const before = clockTimeOf(2 * minutesOf(near) - minutesOf(best));
	return before < best && free.includes(before)
		? `${before} is just as close as ${best}, but whoever names an hour is seldom free before it, so the page offers the later one.`
		: `${best} is the closest, so the page offers it.`;
}

export function aboutTheShop({ sentence, reading, offer, choice }: Seen, facts: ShopFacts): Told | null {
	if (!offer) return null;
	const { search, found, taken } = offer;
	if (taken)
		return {
			title: "The shop refused",
			text: `Somebody else booked ${taken.time} in the meantime. The page shows the nearest free times instead.`,
		};
	const [problem] = found.problems;
	const hours = hoursInWords(search);
	if (!found.fits) {
		const why = problem
			? PROBLEM[problem.problem](dayInWords(problem.day))
			: `Nothing is free ${hours ?? "in the coming days"}.`;
		return { title: "The shop answered", text: `${why} The page shows the nearest free times instead.` };
	}
	const { times, more } = found.days.find(({ day }) => day === found.best?.day) ?? { times: [], more: 0 };
	const count = times.length + more;
	const sought = `It looked for a free time${hours ? ` ${hours}` : ""}, long enough for ${servicesInWords(search.services, facts)}, and found ${count === 1 ? "one" : count}.`;
	const byHand = sentence && offer !== reading?.offer;
	return {
		title: "The shop answered",
		text: byHand
			? `${sought} You picked ${choice ? choice.time : "this"} by hand, and no AI was asked again.`
			: `${sought} ${whyBest(offer, times)}`,
	};
}

export function aboutYou(seen: Seen): Told | null {
	const { sentence, offer, choice, askedByModel, mine, madeWith, standing, saving, trouble } = seen;
	if (mine && madeWith)
		return {
			title: "You booked it",
			text: `Your tap went to the shop. It checked that ${mine.time} was still free, and only then wrote it down.`,
		};
	if (mine)
		return {
			title: "You have a booking",
			text: "The shop keeps one for each customer. No sentence can cancel it, only the button here.",
		};
	if (!offer) return null;
	if (saving) return { title: "You tapped", text: "The shop is checking that the time is still free." };
	if (trouble === "offline")
		return { title: "Nothing was sent", text: "The shop cannot be reached, so nothing is booked." };
	if (trouble === "unsure")
		return {
			title: "The answer was lost",
			text: "The page does not guess whether the booking was made. It asks the shop first.",
		};
	if (standing === "pending" || standing === "not_joined")
		return {
			title: "You cannot book yet",
			text: "The shop approves each new customer once. The AI may search for them, and the shop still refuses the booking.",
		};
	if (standing === "blocked")
		return {
			title: "You cannot book here",
			text: "The shop takes no online bookings from this customer, whatever the AI asks for.",
		};
	if (!choice)
		return { title: "You decide", text: "Nothing is booked. Pick one of the times, or ask again." };
	if (askedByModel)
		return {
			title: "You decide",
			text: `The AI asked to book ${choice.time}. It has to wait: only your tap on the red bar lets that through.`,
		};
	const limit = sentence ? "The AI can only search and ask. " : "";
	const tap =
		standing === "signed_out"
			? "Your tap on the red bar opens the sign-in, which no AI sees, and books after it."
			: "Your tap on the red bar books, and the shop checks the time again first.";
	return { title: "You decide", text: `Nothing is booked yet. ${limit}${tap}` };
}
