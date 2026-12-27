import { useState } from "react";
import type { BookingLine } from "../mcp/results.ts";
import type { LocalDay } from "../shop/types.ts";
import styles from "./booked.module.css";
import { type Copy, dayName, shortDate, weekdayIn } from "./copy.ts";
import { Line, Price } from "./line.tsx";
import type { Said } from "./offer.ts";

interface Props {
	booking: BookingLine;
	/** The words it was asked for with, when it was made just now. */
	said: Said;
	today: LocalDay;
	copy: Copy;
	saving: boolean;
	trouble: string | null;
	onCancel: () => void;
}

/** The customer's booking: the same three lines, cut short. */
export function Booked({ booking, said, today, copy, saving, trouble, onCancel }: Props) {
	const [sure, setSure] = useState(false);
	const names = booking.services.map(({ name }) => name).join(" + ");
	const day = said.day ?? dayName(booking.day, today, copy);
	const weekday = weekdayIn(booking.day, copy);
	return (
		<>
			<section className={styles.board}>
				<Line
					part="service"
					label={said.service ?? names}
					value={<Price shekels={booking.total} />}
					under={said.service ? `${names}. ${copy.payThere}.` : copy.payThere}
				/>
				<Line
					part="day"
					label={day}
					value={shortDate(booking.day)}
					under={day === weekday ? null : weekday}
				/>
				<Line part="time" label={copy.yours} value={booking.time} />
			</section>
			<div className={styles.cancel} role="status">
				{trouble ? <p>{trouble}</p> : null}
				{sure ? (
					<p>
						{copy.cancelSure}
						<button type="button" disabled={saving} onClick={onCancel}>
							{copy.cancelYes}
						</button>
						<button type="button" onClick={() => setSure(false)}>
							{copy.cancelNo}
						</button>
					</p>
				) : (
					<p>
						<button type="button" onClick={() => setSure(true)}>
							{copy.cancel}
						</button>
					</p>
				)}
			</div>
		</>
	);
}
