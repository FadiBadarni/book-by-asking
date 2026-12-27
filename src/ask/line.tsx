import type { ReactNode } from "react";
import type { Part } from "./heard.ts";
import styles from "./line.module.css";
import { Stretched } from "./stretched.tsx";

interface Props {
	/** The customer's own words, or the page's where they said nothing. */
	label: string;
	/** What the words reach. Nothing when the shop has nothing for them. */
	value?: ReactNode;
	/** What it means in the shop's words. */
	under?: string | null;
	/** Why there is nothing to reach. */
	missing?: string | null;
}

interface LineProps extends Props {
	part: Exclude<Part, "time">;
	action?: { text: string; onTap: () => void };
}

/** One settled thing: words that stretch until they reach their value, as on a barber's price board. */
export function Line({ part, label, value, under, missing, action }: LineProps) {
	return (
		<div className={styles.line} data-part={part} dir="auto">
			<Stretched text={label}>{value ? <bdi className={styles.value}>{value}</bdi> : null}</Stretched>
			{under || missing || action ? (
				<p className={styles.under}>
					{missing ? <strong>{missing}</strong> : <span>{under}</span>}
					{action ? (
						<button type="button" onClick={action.onTap}>
							{action.text}
						</button>
					) : null}
				</p>
			) : null}
		</div>
	);
}

/**
 * The words about the hour, and under the end they reach, the time: the largest figures on the page,
 * with the reason for it beside them. Both move with the stroke, so when the words are cut short the
 * time comes back to them.
 */
export function TimeLine({ label, value, under, missing }: Props) {
	return (
		<div className={styles.line} data-part="time" dir="auto">
			<Stretched text={label} />
			<p className={styles.under}>
				{value ? <i className={styles.carry} /> : null}
				{missing ? <strong>{missing}</strong> : under ? <span>{under}</span> : null}
				{value ? <bdi className={styles.time}>{value}</bdi> : null}
			</p>
		</div>
	);
}

/**
 * A price with its shekel sign, which the shop's typeface lacks: drawn here with the same flat
 * strokes, small and level with the top of the figures.
 */
export function Price({ shekels }: { shekels: number }) {
	return (
		<>
			<svg className={styles.shekel} viewBox="0 0 110 74" aria-hidden="true">
				<path d="M7 74V7H69V50M41 24V67H103V0" />
			</svg>
			{shekels}
			<span className="sr-only">₪</span>
		</>
	);
}
