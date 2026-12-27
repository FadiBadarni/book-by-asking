import type { Part, Word } from "./heard.ts";

export interface Landing {
	box: DOMRect;
	/** The size of the line's lettering over the size of the sentence's. */
	scale: number;
}

const sizeOf = (element: Element) => Number.parseFloat(getComputedStyle(element).fontSize);

/**
 * Where each kept word of the sentence goes: the same word in the line it settled, before that line
 * stretches. A word that settled two things goes to the first.
 */
export function landingsIn(stage: HTMLElement, words: readonly Word[]): (Landing | null)[] {
	const sentence = stage.querySelector("[data-word]");
	const parts: Part[] = ["service", "day", "time"];
	const lines = new Map(
		parts.map((part) => [part, [...stage.querySelectorAll(`[data-part="${part}"] [data-w]`)]] as const),
	);
	const taken = new Map<Part, number>();
	return words.map(({ parts: settled }) => {
		let landing: Landing | null = null;
		// Every line that quotes the word counts it, so the words after it still find their own place.
		for (const part of settled) {
			const place = taken.get(part) ?? 0;
			taken.set(part, place + 1);
			const target = lines.get(part)?.[place];
			if (landing || !target || !sentence) continue;
			landing = { box: target.getBoundingClientRect(), scale: sizeOf(target) / sizeOf(sentence) };
		}
		return landing;
	});
}
