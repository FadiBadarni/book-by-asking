import { useState } from "react";
import type { DayTimes } from "../mcp/results.ts";
import { minutesOf } from "../shop/dates.ts";
import type { ClockTime, LocalDay, ShopFacts } from "../shop/types.ts";
import styles from "./board.module.css";
import { DayChoices, Nearest, ServiceChoices, TimeChoices } from "./choices.tsx";
import { type Copy, dayName, problemText, shortDate, weekdayIn } from "./copy.ts";
import type { Part } from "./heard.ts";
import { Line, Price } from "./line.tsx";
import type { Offer } from "./offer.ts";
import type { BookingState } from "./use-booking.ts";

interface Props {
	facts: ShopFacts;
	today: LocalDay;
	copy: Copy;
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
export function Board({ facts, today, copy, offer, booking, settled, open, onOpen }: Props) {
	const { search, found, said } = offer;
	const { choice, find, choose, pick } = booking;
	const [days, setDays] = useState<DayTimes[]>([]);

	const names = found.services.map(({ name }) => name).join(" + ");
	const shownDay = choice?.day ?? search.days?.[0] ?? null;
	const dayLabel = said.day ?? (shownDay ? dayName(shownDay, today, copy) : null);
	const times = found.days.find(({ day }) => day === choice?.day)?.times ?? [];
	const others = choice ? closest(times, choice.time) : [];
	const problem = found.problems[0];

	const toggle = (part: Part, load?: () => Promise<boolean>) => async () => {
		if (open === part) onOpen(null);
		else if (!load || (await load())) onOpen(part);
	};

	/** The days with a free time for these services, or the whole of one day. */
	const load = (wanted?: LocalDay) => async () => {
		const free = await find({ services: search.services, ...(wanted && { days: [wanted] }) });
		if (free) setDays(free.days);
		return free !== null;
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
					action={{
						text: open ? copy.done : copy.otherService,
						open: open === "service",
						onTap: toggle("service"),
					}}
				/>
			) : null}
			{open === "service" ? (
				<ServiceChoices
					services={facts.services}
					chosen={search.services}
					most={facts.maxServices}
					onChange={changeServices}
				/>
			) : null}

			{showing("day") && dayLabel ? (
				<Line
					part="day"
					label={dayLabel}
					value={choice ? shortDate(choice.day) : null}
					under={
						problem && !choice
							? problemText(problem, today, copy)
							: shownDay && dayLabel !== weekdayIn(shownDay, copy)
								? weekdayIn(shownDay, copy)
								: null
					}
					action={{
						text: open ? copy.back : copy.otherDay,
						open: open === "day",
						onTap: toggle("day", load()),
					}}
				/>
			) : null}
			{open === "day" ? (
				<DayChoices days={days} chosen={shownDay} today={today} copy={copy} onPick={changeDay} />
			) : null}

			{showing("time") && (choice || said.time) ? (
				<Line
					part="time"
					label={said.time ?? copy.at}
					value={choice?.time}
					action={open ? { text: copy.back, open: true, onTap: () => onOpen(null) } : undefined}
				/>
			) : null}
			{choice && open === null ? (
				<div className={styles.others}>
					{others.length > 0 ? <span>{copy.or}</span> : null}
					<TimeChoices times={others} onPick={pickTime(choice.day)} />
					<button type="button" onClick={toggle("time", load(choice.day))}>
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
