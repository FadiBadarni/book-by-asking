import assert from "node:assert/strict";
import { test } from "node:test";
import { offerOf, without } from "../ask/offer.ts";
import type { FoundTimes } from "../mcp/results.ts";
import { createRehearsalShop } from "../shop/rehearsal.ts";
import { aboutTheAi, aboutTheShop, aboutYou, type Seen } from "./telling.ts";

const facts = await createRehearsalShop().facts();
const DAY = "2026-12-29";

function found(times: string[], best: string | null, more = 0): FoundTimes {
	return {
		kind: "times",
		services: [{ id: "cut", name: "حلاقة عادية", price: 75 }],
		total: 75,
		fits: best !== null,
		best: best && { day: DAY, weekday: "Tuesday", time: best },
		days: [{ day: DAY, weekday: "Tuesday", times, more }],
		problems: [],
	} as FoundTimes;
}

function seen(change: Partial<Seen>): Seen {
	const offer = change.offer ?? null;
	return {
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
	};
}

const around = { services: ["cut"], days: [DAY], near: "17:00" };

test("the shop's answer says why this time is offered", () => {
	const text = (search: typeof around | { services: string[] }, times: FoundTimes) =>
		aboutTheShop(seen({ offer: offerOf(search, times, {}) }), facts)?.text;
	assert.equal(
		text(around, found(["16:20", "17:20"], "17:20")),
		"It looked within an hour of 17:00 for a free time long enough for a haircut, and found 2. 17:20 is the closest, so the page offers it.",
	);
	assert.match(text(around, found(["16:40", "17:20"], "17:20")) ?? "", /16:40 and 17:20 are equally close/);
	assert.match(text(around, found(["17:00"], "17:00")) ?? "", /found one\. 17:00 itself is one of them\.$/);
	assert.match(
		text({ services: ["cut"] }, found(["11:00"], "11:00", 16)) ?? "",
		/found 17 that day\. 11:00 is the first/,
	);
	assert.match(text(around, found(["15:20"], null)) ?? "", /^Nothing is free near 17:00\./);
});

test("a time somebody else took is told as the shop's refusal", () => {
	const offer = offerOf(around, found(["17:20"], "17:20"), {});
	const told = aboutTheShop(seen({ offer: without(offer, { day: DAY, time: "17:20" }, []) }), facts);
	assert.equal(told?.title, "The shop refused");
	assert.match(told?.text ?? "", /booked 17:20/);
});

test("nothing is called booked before the customer's own tap", () => {
	const offer = offerOf(around, found(["17:20"], "17:20"), {});
	assert.match(aboutYou(seen({ offer }))?.text ?? "", /^Nothing is booked yet\./);
	assert.match(
		aboutYou(seen({ offer, askedByModel: true }))?.text ?? "",
		/^The AI asked to book 17:20, .* Nothing is booked until you tap/,
	);
	assert.match(
		aboutYou(seen({ offer, standing: "signed_out" }))?.text ?? "",
		/^Nothing is booked yet\..*sign-in/,
	);
	const mine = { services: [], total: 75, day: DAY, weekday: "Tuesday", time: "17:20" };
	assert.equal(aboutYou(seen({ offer, mine, madeWith: {} }))?.title, "You booked it");
	assert.equal(aboutYou(seen({ mine }))?.title, "You have a booking");
});

test("an answer in words is told apart from a question and from a failure", () => {
	const title = (text: string, failed = false) =>
		aboutTheAi(seen({ reply: { text, failed } }), "ChatGPT").title;
	assert.equal(title("كم ولد بدهم يحلقوا؟"), "The AI asks back");
	assert.equal(title("How many children?"), "The AI asks back");
	assert.equal(title("I only help with appointments."), "The AI answered in words");
	assert.equal(title("Try again?", true), "The AI did not answer");
	assert.equal(aboutTheAi(seen({ sentence: "" }), null).title, "No AI here");
});
