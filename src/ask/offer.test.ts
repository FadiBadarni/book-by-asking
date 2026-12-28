import assert from "node:assert/strict";
import test from "node:test";
import type { ChatTurn, ToolActivity } from "@tensorpass/aiconnect-react";
import type { FoundTimes } from "../mcp/results.ts";
import { askedToBook, bookedByModel, isBooking, offerOf, picked, readingOf, without } from "./offer.ts";

const FOUND: FoundTimes = {
	kind: "times",
	services: [{ id: "cut", name: "Cut", price: 75 }],
	total: 75,
	fits: true,
	best: { day: "2027-01-05", weekday: "Tuesday", time: "17:20" },
	days: [{ day: "2027-01-05", weekday: "Tuesday", times: ["16:20", "17:20", "17:40"], more: 0 }],
	problems: [],
};

function called(
	name: string,
	args: object,
	answer: object | null,
	more: Partial<ToolActivity> = {},
): ToolActivity {
	const call = { id: `${name}-1`, name, arguments: args as Record<string, unknown> };
	return { call, result: answer && JSON.stringify(answer), ...more };
}

const turnOf = (question: string, ...tools: ToolActivity[]): ChatTurn => ({ question, answer: "", tools });

test("a search is read with the customer's own words and the shop's best time", () => {
	const search = { services: ["cut"], days: ["2027-01-05"], near: "17:00" };
	const args = { ...search, heard: { day: ["Tuesday"], time: ["at five"] } };
	const reading = readingOf(turnOf("", called("find_times", args, FOUND)), "hi, a cut on Tuesday at five");
	assert.deepEqual(reading?.offer.said, { day: "Tuesday", time: "at five" });
	assert.deepEqual(reading?.offer.choice, { day: "2027-01-05", time: "17:20" });
	assert.deepEqual(reading?.offer.search, search);
});

test("a day the model wrote with its weekday is searched by its date", () => {
	const args = { services: ["cut"], days: ["Tuesday 2027-01-05"], heard: { day: ["Tuesday"] } };
	const reading = readingOf(turnOf("", called("find_times", args, FOUND)), "a cut on Tuesday");
	assert.deepEqual(reading?.offer.search.days, ["2027-01-05"]);
});

test("words can come from an earlier sentence, before the model asked back", () => {
	const args = { services: ["cut"], heard: { service: ["the boys", "two"] } };
	const reading = readingOf(turnOf("two", called("find_times", args, FOUND)), "me and the boys two");
	assert.equal(reading?.offer.said.service, "the boys two");
});

test("there is no reading before the shop answered, nor from a refusal", () => {
	assert.equal(readingOf(turnOf("a cut", called("find_times", { services: ["cut"] }, null)), "a cut"), null);
	const refused = { kind: "refused", reason: "unavailable" };
	assert.equal(
		readingOf(turnOf("a cut", called("find_times", { services: ["cut"] }, refused)), "a cut"),
		null,
	);
	assert.equal(readingOf(turnOf("a cut"), "a cut"), null);
});

test("a time that does not fit is never chosen for the customer", () => {
	assert.equal(offerOf({ services: ["cut"] }, { ...FOUND, fits: false, best: null }, {}).choice, null);
});

test("a time somebody else took leaves the nearest ones and no choice", () => {
	const offer = offerOf({ services: ["cut"], near: "17:00" }, FOUND, { time: "at five" });
	const taken = { day: "2027-01-05", time: "17:20" };
	const nearest = [{ day: "2027-01-05", weekday: "Tuesday", times: ["17:40"], more: 0 }];
	const left = without(offer, taken, nearest);
	assert.deepEqual(
		[left.choice, left.taken, left.found.fits, left.found.days],
		[null, taken, false, nearest],
	);
	assert.equal(picked(left, { day: "2027-01-05", time: "17:40" }).taken, undefined);
});

test("a picked time drops the words it no longer keeps to", () => {
	const offer = {
		search: { services: ["cut"], days: ["2027-01-05"], from: "17:00" },
		found: FOUND,
		said: { service: "a cut", day: "Tuesday", time: "at five" },
		choice: null,
	};
	const said = (day: string, time: string) => picked(offer, { day, time }).said;
	assert.deepEqual(said("2027-01-05", "17:40"), { service: "a cut", day: "Tuesday", time: "at five" });
	assert.deepEqual(said("2027-01-05", "15:20"), { service: "a cut", day: "Tuesday" });
	assert.deepEqual(said("2027-01-06", "17:40"), { service: "a cut", time: "at five" });
});

test("a booking the model asks for waits for the customer's yes", () => {
	const answers: unknown[] = [];
	const wanted = { services: ["cut"], day: "2027-01-05", time: "17:20" };
	const waiting = called("book_time", wanted, null, {
		approval: { status: "pending" },
		decide: (answer) => answers.push(answer),
	});
	const asked = askedToBook(turnOf("book it", waiting));
	assert.deepEqual(asked?.choice, { day: "2027-01-05", time: "17:20" });
	asked?.decide(true);
	asked?.decide(false);
	assert.deepEqual(answers, ["approve", "decline"]);
	assert.equal(isBooking(turnOf("book it", waiting)), false);
	assert.equal(isBooking(turnOf("book it", { ...waiting, approval: { status: "approved" } })), true);
	assert.equal(askedToBook(turnOf("book it", called("book_time", wanted, null))), null);
});

test("how the model's booking ended is read from the shop's answer alone", () => {
	const booking = { ...FOUND, day: "2027-01-05", weekday: "Tuesday", time: "17:20" };
	assert.equal(
		bookedByModel(turnOf("", called("book_time", {}, { kind: "booked", booking })))?.kind,
		"booked",
	);
	const refusal = { kind: "refused", reason: "slot_unavailable" };
	assert.equal(bookedByModel(turnOf("", called("book_time", {}, refusal)))?.kind, "refused");
	const words: ToolActivity = { ...called("book_time", {}, null), result: "Booked!" };
	assert.equal(bookedByModel(turnOf("", words)), null);
});
