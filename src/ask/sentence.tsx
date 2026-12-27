import { Fragment } from "react";
import type { Word } from "./heard.ts";
import styles from "./sentence.module.css";

/** Past this many letters a sentence is set smaller, here and in the field it was written in. */
export const LONG = 120;

interface Props {
	text: string;
	words: Word[] | null;
	swept: boolean;
	onSwept: () => void;
}

/**
 * The customer's sentence as they wrote it, word by word, so the words that settle nothing can be
 * cut. When `swept`, those are all that is left, and they sink through the floor.
 */
export function Sentence({ text, words, swept, onSwept }: Props) {
	const shown = words ?? text.split(/\s+/u).map((word) => ({ text: word, parts: [] }));
	return (
		<p
			className={styles.sentence}
			data-moves="sentence"
			data-long={text.length > LONG}
			dir="auto"
			data-swept={swept}
			aria-hidden={swept}
			onAnimationEnd={onSwept}
		>
			{shown.map(({ text: word, parts }, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: a sentence never reorders its words.
				<Fragment key={i}>
					<span data-word data-kept={parts.length > 0}>
						{word}
					</span>{" "}
				</Fragment>
			))}
		</p>
	);
}
