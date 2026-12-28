import { addDays, localOf, namedDay, weekdayName } from "../shop/dates.ts";
import type { ClockTime, LocalDay, ShopFacts } from "../shop/types.ts";
import { bookableDays, dayLine, serviceLine } from "./lines.ts";
import type { ServiceLine } from "./results.ts";

/** What shop_facts answers: all a model needs to read a customer's sentence. */
export interface ShopFactsResult {
	kind: "shop_facts";
	name: string;
	now: { day: LocalDay; weekday: string; time: ClockTime; timeZone: string };
	/** Every day that can be booked, today first, written as find_times takes them. */
	days: string[];
	services: ServiceLine[];
	/** A weekday that is not here is closed. */
	hours: { weekday: string; from: ClockTime; to: ClockTime }[];
	rules: { lastDay: LocalDay; noticeMinutes: number; cancelMinutes: number; maxServices: number };
}

export function describeShop(facts: ShopFacts, now: Date): ShopFactsResult {
	const { name, timeZone, windowDays, noticeMinutes, cancelMinutes, maxServices } = facts;
	const { day, time } = localOf(now, timeZone);
	return {
		kind: "shop_facts",
		name,
		now: { ...dayLine(day), time, timeZone },
		days: bookableDays(facts, day).map(namedDay),
		services: facts.services.map(serviceLine),
		hours: facts.open.map(({ weekday, from, to }) => ({ weekday: weekdayName(weekday), from, to })),
		rules: { lastDay: addDays(day, windowDays - 1), noticeMinutes, cancelMinutes, maxServices },
	};
}
