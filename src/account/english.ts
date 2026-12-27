import { type Hours, onlyHour } from "../mcp/hours.ts";
import { weekdayName, weekdayOf } from "../shop/dates.ts";
import type { LocalDay, ShopFacts } from "../shop/types.ts";

const MONTHS = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
];

/** Tuesday 29 December, which breaks after the weekday where it has to. */
export function dayInWords(day: LocalDay): string {
	const [, month = 1, date] = day.split("-").map(Number);
	return `${weekdayName(weekdayOf(day))} ${date}\u00a0${MONTHS[month - 1]}`;
}

/** The days a sentence named: each of a few, or how many. */
export function daysInWords(days: readonly LocalDay[]): string {
	return days.length > 2 ? `any of ${days.length} days` : days.map(dayInWords).join(" or ");
}

/** The hours a search was made for, to stand after "free": "around 17:00". Null when any hour will do. */
export function hoursInWords(hours: Hours): string | null {
	const only = onlyHour(hours);
	if (only) return `at ${only} exactly`;
	const { from, to, near } = hours;
	if (near) return `around ${near}`;
	if (from && to) return `between ${from} and ${to}`;
	return from ? `from ${from}` : to ? `before ${to}` : null;
}

/** Services by their English names, or by the shop's own where it has none. */
export function servicesInWords(ids: readonly string[], { services }: Pick<ShopFacts, "services">): string {
	return services
		.filter(({ id }) => ids.includes(id))
		.map(({ name, english }) => english ?? name)
		.join(" and ");
}
