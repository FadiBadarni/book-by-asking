/** What a customer's words can settle. */
export type Part = "service" | "day" | "time";

/**
 * The customer's own words that led the model to each choice, as it quoted them. What is said about one
 * thing often stands in two places: "a cut today, for my two boys too".
 */
export type Heard = Partial<Record<Part, string[]>>;

/** One word as written, and what it settled. A word that settled nothing is cut. */
export interface Word {
	text: string;
	parts: Part[];
}

const PARTS: readonly Part[] = ["service", "day", "time"];

/** Letters alone: no case, vowel marks, stretching stroke or punctuation. */
function bare(word: string): string {
	return word
		.normalize("NFKD")
		.replace(/[\p{M}\u0640]/gu, "")
		.replace(/[^\p{L}\p{N}:]/gu, "")
		.toLowerCase();
}

function wordsOf(text: string): string[] {
	return text.split(/\s+/u).filter(Boolean);
}

/** Where `quote` stands in `words`, as [first, end), or null when the customer never wrote it. */
function find(words: readonly string[], quote: string): [number, number] | null {
	const wanted = wordsOf(quote).map(bare).filter(Boolean);
	const last = wanted.length - 1;
	if (last < 0) return null;
	for (let at = 0; at + last < words.length; at++) {
		// The outer edges may be glued to a neighbour, as «عالخمسة» holds «الخمسة».
		const fits = wanted.every((want, i) => {
			const word = words[at + i] ?? "";
			if (word === want) return true;
			if (i === 0 && i === last) return want.length > 1 && word.includes(want);
			if (i === 0) return want.length > 1 && word.endsWith(want);
			return i === last && want.length > 1 && word.startsWith(want);
		});
		if (fits) return [at, at + wanted.length];
	}
	return null;
}

/**
 * The sentence word by word, each with what it settled. A quote the customer never wrote is ignored,
 * so the page never shows words as understood on the model's word alone. Null when no quote stands.
 */
export function cut(sentence: string, heard: Heard): Word[] | null {
	const words: Word[] = wordsOf(sentence).map((text) => ({ text, parts: [] }));
	const plain = words.map(({ text }) => bare(text));
	let kept = false;
	for (const part of PARTS) {
		for (const quote of heard[part] ?? []) {
			const place = find(plain, quote);
			if (!place) continue;
			kept = true;
			for (const word of words.slice(...place)) if (!word.parts.includes(part)) word.parts.push(part);
		}
	}
	return kept ? words : null;
}

/** The words that settled `part`, without the punctuation around them, or null. */
export function keptFor(words: readonly Word[], part: Part): string | null {
	const kept = words.filter(({ parts }) => parts.includes(part)).map(({ text }) => text);
	return kept.length ? kept.join(" ").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}\p{M}]+$/gu, "") : null;
}
