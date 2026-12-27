import { minutesOf } from "../shop/dates.ts";
import type { ClockTime } from "../shop/types.ts";

/** The hours a customer asked for. With nothing here, any hour will do. */
export interface Hours {
	/** Starts at `from` or later, and before `to`. */
	from?: ClockTime;
	to?: ClockTime;
	/** The one hour they named, as in "at five": what is close to it will do, and the closest is best. */
	near?: ClockTime;
}

/** How far from the hour they named a time is still close to it, in minutes. */
const CLOSE = 60;

const apart = (a: ClockTime, b: ClockTime) => Math.abs(minutesOf(a) - minutesOf(b));

export function fitsHours({ from = "00:00", to = "24:00", near }: Hours, time: ClockTime): boolean {
	return from <= time && time < to && (near === undefined || apart(time, near) <= CLOSE);
}

/**
 * The `count` times that suit best, in the order of the clock: the first ones, or the closest to the
 * hour they named. Of two as close, the later one, since whoever says five is seldom free before it.
 */
export function bestOf({ near }: Hours, times: readonly ClockTime[], count: number): ClockTime[] {
	if (near === undefined) return times.slice(0, count);
	const closest = [...times].sort((a, b) => apart(a, near) - apart(b, near) || minutesOf(b) - minutesOf(a));
	return closest.slice(0, count).sort();
}
