import type { ChatTurn, ToolActivity } from "@tensorpass/aiconnect-react";
import type { FoundTimes } from "../mcp/results.ts";
import type { ClockTime, LocalDay } from "../shop/types.ts";
import { cut, keptFor, type Part, type Word } from "./heard.ts";
import { readAnswer, readSearch, type Search } from "./shop-tools.ts";

export interface Choice {
	day: LocalDay;
	time: ClockTime;
}

/** The customer's own words for each line. A line they said nothing about has none. */
export type Said = Partial<Record<Part, string>>;

/** What the page puts in front of the customer: a search, what it found and the time picked from it. */
export interface Offer {
	search: Search;
	found: FoundTimes;
	said: Said;
	choice: Choice | null;
}

export interface Reading {
	/** The customer's sentence, with what each word settled. */
	words: Word[] | null;
	offer: Offer;
}

/** The first time that fits. Nearest times that do not fit are never picked for the customer. */
export function firstChoice(found: FoundTimes): Choice | null {
	const day = found.fits ? found.days[0] : undefined;
	const time = day?.times[0];
	return day && time ? { day: day.day, time } : null;
}

/** The offer once the customer picked a time, without the words of theirs it no longer keeps to. */
export function picked(offer: Offer, choice: Choice): Offer {
	const { days, from = "00:00", to = "24:00" } = offer.search;
	const { service, day, time } = offer.said;
	return {
		...offer,
		choice,
		said: {
			...(service && { service }),
			...(day && days?.includes(choice.day) && { day }),
			...(time && from <= choice.time && choice.time < to && { time }),
		},
	};
}

function lastCall(turn: ChatTurn, name: string): ToolActivity | undefined {
	return turn.tools.findLast(({ call }) => call.name === name);
}

/** What the model made of the customer's sentence, once a search of its came back. */
export function readingOf(turn: ChatTurn, sentence: string): Reading | null {
	const activity = turn.tools.findLast(({ call, result }) => call.name === "find_times" && result !== null);
	const found = readAnswer(activity?.result);
	if (!activity || found?.kind !== "times") return null;
	const { search, heard } = readSearch(activity.call.arguments);
	const words = cut(sentence, heard);
	const said: Said = {};
	for (const part of ["service", "day", "time"] as const) {
		const mine = words && keptFor(words, part);
		if (mine) said[part] = mine;
	}
	return { words, offer: { search, found, said, choice: firstChoice(found) } };
}

/** The booking the model asked for, while it waits for the customer's yes. */
export function askedToBook(turn: ChatTurn): { choice: Choice; decide: (yes: boolean) => void } | null {
	const activity = lastCall(turn, "book_time");
	const { decide } = activity ?? {};
	if (!activity || !decide || activity.approval?.status !== "pending") return null;
	const { day, time } = activity.call.arguments as unknown as Choice;
	return { choice: { day, time }, decide: (yes) => decide(yes ? "approve" : "decline") };
}

/** How the booking the model asked for ended, if it asked for one. */
export function bookedByModel(turn: ChatTurn) {
	const answer = readAnswer(lastCall(turn, "book_time")?.result);
	return answer?.kind === "booked" || answer?.kind === "refused" ? answer : null;
}
