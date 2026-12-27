import type { Part, Word } from "../ask/heard.ts";
import type { Language } from "../ask/language.ts";
import type { Search } from "../ask/shop-tools.ts";
import type { ShopFacts } from "../shop/types.ts";
import { daysInWords, hoursInWords, servicesInWords } from "./english.ts";
import { groupsOf } from "./gloss.ts";
import styles from "./glossed.module.css";

interface Props {
	sentence: string;
	/** What each word settled. Null while nobody has read it, or when nothing in it was quoted. */
	words: Word[] | null;
	search: Search | null;
	facts: ShopFacts;
	language: Language;
}

/** The customer's sentence with its meaning written under the words that carry it. */
export function Glossed({ sentence, words, search, facts, language }: Props) {
	const meaning: Record<Part, string | null> = {
		service: search && servicesInWords(search.services, facts),
		day: search?.days ? daysInWords(search.days) : null,
		time: search && hoursInWords(search),
	};
	return (
		<p className={styles.sentence} dir="auto" lang={language}>
			{words && search
				? groupsOf(words).map(({ text, parts, explains }, i) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: a sentence never reorders its words.
						<span key={i} className={styles.group} data-kept={parts.length > 0}>
							<span className={styles.words}>{text}</span>
							{explains.length > 0 ? (
								<span className={styles.meaning} lang="en">
									<bdi dir="ltr">
										{explains
											.map((part) => meaning[part])
											.filter(Boolean)
											.join(", ")}
									</bdi>
								</span>
							) : null}
						</span>
					))
				: sentence}
		</p>
	);
}
