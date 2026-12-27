/** Letters that join the letter after them. */
const JOINS_ON = new Set("بتثجحخسشصضطظعغفقكلمنهيئ");
/** Letters that join only the letter before them. */
const JOINS_BACK = new Set("اأإآدذرزوؤةى");
const ALEFS = new Set("اأإآ");
/** The teeth of these letters carry a long stroke best. */
const BEST_AFTER = new Set("سشصض");
/** The Hebrew letters scribes widen to fill a line, among those whose strokes are flat in the page's typeface. */
const WIDENS = new Set("הםחרתד");

const MARK = /\p{M}/u;

/** How one word reaches further than its letters. */
export type Stretch =
	/** Arabic: a stroke between two joined letters. */
	| { kind: "join"; before: string; after: string }
	/** Hebrew: one letter drawn wide. */
	| { kind: "wide"; before: string; letter: string; after: string }
	/** Neither: a stroke follows the word. */
	| { kind: "after"; before: string };

export interface StretchedLine {
	/** The words before the one that stretches. */
	lead: string[];
	word: Stretch;
	/** The words after it. */
	trail: string[];
}

/** The latest joined pair of a word, after a toothed letter when there is one. */
function joinIn(word: string): number | null {
	let best: number | null = null;
	let toothed = false;
	for (let i = 0; i < word.length; i++) {
		const letter = word[i] ?? "";
		if (!JOINS_ON.has(letter)) continue;
		let next = i + 1;
		while (MARK.test(word[next] ?? "")) next++;
		const after = word[next] ?? "";
		if (!(JOINS_ON.has(after) || JOINS_BACK.has(after))) continue;
		// A lam and its alef are one shape.
		if (letter === "ل" && ALEFS.has(after)) continue;
		if (toothed && !BEST_AFTER.has(letter)) continue;
		toothed = BEST_AFTER.has(letter);
		best = next;
	}
	return best;
}

function stretchIn(word: string): Stretch | null {
	const join = joinIn(word);
	if (join !== null) return { kind: "join", before: word.slice(0, join), after: word.slice(join) };
	const wide = [...word].findLastIndex((letter) => WIDENS.has(letter));
	if (wide < 0) return null;
	return { kind: "wide", before: word.slice(0, wide), letter: word[wide] ?? "", after: word.slice(wide + 1) };
}

const wordsOf = (line: string) => line.split(/\s+/u).filter(Boolean);

/** A line whose stroke follows its last word, as on a printed price list. */
export function leaderOf(line: string): StretchedLine {
	const words = wordsOf(line);
	return { lead: words.slice(0, -1), word: { kind: "after", before: words.at(-1) ?? "" }, trail: [] };
}

/** Where a line stretches: inside its last word that has a letter able to carry it. */
export function stretchOf(line: string): StretchedLine {
	const words = wordsOf(line);
	for (let i = words.length - 1; i >= 0; i--) {
		const word = stretchIn(words[i] ?? "");
		if (word) return { lead: words.slice(0, i), word, trail: words.slice(i + 1) };
	}
	return leaderOf(line);
}
