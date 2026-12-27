import assert from "node:assert/strict";
import { test } from "node:test";
import { type Offer, offerOf } from "../ask/offer.ts";
import { findTimes } from "../mcp/find-times.ts";
import { addDays } from "../shop/dates.ts";
import { createRehearsalShop } from "../shop/rehearsal.ts";
import { beatsOf, ENOUGH, endOf, type Scene, type Seen, sceneOf } from "./hair-scene.ts";
import { UNCUT } from "./hanging.ts";
import { fatesOf, strandsOf } from "./strands.ts";

const now = new Date("2026-12-27T07:30:00Z");
const shop = createRehearsalShop({ now: () => now });
const facts = await shop.facts();
const days = await Promise.all(
	Array.from({ length: facts.windowDays }, async (_, ahead) => {
		const day = addDays("2026-12-27", ahead);
		return { day, times: await shop.freeTimes(["cut"], day) };
	}),
);
const strands = strandsOf({ days, step: 20 });
const family = { services: ["cut-two-children"], days: ["2026-12-29"], near: "17:00" };

const asked = async (search: Offer["search"]) => offerOf(search, await findTimes(shop, search, now), {});

async function seen(change: Partial<Seen> = {}): Promise<Seen> {
	const offer = await asked(family);
	return { offer, choice: offer.choice, mine: null, madeWith: null, ...change };
}

const visit = await seen();

/** The strands by what the scene makes of them in the end. */
const endsOf = ({ steps }: Scene) => steps.map((each) => each.at(-1));
const hanging = (scene: Scene) => endsOf(scene).filter((step) => step && step.long > 0);

test("each thing the customer said cuts in its turn and leaves fewer", async () => {
	const offer = await asked(family);
	const beats = beatsOf(offer, fatesOf(strands, offer, facts));
	assert.deepEqual(
		beats.map(({ part }) => part),
		["service", "day", "time"],
	);
	const starts = [...beats.map(({ at }) => at), endOf(beats, strands.length)];
	const lefts = [strands.length, ...beats.map(({ left }) => left)];
	assert.deepEqual(
		starts,
		[...new Set(starts)].sort((a, b) => a - b),
	);
	assert.deepEqual(
		lefts,
		[...new Set(lefts)].sort((a, b) => b - a),
	);
	assert.equal(lefts.at(-1), offer.found.days[0]?.times.length);
});

test("what the customer left open cuts nothing and takes no time", async () => {
	const offer = await asked({ services: ["cut"] });
	const beats = beatsOf(offer, fatesOf(strands, offer, facts));
	assert.deepEqual(beats, [{ part: "service", at: 0, left: strands.length }]);
});

test("the sentence leaves the offered strand in red among the others that fit", async () => {
	const offer = await asked(family);
	const scene = sceneOf(strands, await seen(), facts, true);
	assert.equal(hanging(scene).length, offer.found.days[0]?.times.length);
	assert.deepEqual(
		strands.filter((_, i) => endsOf(scene)[i]?.ink === "chosen").map(({ day, time }) => ({ day, time })),
		[offer.choice],
	);
	assert.equal(scene.day, "2026-12-29");
	assert.ok(scene.steps.flat().every(({ at }) => at <= scene.choosesAt));
});

test("a scene that does not play ends the same, and at once", async () => {
	const played = sceneOf(strands, visit, facts, true);
	const still = sceneOf(strands, visit, facts, false);
	assert.deepEqual(
		endsOf(still).map((step) => step?.long),
		endsOf(played).map((step) => step?.long),
	);
	assert.ok(still.steps.flat().every(({ at }) => at === 0));
	assert.deepEqual([still.day, still.turnsAt, still.choosesAt], [played.day, 0, 0]);
});

test("a booking leaves only its own strand, and one from before lets nothing fall", async () => {
	const mine = { services: [], total: 0, weekday: "Tuesday", day: "2026-12-29", time: "17:20" };
	const made = sceneOf(strands, await seen({ mine, madeWith: {} }), facts, false);
	assert.deepEqual(hanging(made), [{ at: 0, long: ENOUGH, ink: "booked" }]);
	assert.equal(made.falls, true);
	const found = sceneOf(strands, { offer: null, choice: null, mine, madeWith: null }, facts, false);
	assert.deepEqual(hanging(found), [{ at: 0, long: ENOUGH, ink: "booked" }]);
	assert.equal(found.falls, false);
});

test("before anything is said, every strand grows uncut", () => {
	const nothing = { offer: null, choice: null, mine: null, madeWith: null };
	const [grows, stands] = [sceneOf(strands, nothing, facts, true), sceneOf(strands, nothing, facts, false)];
	assert.ok([...endsOf(grows), ...endsOf(stands)].every((step) => step?.long === UNCUT));
	assert.ok(stands.steps.flat().every(({ at }) => at === 0));
	assert.equal(grows.day, null);
});
