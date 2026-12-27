import type { ChatTurn, ToolActivity } from "@tensorpass/aiconnect-react";
import { fitsHours } from "../mcp/hours.ts";
import type { DayTimes, FoundTimes } from "../mcp/results.ts";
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
	/** The time somebody else took while the customer was deciding. */
	taken?: Choice;
}

export interface Reading {
	/** The customer's sentence, with what each word settled. */
	words: Word[] | null;
	offer: Offer;
}

export const sameTime = (a: Choice | null, b: Choice | null) => a?.day === b?.day && a?.time === b?.time;

/** An offer as the search left it: its best time is chosen, and nothing is when nothing fits. */
export function offerOf(search: Search, found: FoundTimes, said: Said): Offer {
	const { best } = found;
	return { search, found, said, choice: best && { day: best.day, time: best.time } };
}

/** The offer once somebody else took the chosen time, with the nearest ones in its place. */
export function without(offer: Offer, taken: Choice, nearest: DayTimes[]): Offer {
	return { ...offer, taken, choice: null, found: { ...offer.found, fits: false, best: null, days: nearest } };
}

/** The offer once the customer picked a time, without the words of theirs it no longer keeps to. */
export function picked(offer: Offer, choice: Choice): Offer {
	const { days } = offer.search;
	const { service, day, time } = offer.said;
	return {
		...offer,
		choice,
		taken: undefined,
		said: {
			...(service && { service }),
			...(day && days?.includes(choice.day) && { day }),
			...(time && fitsHours(offer.search, choice.time) && { time }),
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
	return { words, offer: offerOf(search, found, said) };
}

/** The booking the model asked for, while it waits for the customer's yes. */
export function askedToBook(turn: ChatTurn): { choice: Choice; decide: (yes: boolean) => void } | null {
	const activity = lastCall(turn, "book_time");
	const { decide } = activity ?? {};
	if (!activity || !decide || activity.approval?.status !== "pending") return null;
	const { day, time } = activity.call.arguments as unknown as Choice;
	return { choice: { day, time }, decide: (yes) => decide(yes ? "approve" : "decline") };
}

/** Whether the booking the model asked for has the customer's yes and is on its way to the shop. */
export function isBooking(turn: ChatTurn): boolean {
	const activity = lastCall(turn, "book_time");
	return activity?.result === null && activity.approval?.status !== "pending";
}

/** How the booking the model asked for ended, if it asked for one. */
export function bookedByModel(turn: ChatTurn) {
	const answer = readAnswer(lastCall(turn, "book_time")?.result);
	return answer?.kind === "booked" || answer?.kind === "refused" ? answer : null;
}
