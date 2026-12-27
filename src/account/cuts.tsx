import type { CSSProperties } from "react";
import type { Part } from "../ask/heard.ts";
import type { Language } from "../ask/language.ts";
import type { Offer } from "../ask/offer.ts";
import type { ShopFacts } from "../shop/types.ts";
import styles from "./cuts.module.css";
import { daysInWords, hoursInWords, servicesInWords } from "./english.ts";
import type { Beat } from "./hair-scene.ts";

interface Props {
	offer: Offer;
	beats: readonly Beat[];
	/** How many free times there were before anything was said. */
	all: number;
	facts: ShopFacts;
	language: Language;
}

const longEnough = (left: number, all: number) =>
	`${left === all ? `all ${all}` : `${left || "none"} of ${all}`} free times ${left === 1 ? "is" : "are"} long enough`;

/** The customer's own words, what the AI made of them, and how many free times each thing leaves. */
export function Cuts({ offer: { search, said }, beats, all, facts, language }: Props) {
	const meaning: Record<Part, string | null> = {
		service: servicesInWords(search.services, facts),
		day: search.days ? daysInWords(search.days) : null,
		time: hoursInWords(search),
	};
	return (
		<ol className={styles.cuts}>
			{beats.map(({ part, at, left }, i) => (
				<li key={part} style={{ "--at": `${at}ms` } as CSSProperties}>
					<p className={styles.words}>
						{said[part] ? (
							<bdi lang={language}>{said[part]}</bdi>
						) : (
							<span className={styles.unsaid}>not said</span>
						)}
					</p>
					<p className={styles.meaning}>{meaning[part]}</p>
					<p className={styles.left}>{i === 0 ? longEnough(left, all) : `${left || "none"} left`}</p>
				</li>
			))}
		</ol>
	);
}
