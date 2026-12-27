import type { DayTimes } from "../mcp/results.ts";
import type { ClockTime, LocalDay, Service } from "../shop/types.ts";
import styles from "./choices.module.css";
import { type Copy, dayName, shortDate } from "./copy.ts";
import { type Language, serviceName } from "./language.ts";
import { Price } from "./line.tsx";
import type { Choice } from "./offer.ts";
import { Stretched } from "./stretched.tsx";

interface ServicesProps {
	services: readonly Service[];
	language: Language;
	chosen: readonly string[];
	most: number;
	onChange: (ids: string[]) => void;
}

/** The shop's price list. A chosen service reaches its price; up to `most` are done back to back. */
export function ServiceChoices({ services, language, chosen, most, onChange }: ServicesProps) {
	const toggle = (id: string) => {
		if (!chosen.includes(id)) return onChange([...chosen, id].slice(-most));
		if (chosen.length > 1) onChange(chosen.filter((each) => each !== id));
	};
	return (
		<ul className={styles.rows}>
			{services.map((service) => (
				<li key={service.id}>
					<button type="button" aria-pressed={chosen.includes(service.id)} onClick={() => toggle(service.id)}>
						<Stretched text={serviceName(service, language)}>
							<bdi className={styles.value}>
								<Price shekels={service.price} />
							</bdi>
						</Stretched>
					</button>
				</li>
			))}
		</ul>
	);
}

interface DaysProps {
	days: readonly DayTimes[];
	chosen: LocalDay | null;
	today: LocalDay;
	copy: Copy;
	onPick: (day: LocalDay) => void;
}

export function DayChoices({ days, chosen, today, copy, onPick }: DaysProps) {
	return (
		<ul className={styles.rows}>
			{days.map(({ day }) => (
				<li key={day}>
					<button type="button" aria-pressed={day === chosen} onClick={() => onPick(day)}>
						<Stretched text={dayName(day, today, copy)}>
							<bdi className={styles.value}>{shortDate(day)}</bdi>
						</Stretched>
					</button>
				</li>
			))}
		</ul>
	);
}

interface TimesProps {
	times: readonly ClockTime[];
	chosen?: ClockTime | null;
	onPick: (time: ClockTime) => void;
}

export function TimeChoices({ times, chosen, onPick }: TimesProps) {
	return (
		<ul className={styles.times}>
			{times.map((time) => (
				<li key={time}>
					<button type="button" aria-pressed={time === chosen} onClick={() => onPick(time)}>
						{time}
					</button>
				</li>
			))}
		</ul>
	);
}

interface NearestProps {
	days: readonly DayTimes[];
	today: LocalDay;
	copy: Copy;
	onPick: (choice: Choice) => void;
}

/** The free times closest to a wish the shop has nothing for, day by day. */
export function Nearest({ days, today, copy, onPick }: NearestProps) {
	if (days.length === 0) return <p className={styles.nothing}>{copy.nothing}</p>;
	return (
		<section className={styles.nearest}>
			<h2>{copy.nearest}</h2>
			{days.map(({ day, times }) => (
				<div key={day}>
					<h3>
						{dayName(day, today, copy)} <bdi>{shortDate(day)}</bdi>
					</h3>
					<TimeChoices times={times} onPick={(time) => onPick({ day, time })} />
				</div>
			))}
		</section>
	);
}
