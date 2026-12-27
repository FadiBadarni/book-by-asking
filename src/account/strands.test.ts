import assert from "node:assert/strict";
import { test } from "node:test";
import { offerOf } from "../ask/offer.ts";
import { findTimes } from "../mcp/find-times.ts";
import { addDays } from "../shop/dates.ts";
import { createRehearsalShop } from "../shop/rehearsal.ts";
import { fatesOf, shownOf, strandsOf, withBooking } from "./strands.ts";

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

test("a strand is as long as the shop would let somebody stay", async () => {
	for (const { id, minutes } of facts.services) {
		for (const { day } of days) {
			const longEnough = strands.filter((strand) => strand.day === day && strand.minutes >= minutes);
			assert.deepEqual(
				longEnough.map(({ time }) => time),
				await shop.freeTimes([id], day),
			);
		}
	}
});

test("what is left after the cuts is what the shop answered", async () => {
	const searches = [
		{ services: ["cut-two-children"], days: ["2026-12-29"], near: "17:00" },
		{ services: ["cut"], days: ["2026-12-30"], from: "17:00" },
		{ services: ["cut", "beard-trim"] },
		{ services: ["cut-one-child"], to: "13:00" },
	];
	for (const search of searches) {
		const found = await findTimes(shop, search, now);
		const fates = fatesOf(strands, offerOf(search, found, {}), facts);
		for (const { day, times, more } of found.days) {
			const left = strands.filter((strand, i) => strand.day === day && fates[i] === null);
			assert.equal(left.length, times.length + more, JSON.stringify(search));
			for (const time of times) assert.ok(left.some((strand) => strand.time === time));
		}
	}
});

test("nothing is left where nothing fits, and the nearest times are shown", async () => {
	const searches = [
		{ services: ["cut-two-children"], days: ["2026-12-27"], near: "17:00" },
		{ services: ["cut"], days: ["2026-12-28"], near: "17:00" },
	];
	for (const search of searches) {
		const found = await findTimes(shop, search, now);
		const offer = offerOf(search, found, {});
		assert.equal(found.fits, false);
		assert.ok(fatesOf(strands, offer, facts).every((fate) => fate !== null));
		const shown = strands.filter((_, i) => shownOf(strands, offer, facts)[i]);
		assert.deepEqual(
			shown.map(({ day, time }) => `${day} ${time}`),
			found.days.flatMap(({ day, times }) => times.map((time) => `${day} ${time}`)),
		);
	}
});

test("the customer's own booking hangs in its place among the times that are still free", () => {
	const names = (all: readonly { day: string; time: string }[]) =>
		all.map(({ day, time }) => `${day} ${time}`);
	const mine = strands[20] ?? assert.fail();
	const others = strands.filter((strand) => strand !== mine);
	assert.deepEqual(names(withBooking(others, mine)), names(strands));
	assert.equal(withBooking(strands, mine), strands);
});
