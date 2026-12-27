import type { Part } from "../ask/heard.ts";
import { type Choice, type Offer, sameTime } from "../ask/offer.ts";
import { fitsHours } from "../mcp/hours.ts";
import { minutesOf } from "../shop/dates.ts";
import { minutesTogether, servicesOf } from "../shop/services.ts";
import type { ClockTime, LocalDay, ShopFacts } from "../shop/types.ts";

/** Every bookable day with its free starts for the shortest thing the shop does. */
export interface FreeTime {
	days: { day: LocalDay; times: ClockTime[] }[];
	/** How long that shortest thing takes, which is also how far apart the starts are. */
	step: number;
}

/** A free start at the shop, and for how many minutes the chair stays free from it. */
export interface Strand {
	day: LocalDay;
	time: ClockTime;
	minutes: number;
}

export function strandsOf({ days, step }: FreeTime): Strand[] {
	return days.flatMap(({ day, times }) => {
		const free = new Set(times.map(minutesOf));
		return times.map((time) => {
			let end = minutesOf(time) + step;
			while (free.has(end)) end += step;
			return { day, time, minutes: end - minutesOf(time) };
		});
	});
}

/** The strands with the customer's own booking among them, whose time the shop no longer counts as free. */
export function withBooking(strands: readonly Strand[], { day, time }: Choice): readonly Strand[] {
	if (strands.some((strand) => sameTime(strand, { day, time }))) return strands;
	const placeOf = (strand: Choice) => `${strand.day} ${strand.time}`;
	return [...strands, { day, time, minutes: 0 }].sort((a, b) => placeOf(a).localeCompare(placeOf(b)));
}

/** How many minutes a strand has to have for what the customer wants. */
export const neededFor = ({ search }: Offer, facts: ShopFacts) =>
	minutesTogether(servicesOf(facts, search.services));

/** What the customer said that rules each strand out, or null for those that fit. */
export function fatesOf(strands: readonly Strand[], offer: Offer, facts: ShopFacts): (Part | null)[] {
	const { search, found } = offer;
	const needed = neededFor(offer, facts);
	const listed = new Map(found.days.map((answer) => [answer.day, answer]));
	return strands.map(({ day, time, minutes }) => {
		if (minutes < needed) return "service";
		if (search.days && !search.days.includes(day)) return "day";
		if (!fitsHours(search, time)) return "time";
		// The shop's answer is newer than the strands, and somebody may have booked in between.
		const answer = found.fits ? listed.get(day) : undefined;
		return answer && (answer.more > 0 || answer.times.includes(time)) ? null : "time";
	});
}

/** Whether each strand is among the times the page shows: those that fit or, when none does, the nearest. */
export function shownOf(strands: readonly Strand[], offer: Offer, facts: ShopFacts): boolean[] {
	if (offer.found.fits) return fatesOf(strands, offer, facts).map((fate) => fate === null);
	const nearest = new Set(
		offer.found.days.flatMap(({ day, times }) => times.map((time) => `${day} ${time}`)),
	);
	return strands.map(({ day, time }) => nearest.has(`${day} ${time}`));
}
