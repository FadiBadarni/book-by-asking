import { addDays, localOf, minutesOf, weekdayOf } from "../shop/dates.ts";
import { minutesTogether, servicesOf } from "../shop/services.ts";
import { type ClockTime, type LocalDay, type Shop, ShopError } from "../shop/types.ts";
import { apart, bestOf, fitsHours, type Hours } from "./hours.ts";
import { dayLine, serviceLine, totalOf } from "./lines.ts";
import type { DayProblem, DayTimes, FoundTimes } from "./results.ts";

export interface TimesQuery extends Hours {
	services: readonly string[];
	/** The days the customer named; none means every day that can be booked. */
	days?: readonly LocalDay[];
}

/** Up to this many named days are shown whole; more are cut to the best times of each. */
const WHOLE_DAYS = 2;
const BEST_TIMES = 4;

/** When nothing fits: this many times on each side of what they asked, or the best of another day. */
const NEAREST_EACH = 2;
/** The second one on a side has to be this near to the hour asked for, in minutes. */
const STILL_NEAR = 120;
const NEAREST_DAYS = 3;
const NEAREST_TIMES = 8;

interface FreeDay {
	day: LocalDay;
	times: ClockTime[];
}

/** Finds free starts for services done back to back, or the nearest ones when none fits. */
export async function findTimes(shop: Shop, query: TimesQuery, now: Date): Promise<FoundTimes> {
	const { from = "00:00", to = "24:00", near } = query;
	if (from >= to) throw new ShopError("invalid_input");

	const facts = await shop.facts();
	const services = servicesOf(facts, query.services);
	const { day: today, time: clock } = localOf(now, facts.timeZone);
	const bookable = Array.from({ length: facts.windowDays }, (_, ahead) => addDays(today, ahead));

	/** Why a day cannot have a time, as far as the calendar tells. */
	function ruledOut(day: LocalDay): DayProblem | null {
		if (day < today) return "past";
		if (!bookable.includes(day)) return "too_far";
		const periods = facts.open.filter((period) => period.weekday === weekdayOf(day));
		if (periods.length === 0) return "closed";
		const lastStart = Math.max(...periods.map((period) => minutesOf(period.to))) - minutesTogether(services);
		const over = day === today && minutesOf(clock) + facts.noticeMinutes > lastStart;
		return over ? "past" : null;
	}

	/** Every free time of each day; a day that cannot have one costs the shop no question. */
	function freeOn(days: readonly LocalDay[]): Promise<FreeDay[]> {
		return Promise.all(
			days.map(async (day) => ({
				day,
				times: ruledOut(day) ? [] : await shop.freeTimes(query.services, day),
			})),
		);
	}

	const fitting = (days: readonly FreeDay[]): FreeDay[] =>
		days
			.map(({ day, times }) => ({ day, times: times.filter((time) => fitsHours(query, time)) }))
			.filter(({ times }) => times.length > 0);

	/** The best `count` times of a day, and how many it has beyond them. */
	function shorten({ day, times }: FreeDay, count: number): DayTimes {
		const shown = bestOf(query, times, count);
		return { ...dayLine(day), times: shown, more: times.length - shown.length };
	}

	/** The times on either side of the hours asked for on those days, then the next days that do fit. */
	async function nearest(asked: readonly FreeDay[]): Promise<DayTimes[]> {
		const wanted = near ?? from;
		/** The closest of one side, given closest first. */
		const side = (times: ClockTime[]) =>
			times.slice(0, NEAREST_EACH).filter((time, i) => i === 0 || apart(time, wanted) <= STILL_NEAR);
		const around = asked.map(({ day, times }) => {
			const before = side(times.filter((time) => time < wanted).reverse()).reverse();
			const after = side(times.filter((time) => time >= wanted));
			return { ...dayLine(day), times: [...before, ...after], more: 0 };
		});
		const named = asked.map(({ day }) => day);
		const next = bookable.filter((day) => day > (named[0] ?? "") && !named.includes(day));
		const others = fitting(await freeOn(next)).map((day) => shorten(day, NEAREST_EACH));

		const shown: DayTimes[] = [];
		let count = 0;
		for (const day of [...around, ...others]) {
			if (day.times.length === 0) continue;
			count += day.times.length;
			if (shown.length === NEAREST_DAYS || count > NEAREST_TIMES) break;
			shown.push(day);
		}
		return shown.sort((a, b) => a.day.localeCompare(b.day));
	}

	const named = [...new Set(query.days)].sort();
	const free = await freeOn(named.length > 0 ? named : bookable);
	const fits = fitting(free);
	const shownPerDay = named.length > 0 && named.length <= WHOLE_DAYS ? Number.POSITIVE_INFINITY : BEST_TIMES;
	const [soonest] = fits;
	const [time] = soonest ? bestOf(query, soonest.times, 1) : [];

	return {
		kind: "times",
		services: services.map(serviceLine),
		total: totalOf(services),
		fits: fits.length > 0,
		best: soonest && time ? { ...dayLine(soonest.day), time } : null,
		days: fits.length > 0 ? fits.map((day) => shorten(day, shownPerDay)) : await nearest(free),
		problems: free
			.filter(({ day, times }) => named.includes(day) && times.length === 0)
			.map(({ day }) => ({ ...dayLine(day), problem: ruledOut(day) ?? "full" })),
	};
}
