import type { ReactNode } from "react";
import type { Part } from "./heard.ts";
import styles from "./line.module.css";
import { Stretched } from "./stretched.tsx";

interface Props {
	part: Part;
	/** The customer's own words, or the page's where they said nothing. */
	label: string;
	/** What the words reach. Nothing when the shop has nothing for them. */
	value?: ReactNode;
	/** What it means in the shop's words, or why there is nothing. */
	under?: string | null;
	action?: { text: string; open: boolean; onTap: () => void };
}

/** One settled thing: words that stretch until they reach their value, as on a barber's price board. */
export function Line({ part, label, value, under, action }: Props) {
	return (
		<div className={styles.line} data-part={part} dir="auto">
			<Stretched text={label}>{value ? <bdi className={styles.value}>{value}</bdi> : null}</Stretched>
			{under || action ? (
				<p className={styles.under}>
					<span>{under}</span>
					{action ? (
						<button type="button" aria-expanded={action.open} onClick={action.onTap}>
							{action.text}
						</button>
					) : null}
				</p>
			) : null}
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
