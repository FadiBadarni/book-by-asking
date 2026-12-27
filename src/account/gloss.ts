import type { Part, Word } from "../ask/heard.ts";

/** Words that stand side by side and settled the same things. */
export interface Group {
	text: string;
	/** What the words settled. Nothing for a word that was cut. */
	parts: Part[];
	/** The parts whose meaning is written under this group. */
	explains: Part[];
}

/**
 * The customer's sentence in groups, for their meaning to be written under them. A thing they said in
 * two places is explained once, under the longer one. Words that settled nothing stand alone, so a
 * long sentence can break between them.
 */
export function groupsOf(words: readonly Word[]): Group[] {
	const groups: Group[] = [];
	for (const { text, parts } of words) {
		const last = groups.at(-1);
		if (last && parts.length > 0 && last.parts.join() === parts.join()) last.text += ` ${text}`;
		else groups.push({ text, parts, explains: [] });
	}
	for (const part of ["service", "day", "time"] as const) {
		const saying = groups.filter(({ parts }) => parts.includes(part));
		const longest = saying.reduce<Group | null>(
			(best, group) => (best && best.text.length >= group.text.length ? best : group),
			null,
		);
		longest?.explains.push(part);
	}
	return groups;
}
