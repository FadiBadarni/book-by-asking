import { useState } from "react";
import { onlyHour } from "../mcp/hours.ts";
import type { DayTimes } from "../mcp/results.ts";
import { minutesOf } from "../shop/dates.ts";
import type { ClockTime, LocalDay, ShopFacts } from "../shop/types.ts";
import styles from "./board.module.css";
import { DayChoices, Nearest, ServiceChoices, TimeChoices } from "./choices.tsx";
import { COPY, dayName, problemText, shortDate, weekdayUnder } from "./copy.ts";
import type { Part } from "./heard.ts";
import { type Language, namesOf } from "./language.ts";
import { Line, Price, TimeLine } from "./line.tsx";
import { type Offer, sameTime } from "./offer.ts";
import type { BookingState } from "./use-booking.ts";

interface Props {
	facts: ShopFacts;
	today: LocalDay;
	language: Language;
	offer: Offer;
	booking: Pick<BookingState, "choice" | "find" | "choose" | "pick">;
	/** False until the sentence is cut: the lines hold their place, unstretched and unseen. */
	settled: boolean;
	open: Part | null;
	onOpen: (part: Part | null) => void;
}

/** How many other times stand under the chosen one before the rest are asked for. */
const OTHERS = 3;

function closest(times: readonly ClockTime[], chosen: ClockTime): ClockTime[] {
	const away = (time: ClockTime) => Math.abs(minutesOf(time) - minutesOf(chosen));
	const others = times.filter((time) => time !== chosen).sort((a, b) => away(a) - away(b));
	return others.slice(0, OTHERS).sort();
}

/** What the shop offers, on three lines. Tapping a line opens everything else it could say. */
export function Board({ facts, today, language, offer, booking, settled, open, onOpen }: Props) {
	const copy = COPY[language];
	const { search, found, said, taken } = offer;
	const { choice, find, choose, pick } = booking;
	const [days, setDays] = useState<DayTimes[]>([]);

	const names = namesOf(found.services, facts, language);
	const problem = choice ? undefined : found.problems[0];
	const shownDay = (choice ?? taken ?? problem)?.day ?? search.days?.[0] ?? null;
	const dayLabel = said.day ?? (shownDay ? dayName(shownDay, today, copy) : null);
	const times = found.days.find(({ day }) => day === choice?.day)?.times ?? [];
	const others = choice ? closest(times, choice.time) : [];

	/** Why this time, unless it is the very one they named or one they picked themselves. */
	const named = search.near ?? onlyHour(search);
	const why = sameTime(choice, found.best) && choice?.time !== named ? copy.best(search) : null;
	const missing = taken ? copy.refused.slot_unavailable : choice || problem ? null : copy.none(search);

	/** Opens a list with the days that have a time for these services, or with the whole of one day. */
	const openWith = (part: Part, wanted?: LocalDay) => async () => {
		const free = await find({ services: search.services, ...(wanted && { days: [wanted] }) });
		if (!free) return;
		setDays(free.days);
		onOpen(part);
	};

	const changeServices = (services: string[]) => {
		const { service: _, ...rest } = said;
		void choose({ ...search, services }, rest);
	};

	const changeDay = (day: LocalDay) => {
		const { day: _, ...rest } = said;
		void choose({ ...search, days: [day] }, rest);
		onOpen(null);
	};

	const pickTime = (day: LocalDay) => (time: ClockTime) => {
		pick({ day, time });
		onOpen(null);
	};

	const showing = (part: Part) => open === null || open === part;

	return (
		<section className={styles.board} data-settled={settled} data-open={open ?? undefined}>
			{showing("service") ? (
				<Line
					part="service"
					label={said.service ?? names}
					value={<Price shekels={found.total} />}
					under={said.service ? names : null}
					action={open ? undefined : { text: copy.otherService, onTap: () => onOpen("service") }}
				/>
			) : null}
			{open === "service" ? (
				<ServiceChoices
					services={facts.services}
					language={language}
					chosen={search.services}
					most={facts.maxServices}
					onChange={changeServices}
				/>
			) : null}

			{showing("day") && dayLabel ? (
				<Line
					part="day"
					label={dayLabel}
					value={shownDay && !problem ? shortDate(shownDay) : null}
					under={shownDay ? weekdayUnder(dayLabel, shownDay, copy) : null}
					missing={problem ? problemText(problem, today, copy) : null}
					action={open ? undefined : { text: copy.otherDay, onTap: openWith("day") }}
				/>
			) : null}
			{open === "day" ? (
				<DayChoices days={days} chosen={shownDay} today={today} copy={copy} onPick={changeDay} />
			) : null}

			{showing("time") && (choice || missing) ? (
				<TimeLine
					label={said.time ?? copy.at}
					value={choice ? choice.time : taken ? <s>{taken.time}</s> : null}
					under={why}
					missing={missing}
				/>
			) : null}
			{choice && open === null ? (
				<div className={styles.others}>
					{others.length > 0 ? <span>{copy.or}</span> : null}
					<TimeChoices times={others} onPick={pickTime(choice.day)} />
					<button type="button" onClick={openWith("time", choice.day)}>
						{copy.allTimes}
					</button>
				</div>
			) : null}
			{open === "time" && choice ? (
				<TimeChoices times={days[0]?.times ?? times} chosen={choice.time} onPick={pickTime(choice.day)} />
			) : null}

			{choice || open ? null : <Nearest days={found.days} today={today} copy={copy} onPick={pick} />}
		</section>
	);
}
