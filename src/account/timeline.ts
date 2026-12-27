import { minutesOf, weekdayName, weekdayOf } from "../shop/dates.ts";
import type { ClockTime, LocalDay, ShopFacts } from "../shop/types.ts";

/** The part of the line of time in view, in minutes. `near` is 0 for all days and 1 for a single one. */
export interface View {
	left: number;
	right: number;
	near: number;
}

/** The drawing's size in the page's unit, and how many pixels one of them has. */
export interface Size {
	unit: number;
	width: number;
	floor: number;
}

interface Floor {
	view: View;
	size: Size;
	/** The day in view, and the hours asked for on it, in minutes. */
	day: LocalDay | null;
	asked: [from: number, to: number] | null;
	inks: { asked: string; line: string; words: string };
	family: string;
}

const BETWEEN_DAYS = 52;
const MIDNIGHT = 24 * 60;
/** In the page's unit. */
export const MARGIN = 64;
const LETTERING = 15;
const UNDER_LINE = 11;

/** Where a minute of the line stands across the drawing, in the page's unit. */
export const placeOf = (at: number, { left, right }: View, { width }: Size) =>
	MARGIN + ((at - left) / (right - left)) * (width - 2 * MARGIN);

/** All bookable days on one line of time, which runs in minutes from the first opening to the last closing. */
export function createTimeline({ open }: Pick<ShopFacts, "open">, calendar: readonly LocalDay[]) {
	const opens = Math.min(MIDNIGHT, ...open.map(({ from }) => minutesOf(from)));
	const closes = Math.max(opens + 1, ...open.map(({ to }) => minutesOf(to)));
	const long = closes - opens;
	const days = calendar.map((day, i) => ({
		day,
		start: i * (long + BETWEEN_DAYS),
		closed: open.every(({ weekday }) => weekday !== weekdayOf(day)),
	}));
	const openDay = (day: LocalDay | null) => days.find((each) => each.day === day && !each.closed);
	const all: View = { left: 0, right: (days.at(-1)?.start ?? 0) + long, near: 0 };

	function nameDays(brush: CanvasRenderingContext2D, { view, size, inks }: Floor) {
		const { unit, floor, width } = size;
		brush.textAlign = "left";
		for (const { day, start, closed } of days) {
			const [from, to] = [placeOf(start, view, size), placeOf(start + long, view, size)];
			if (to < 0 || from > width) continue;
			const weekday = weekdayName(weekdayOf(day)).slice(0, 3);
			const name = `${weekday} ${closed ? "closed" : Number(day.slice(8))}`;
			const fits = brush.measureText(name).width <= (to - from) * unit;
			brush.globalAlpha = Math.max(0, 1 - view.near / 0.3);
			brush.fillStyle = inks.words;
			brush.fillText(fits ? name : weekday, from * unit, (floor + UNDER_LINE) * unit);
			brush.globalAlpha = 1;
			brush.fillStyle = inks.line;
			if (!closed) brush.fillRect(from * unit, floor * unit, (to - from) * unit, 1.5 * unit);
		}
	}

	function nameHours(brush: CanvasRenderingContext2D, start: number, { view, size, asked, inks }: Floor) {
		const { unit, floor } = size;
		const at = (minute: number) => placeOf(start + minute - opens, view, size) * unit;
		brush.globalAlpha = Math.max(0, (view.near - 0.6) / 0.4);
		brush.fillStyle = inks.words;
		brush.textAlign = "center";
		for (let hour = Math.ceil(opens / 60); hour * 60 <= closes; hour++)
			brush.fillText(String(hour), at(hour * 60), (floor + UNDER_LINE) * unit);
		if (asked) {
			const [from, to] = [at(Math.max(opens, asked[0])), at(Math.min(closes, asked[1]))];
			brush.fillStyle = inks.asked;
			brush.fillRect(from, floor * unit, Math.max(0, to - from), 4 * unit);
		}
		brush.globalAlpha = 1;
	}

	return {
		/** Where a start stands on the line, in minutes. */
		at: (day: LocalDay, time: ClockTime) =>
			(days.find((each) => each.day === day)?.start ?? 0) + minutesOf(time) - opens,

		/** One day from edge to edge, or all of them where there is none or it is closed. */
		viewOf(day: LocalDay | null): View {
			const one = openDay(day);
			return one ? { left: one.start, right: one.start + long, near: 1 } : all;
		},

		/** Draws the floor: the days by their names or, once a single one is in view, its hours. */
		draw(brush: CanvasRenderingContext2D, floor: Floor) {
			brush.font = `400 ${LETTERING * floor.size.unit}px ${floor.family}`;
			brush.textBaseline = "top";
			nameDays(brush, floor);
			const one = openDay(floor.day);
			if (one && floor.view.near > 0.6) nameHours(brush, one.start, floor);
		},
	};
}
