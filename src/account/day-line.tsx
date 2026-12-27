import type { CSSProperties } from "react";
import type { Choice, Offer } from "../ask/offer.ts";
import { CLOSE } from "../mcp/hours.ts";
import { clockTimeOf, minutesOf, weekdayOf } from "../shop/dates.ts";
import type { ShopFacts } from "../shop/types.ts";
import styles from "./day-line.module.css";
import { dayInWords, hoursInWords } from "./english.ts";

interface Props {
	offer: Offer;
	choice: Choice | null;
	facts: ShopFacts;
	/** Whether the choice is booked. */
	booked: boolean;
}

type Span = [from: number, to: number];

/** The hours asked for, in minutes, as far as the shop is open. Null when any hour would do. */
function wishOf({ search: { near, from, to } }: Offer, [opens, closes]: Span): Span | null {
	if (near) return [Math.max(opens, minutesOf(near) - CLOSE), Math.min(closes, minutesOf(near) + CLOSE)];
	if (!from && !to) return null;
	return [from ? minutesOf(from) : opens, to ? minutesOf(to) : closes];
}

/** What the strokes are: which free times of that day, and how many of them there is no stroke for. */
function strokes({ search, found }: Offer, wish: Span | null, shown: number, more: number): string {
	if (shown === 0) return "nothing free";
	if (!found.fits) return "the closest free times";
	const which = search.near ? "closest" : "first";
	const free = more > 0 ? `the ${which} ${shown} of ${shown + more} free times` : "free times";
	const hours = search.near && wish ? { from: clockTimeOf(wish[0]), to: clockTimeOf(wish[1]) } : search;
	return [free, hoursInWords(hours)].filter(Boolean).join(" ");
}

/**
 * One day at the shop, from opening to closing: above the line the free starts the shop gave, under it
 * the hours the customer asked for. What the shop was not asked about stays grey.
 */
export function DayLine({ offer, choice, facts, booked }: Props) {
	const { search, found, said, taken } = offer;
	const day = choice?.day ?? taken?.day ?? search.days?.[0] ?? found.days[0]?.day;
	const periods = facts.open.filter(({ weekday }) => day !== undefined && weekday === weekdayOf(day));
	if (!day || periods.length === 0) return null;

	const opens = Math.min(...periods.map(({ from }) => minutesOf(from)));
	const closes = Math.max(...periods.map(({ to }) => minutesOf(to)));
	const share = (minutes: number) => (minutes - opens) / (closes - opens);
	const at = (minutes: number) => ({ "--at": share(minutes) }) as CSSProperties;
	const across = ([from, to]: Span) => ({ ...at(from), "--long": share(to) - share(from) }) as CSSProperties;

	const wish = wishOf(offer, [opens, closes]);
	const { times: free, more } = found.days.find((each) => each.day === day) ?? { times: [], more: 0 };
	const lost = taken?.day === day ? taken.time : null;
	const picked = choice?.day === day ? choice.time : null;
	const hours = Array.from({ length: Math.floor(closes / 60) - Math.ceil(opens / 60) + 1 }, (_, i) => {
		return Math.ceil(opens / 60) + i;
	});

	return (
		<div className={styles.drawing} aria-hidden="true">
			<p>
				<strong>{dayInWords(day)}</strong>, {strokes(offer, wish, free.length, more)}
			</p>
			<div className={styles.line} data-booked={booked} data-low={!lost && !picked} data-any={!wish}>
				{periods.map(({ from, to }) => (
					<i key={from} className={styles.open} style={across([minutesOf(from), minutesOf(to)])} />
				))}
				<i className={styles.asked} style={across(wish ?? [opens, closes])} />
				{free.map((time) => (
					<i key={time} className={styles.free} style={at(minutesOf(time))} />
				))}
				{picked ? (
					<b className={styles.chosen} style={at(minutesOf(picked))}>
						{picked}
					</b>
				) : null}
				{lost ? (
					<s className={styles.lost} style={at(minutesOf(lost))}>
						{lost}
					</s>
				) : null}
				{hours.map((hour) => (
					<span key={hour} className={styles.hour} style={at(hour * 60)}>
						{hour}
					</span>
				))}
				{wish ? (
					<span className={styles.wish} style={across(wish)}>
						<bdi>{said.time}</bdi>
					</span>
				) : null}
			</div>
		</div>
	);
}
