import assert from "node:assert/strict";
import { test } from "node:test";
import { type Offer, offerOf, picked, without } from "../ask/offer.ts";
import type { FoundTimes } from "../mcp/results.ts";
import { captionOf, type Seen } from "./captions.ts";

const DAY = "2026-12-29";
const around = { services: ["cut"], days: [DAY], near: "17:00" };

function found(times: string[], best: string | null, change: Partial<FoundTimes> = {}): FoundTimes {
	return {
		kind: "times",
		services: [{ id: "cut", name: "Cut", price: 80 }],
		total: 80,
		fits: best !== null,
		best: best === null ? null : { day: DAY, weekday: "Tuesday", time: best },
		days: [{ day: DAY, weekday: "Tuesday", times, more: 0 }],
		problems: [],
		...change,
	};
}

function captionFor(change: Partial<Seen>) {
	const offer = change.offer ?? null;
	return captionOf({
		sentence: "a cut on Tuesday at five",
		reading: offer && { words: null, offer },
		reply: null,
		offer,
		choice: offer?.choice ?? null,
		askedByModel: false,
		mine: null,
		madeWith: null,
		standing: "approved",
		saving: false,
		trouble: null,
		...change,
	});
}

const turnFor = (offer: Offer, change: Partial<Seen> = {}) => captionFor({ offer, ...change })?.turn ?? "";

test("the offered time is told with the reason it comes first", () => {
	const turn = (search: Offer["search"], times: string[], best: string) =>
		turnFor(offerOf(search, found(times, best), {}));
	assert.match(
		turn(around, ["16:20", "17:20"], "17:20"),
		/^17:20 is the closest, but nothing is booked yet\./,
	);
	assert.match(turn(around, ["16:40", "17:20"], "17:20"), /^16:40 is as close as 17:20, and the later one/);
	assert.match(turn(around, ["17:00"], "17:00"), /^17:00 itself is free, but/);
	assert.match(turn({ services: ["cut"] }, ["11:00", "11:20"], "11:00"), /^11:00 is the first, but/);
});

test("nothing is called booked before the customer's own tap", () => {
	const offer = offerOf(around, found(["17:20"], "17:20"), {});
	assert.match(turnFor(offer), /nothing is booked yet\. Only your tap/);
	assert.match(turnFor(offer, { askedByModel: true }), /^The AI asked to book 17:20, .* Only your tap/);
	assert.match(turnFor(offer, { standing: "signed_out" }), /after a sign-in that no AI sees\.$/);
	assert.match(turnFor(offer, { standing: "pending" }), /still refuses the booking\.$/);
	const mine = { services: [], total: 80, day: DAY, weekday: "Tuesday", time: "17:20" };
	assert.match(turnFor(offer, { mine, madeWith: {} }), /^Your tap went to the shop\./);
	assert.equal(captionFor({ mine })?.heading, "You have a booking.");
});

test("why nothing fits is told before the nearest times", () => {
	const text = (change: Partial<FoundTimes>) =>
		captionFor({ offer: offerOf(around, found(["17:20"], null, change), {}) })?.text;
	assert.equal(text({}), "Nothing is free near 17:00, so the nearest free times grow back.");
	assert.equal(
		text({ problems: [{ day: DAY, weekday: "Tuesday", problem: "closed" }] }),
		"The shop is closed on Tuesday 29\u00a0December, so the nearest free times grow back.",
	);
	const taken = without(offerOf(around, found(["17:20"], "17:20"), {}), { day: DAY, time: "17:20" }, []);
	assert.match(captionFor({ offer: taken, choice: null })?.text ?? "", /^Somebody else booked 17:20/);
});

test("a time picked by hand is not told as the AI's", () => {
	const read = offerOf(around, found(["17:20", "17:40"], "17:20"), {});
	const offer = picked(read, { day: DAY, time: "17:40" });
	assert.match(captionFor({ offer, reading: { words: null, offer: read } })?.text ?? "", /^17:40 was picked/);
	assert.equal(captionFor({ offer, sentence: "", reading: null })?.heading, "No AI here.");
});

test("an answer in words is told apart from a question and from a failure", () => {
	const heading = (text: string, failed = false) => captionFor({ reply: { text, failed } })?.heading;
	assert.equal(heading("كم ولد بدهم يحلقوا؟"), "The AI asks back.");
	assert.equal(heading("How many children?"), "The AI asks back.");
	assert.equal(heading("I only help with appointments."), "The AI answered in words.");
	assert.equal(heading("Try again?", true), "The AI did not answer.");
	assert.equal(captionFor({ sentence: "" }), null);
});
