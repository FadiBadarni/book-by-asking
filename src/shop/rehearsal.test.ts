import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, instantOf, weekdayOf } from "./dates.ts";
import { APPROVED_TOKEN, createRehearsalShop, PENDING_TOKEN } from "./rehearsal.ts";
import type { ClockTime, LocalDay } from "./types.ts";

const FAMILY = ["cut-two-children"];
const approved = { token: APPROVED_TOKEN };

/** A shop at a set moment, 2027-01-03 being a Sunday, with only these times taken on every day. */
function shopAt(day: LocalDay, time: ClockTime, taken: ClockTime[] = []) {
	let at = instantOf(day, time, "Asia/Jerusalem") as Date;
	const shop = createRehearsalShop({ now: () => at, taken: () => taken });
	const moveTo = (later: ClockTime) => {
		at = instantOf(day, later, "Asia/Jerusalem") as Date;
	};
	return { shop, moveTo };
}

test("a family booking needs three free steps in a row and ends by closing", async () => {
	const { shop } = shopAt("2027-01-03", "08:00", ["12:00", "13:00"]);
	const times = await shop.freeTimes(FAMILY, "2027-01-05");
	// 12:20 is free, but 13:00 is not; from 11:00 the three steps end exactly at 12:00.
	assert.deepEqual(times.slice(0, 3), ["11:00", "13:20", "13:40"]);
	assert.equal(times.at(-1), "18:00");
	assert.equal((await shop.freeTimes(["cut"], "2027-01-05")).at(-1), "18:40");
});

test("two services are done back to back", async () => {
	const { shop } = shopAt("2027-01-03", "08:00", ["11:40"]);
	assert.equal((await shop.freeTimes(["cut", "beard-trim"], "2027-01-05"))[1], "12:00");
});

test("today starts after the notice, and only the window's days can be booked", async () => {
	const { shop } = shopAt("2027-01-03", "11:40");
	assert.equal((await shop.freeTimes(["cut"], "2027-01-03"))[0], "12:00");
	assert.equal((await shop.freeTimes(["cut"], "2027-01-10")).length, 24);
	for (const day of ["2027-01-02", "2027-01-04", "2027-01-11"]) {
		assert.deepEqual(await shop.freeTimes(["cut"], day), []);
	}
});

test("a customer holds one booking, and its time is gone for everyone", async () => {
	const { shop } = shopAt("2027-01-03", "08:00");
	const booking = await shop.book(approved, ["beard-trim", "cut"], "2027-01-05", "14:00");
	assert.deepEqual(
		booking.services.map((service) => service.id),
		["cut", "beard-trim"],
	);
	assert.deepEqual(await shop.myBooking(approved), booking);
	const free = await shop.freeTimes(["cut"], "2027-01-05");
	assert.ok(free.includes("13:40") && !free.includes("14:00") && !free.includes("14:20"));
	await assert.rejects(shop.book(approved, ["cut"], "2027-01-06", "12:00"), { reason: "already_booked" });
});

test("a booking is refused to anyone who is not approved, and for what the shop does not have", async () => {
	const { shop } = shopAt("2027-01-03", "08:00");
	const book = (token: string | null, services: string[], time: ClockTime) =>
		shop.book({ token }, services, "2027-01-05", time);
	await assert.rejects(book(null, ["cut"], "14:00"), { reason: "not_signed_in" });
	await assert.rejects(book("nobody", ["cut"], "14:00"), { reason: "not_signed_in" });
	await assert.rejects(book(PENDING_TOKEN, ["cut"], "14:00"), { reason: "not_approved" });
	await assert.rejects(book(APPROVED_TOKEN, ["cut"], "14:10"), { reason: "slot_unavailable" });
	for (const services of [[], ["perm"], ["cut", "cut"], ["cut", "beard-trim", "hair-dye"]]) {
		await assert.rejects(book(APPROVED_TOKEN, services, "14:00"), { reason: "invalid_input" });
	}
});

test("a booking is cancelled up to an hour before, and an ended one no longer counts", async () => {
	const { shop, moveTo } = shopAt("2027-01-03", "08:00");
	const { id } = await shop.book(approved, ["cut"], "2027-01-03", "14:00");
	await assert.rejects(shop.cancel(approved, "another"), { reason: "not_found" });
	moveTo("13:01");
	await assert.rejects(shop.cancel(approved, id), { reason: "too_late_to_cancel" });
	moveTo("13:00");
	await shop.cancel(approved, id);
	assert.equal(await shop.myBooking(approved), null);

	await shop.book(approved, ["cut"], "2027-01-03", "15:00");
	moveTo("15:19");
	assert.notEqual(await shop.myBooking(approved), null);
	moveTo("15:20");
	assert.equal(await shop.myBooking(approved), null);
});

test("the week looks lived in, the same way each time", async () => {
	const now = () => new Date("2027-01-03T06:00:00Z");
	const week = Array.from({ length: 8 }, (_, day) => addDays("2027-01-03", day));
	const read = () => {
		const shop = createRehearsalShop({ now });
		return Promise.all(week.map((day) => shop.freeTimes(["cut"], day)));
	};
	const free = await read();
	assert.deepEqual(await read(), free);
	const counts = free.map((times) => times.length);
	const mondays = week.map((day) => weekdayOf(day) === 1);
	assert.ok(counts.every((count, index) => (mondays[index] ? count === 0 : count < 24)));
	assert.ok(counts.filter((count) => count > 0).length >= 5);
});

test("opening hours keep their clock time on the days the clocks change", async () => {
	for (const [day, firstStart] of [
		["2027-03-26", "2027-03-26T08:00:00.000Z"],
		["2027-10-31", "2027-10-31T09:00:00.000Z"],
	] as const) {
		const { shop, moveTo } = shopAt(day, "00:20");
		const times = await shop.freeTimes(["cut"], day);
		assert.equal(times[0], "11:00");
		assert.equal(times.length, 24);
		assert.equal(instantOf(day, "11:00", "Asia/Jerusalem")?.toISOString(), firstStart);
		// The notice is counted in real minutes on that day too.
		moveTo("10:41");
		assert.equal((await shop.freeTimes(["cut"], day))[0], "11:20");
	}
});
