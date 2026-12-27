/** Letters that join the letter after them. */
const JOINS_ON = new Set("بتثجحخسشصضطظعغفقكلمنهيئ");
/** Letters that join only the letter before them. */
const JOINS_BACK = new Set("اأإآدذرزوؤةى");
const ALEFS = new Set("اأإآ");
/** The teeth of these letters carry a long stroke best. */
const BEST_AFTER = new Set("سشصض");

const MARK = /\p{M}/u;

/**
 * Where a line of Arabic may stretch along its baseline, as the index the stroke goes in at: inside
 * its last word that has a joined pair of letters, after a toothed letter when there is one, and
 * otherwise as late as it can. A lam and alef are one shape and never parted. Null when no word joins.
 */
export function stretchPoint(line: string): number | null {
	let end = line.length;
	while (end > 0) {
		const start = line.lastIndexOf(" ", end - 1) + 1;
		let best: number | null = null;
		let toothed = false;
		for (let i = start; i < end; i++) {
			const letter = line[i] ?? "";
			if (!JOINS_ON.has(letter)) continue;
			let next = i + 1;
			while (next < end && MARK.test(line[next] ?? "")) next++;
			const after = line[next] ?? "";
			if (next >= end || !(JOINS_ON.has(after) || JOINS_BACK.has(after))) continue;
			if (letter === "ل" && ALEFS.has(after)) continue;
			if (toothed && !BEST_AFTER.has(letter)) continue;
			toothed = BEST_AFTER.has(letter);
			best = next;
		}
		if (best !== null) return best;
		end = start - 1;
	}
	return null;
}
