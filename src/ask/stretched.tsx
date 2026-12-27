import type { CSSProperties, ReactNode } from "react";
import { leaderOf, type Stretch, stretchOf } from "./stretch.ts";
import styles from "./stretched.module.css";

/** Joins a letter to a stroke drawn beside it, where the two are separate boxes. */
const JOINER = "\u200d";

/**
 * Miriam Libre Bold's flat letters in em: how wide each is, how much of it lies left of the cut, and
 * whether a second flat stroke runs along the baseline.
 */
const WIDE: Record<string, { width: number; left: number; closed?: true }> = {
	ם: { width: 0.638, left: 0.319, closed: true },
	ה: { width: 0.618, left: 0.309 },
	ח: { width: 0.645, left: 0.322 },
	ת: { width: 0.672, left: 0.336 },
	ר: { width: 0.527, left: 0.237 },
	ד: { width: 0.548, left: 0.219 },
};

const em = (width: number): CSSProperties => ({ width: `${width}em` });

function Drawn({ word }: { word: Stretch }) {
	if (word.kind === "wide") {
		const { width, left, closed } = WIDE[word.letter] ?? { width: 0, left: 0 };
		return (
			<>
				<span>{word.before}</span>
				<span className={styles.right} style={em(width - left)}>
					{word.letter}
				</span>
				<i className={closed ? styles.both : styles.top} />
				<span className={styles.left} style={em(left)}>
					{word.letter}
				</span>
				<span>{word.after}</span>
			</>
		);
	}
	if (word.kind === "after") {
		return (
			<>
				<span>{word.before}</span>
				<i className={styles.after} />
			</>
		);
	}
	return (
		<>
			<span>{word.before + JOINER}</span>
			<i className={styles.join} />
			<span>{JOINER + word.after}</span>
		</>
	);
}

interface Props {
	text: string;
	/** What the line reaches. */
	children?: ReactNode;
	/**
	 * Whether a Hebrew letter is drawn wide to fill the row, as scribes did. It suits the page's own few
	 * large words. In a customer's sentence a widened letter is hard to read, so a stroke follows the words.
	 */
	widens?: boolean;
}

/**
 * A line of lettering that reaches across its row, up to the value it is given. Words that do not
 * fit beside the last one stand in rows above it. Screen readers get the plain line.
 */
export function Stretched({ text, children, widens = false }: Props) {
	const stretched = stretchOf(text);
	const { lead, word, trail } = stretched.word.kind === "wide" && !widens ? leaderOf(text) : stretched;
	const plain = (each: string, i: number) => (
		<span key={i} data-w aria-hidden="true">
			{each}
		</span>
	);
	return (
		<span className={styles.row}>
			<span className="sr-only">{text}</span>
			{lead.map(plain)}
			<span className={styles.reach}>
				<span data-w aria-hidden="true" className={styles.drawn}>
					<Drawn word={word} />
				</span>
				{trail.map(plain)}
				{children}
			</span>
		</span>
	);
}
