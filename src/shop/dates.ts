import type { ClockTime, LocalDay } from "./types.ts";

const DAY_MS = 86_400_000;

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
	let formatter = formatters.get(timeZone);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat("en-US", {
			timeZone,
			hourCycle: "h23",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
		});
		formatters.set(timeZone, formatter);
	}
	return formatter;
}

/** What the clock on the wall in `timeZone` reads at `instant`. */
export function localOf(instant: Date, timeZone: string): { day: LocalDay; time: ClockTime } {
	const parts = formatterFor(timeZone).formatToParts(instant);
	const { year, month, day, hour, minute } = Object.fromEntries(parts.map((part) => [part.type, part.value]));
	return { day: `${year}-${month}-${day}`, time: `${hour}:${minute}` };
}

/** How far the zone's clocks run ahead of UTC at `instant`, a whole minute, in milliseconds. */
function offsetAt(instant: Date, timeZone: string): number {
	const { day, time } = localOf(instant, timeZone);
	return Date.parse(`${day}T${time}Z`) - instant.getTime();
}

/**
 * The instant at which the clock in `timeZone` reads `day` and `time`; null when it never does, as in
 * the hour skipped in spring. The hour that comes twice in autumn means its second pass, as in Postgres.
 */
export function instantOf(day: LocalDay, time: ClockTime, timeZone: string): Date | null {
	const asUtc = Date.parse(`${day}T${time}Z`);
	if (Number.isNaN(asUtc)) return null;
	// The offsets on either side of a clock change; on any other day the two are the same.
	const candidates = [asUtc - DAY_MS, asUtc + DAY_MS].map(
		(nearby) => new Date(asUtc - offsetAt(new Date(nearby), timeZone)),
	);
	const reads = (instant: Date) => {
		const local = localOf(instant, timeZone);
		return local.day === day && local.time === time;
	};
	return candidates.findLast(reads) ?? null;
}

/** Whether `text` is a day that exists, written 'YYYY-MM-DD'. */
export function isLocalDay(text: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
	const midnight = new Date(text);
	return !Number.isNaN(midnight.getTime()) && midnight.toISOString().startsWith(text);
}

export function addDays(day: LocalDay, days: number): LocalDay {
	return new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 is Sunday. */
export function weekdayOf(day: LocalDay): number {
	return new Date(day).getUTCDay();
}

/** The English name of a weekday, 0 for Sunday. */
export function weekdayName(weekday: number): string {
	return WEEKDAYS[weekday] ?? "";
}

/** A day with its weekday in front, "Tuesday 2027-01-05". */
export function namedDay(day: LocalDay): string {
	return `${weekdayName(weekdayOf(day))} ${day}`;
}

/** The date of a day that may be written with its weekday in front. */
export function dateOf(named: string): LocalDay {
	return named.slice(-10);
}

/** 'HH:MM' as minutes since midnight. */
export function minutesOf(time: ClockTime): number {
	const [hours = Number.NaN, minutes = Number.NaN] = time.split(":").map(Number);
	return hours * 60 + minutes;
}

/** Minutes since midnight as 'HH:MM'. */
export function clockTimeOf(minutes: number): ClockTime {
	const pad = (part: number) => String(part).padStart(2, "0");
	return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}
