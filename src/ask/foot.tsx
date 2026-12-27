import type { ReactNode } from "react";
import styles from "./foot.module.css";
import { Stretched } from "./stretched.tsx";

interface Props {
	/** One short line above the button. */
	note?: ReactNode;
	/** Whether the note is news the customer has to read, not the usual line. */
	urgent?: boolean;
	/** The one next step. Without it the note stands alone. */
	bar?: { text: string; busy?: boolean; submit?: boolean; onTap?: () => void };
	rises?: boolean;
}

/** The foot of the page: a short line, and one red button that says what it does. */
export function Foot({ note, urgent = false, bar, rises = false }: Props) {
	return (
		<footer className={styles.foot} data-moves="foot" data-rises={rises}>
			{note ? (
				<p className={styles.note} data-urgent={urgent} role={urgent ? "alert" : undefined}>
					{note}
				</p>
			) : null}
			{bar ? (
				<button
					type={bar.submit ? "submit" : "button"}
					className={styles.bar}
					aria-disabled={bar.busy}
					data-waiting={bar.busy}
					onClick={bar.busy ? undefined : bar.onTap}
				>
					{bar.busy ? <Stretched text={bar.text} /> : bar.text}
				</button>
			) : null}
		</footer>
	);
}
