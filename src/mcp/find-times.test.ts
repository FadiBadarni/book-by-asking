import assert from "node:assert/strict";
import { test } from "node:test";
import { instantOf } from "../shop/dates.ts";
import { createRehearsalShop } from "../shop/rehearsal.ts";
import type { ClockTime, LocalDay } from "../shop/types.ts";
import { findTimes, type TimesQuery } from "./find-times.ts";

const EVERY_STEP = Array.from({ length: 24 }, (_, step) => {
	const minutes = 11 * 60 + step * 20;
	return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
});

/** Searches on Sunday 2027-01-03, at 08:00 unless told otherwise; Monday is the closed day. */
function search(
	query: Partial<TimesQuery>,
	taken: Record<LocalDay, ClockTime[]> = {},
	clock: ClockTime = "08:00",
) {
	const now = instantOf("2027-01-03", clock, "Asia/Jerusalem") as Date;
	const shop = createRehearsalShop({ now: () => now, taken: (day) => taken[day] ?? [] });
	return findTimes(shop, { services: ["cut"], ...query }, now);
}

const shown = (days: { day: string; times: string[]; more: number }[]) =>
	days.map(({ day, times, more }) => `${day.slice(8)}: ${times.join(" ")} +${more}`);

test("one or two named days come whole, with the services and their total", async () => {
	const found = await search({
		services: ["beard-trim", "cut"],
		days: ["2027-01-06", "2027-01-05"],
		from: "17:00",
	});
	assert.deepEqual(found.services, [
		{ id: "cut", name: "حلاقة عادية", price: 75 },
		{ id: "beard-trim", name: "تحديد اللحية", price: 30 },
	]);
	assert.equal(found.total, 105);
	assert.equal(found.fits, true);
	assert.deepEqual(shown(found.days), [
		"05: 17:00 17:20 17:40 18:00 18:20 +0",
		"06: 17:00 17:20 17:40 18:00 18:20 +0",
	]);
	assert.deepEqual(
		found.days.map(({ weekday }) => weekday),
		["Tuesday", "Wednesday"],
	);
});

test("more days show their first four times and count the rest", async () => {
	const found = await search({ from: "12:00", to: "14:00" });
	assert.equal(found.days.length, 7);
	assert.equal(shown(found.days)[0], "03: 12:00 12:20 12:40 13:00 +2");
	assert.deepEqual(found.problems, []);
});

test("a family fits only where three steps are free in a row, and ends by closing", async () => {
	const found = await search(
		{ services: ["cut-two-children"], days: ["2027-01-05"], from: "16:00" },
		{ "2027-01-05": ["17:00"] },
	);
	assert.deepEqual(shown(found.days), ["05: 16:00 17:20 17:40 18:00 +0"]);
});

test("each named day without a time says why", async () => {
	const days = ["2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-11"];
	const found = await search({ days }, { "2027-01-05": EVERY_STEP }, "18:21");
	assert.deepEqual(
		found.problems.map(({ day, weekday, problem }) => `${day.slice(8)} ${weekday} ${problem}`),
		[
			"02 Saturday past",
			// Open today, but too late for one more cut.
			"03 Sunday past",
			"04 Monday closed",
			"05 Tuesday full",
			"11 Monday too_far",
		],
	);
	assert.equal(found.fits, false);
	assert.deepEqual(shown(found.days), ["06: 11:00 11:20 +22", "07: 11:00 11:20 +22", "08: 11:00 11:20 +22"]);
});

test("nothing in the range gives the nearest on that day and the next days that fit", async () => {
	const evening = EVERY_STEP.filter((time) => time >= "17:00");
	const found = await search(
		{ days: ["2027-01-05"], from: "17:00", to: "18:00" },
		{ "2027-01-05": evening.filter((time) => time < "18:20"), "2027-01-06": evening },
	);
	assert.equal(found.fits, false);
	assert.deepEqual(found.problems, []);
	assert.deepEqual(shown(found.days), [
		"05: 16:20 16:40 18:20 18:40 +0",
		"07: 17:00 17:20 +1",
		"08: 17:00 17:20 +1",
	]);
});

test("the nearest are at most three days and eight times", async () => {
	const midday = EVERY_STEP.filter((time) => time >= "14:00" && time < "15:00");
	const taken = Object.fromEntries(["05", "06", "07"].map((day) => [`2027-01-${day}`, midday]));
	const range = { from: "14:00", to: "15:00" };
	const named = await search({ days: Object.keys(taken), ...range }, taken);
	assert.deepEqual(shown(named.days), ["05: 13:20 13:40 15:00 15:20 +0", "06: 13:20 13:40 15:00 15:20 +0"]);

	const late = await search({ from: "19:00" });
	assert.equal(late.fits, false);
	assert.deepEqual(shown(late.days), ["03: 18:20 18:40 +0", "05: 18:20 18:40 +0", "06: 18:20 18:40 +0"]);
});

test("a day past the window has nothing nearer to offer", async () => {
	const found = await search({ days: ["2027-02-01"] });
	assert.deepEqual([found.fits, found.days], [false, []]);
	assert.equal(found.problems[0]?.problem, "too_far");
});

test("a range that ends before it starts and unknown services are refused", async () => {
	await assert.rejects(search({ from: "17:00", to: "17:00" }), { reason: "invalid_input" });
	await assert.rejects(search({ services: ["perm"] }), { reason: "invalid_input" });
});

test("one hour named means the closest to it, and the later of two as close", async () => {
	const at = (taken: ClockTime[]) => search({ days: ["2027-01-05"], near: "17:00" }, { "2027-01-05": taken });
	const best = async (taken: ClockTime[]) => (await at(taken)).best?.time;
	assert.equal(await best([]), "17:00");
	assert.equal(await best(["17:00"]), "17:20");
	assert.equal(await best(["17:00", "17:20"]), "16:40");
	assert.deepEqual(shown((await at([])).days), ["05: 16:00 16:20 16:40 17:00 17:20 17:40 18:00 +0"]);
});

test("a day cut short keeps the times closest to the hour named", async () => {
	const found = await search({ near: "17:00" });
	assert.equal(shown(found.days)[0], "03: 16:40 17:00 17:20 17:40 +3");
	assert.deepEqual(found.best, { day: "2027-01-03", weekday: "Sunday", time: "17:00" });
});

test("an hour with nothing close to it gives the nearest on both sides, and no best", async () => {
	const evening = EVERY_STEP.filter((time) => time >= "16:00" && time <= "18:00");
	const found = await search({ days: ["2027-01-05"], near: "17:00" }, { "2027-01-05": evening });
	assert.deepEqual([found.fits, found.best], [false, null]);
	assert.equal(shown(found.days)[0], "05: 15:20 15:40 18:20 18:40 +0");
});

test("exactly an hour is that minute alone", async () => {
	const exact = { days: ["2027-01-05"], from: "17:00", to: "17:01" };
	assert.equal((await search(exact)).best?.time, "17:00");
	assert.equal((await search(exact, { "2027-01-05": ["17:00"] })).fits, false);
});

test("the nearest leave out a time hours away once there is a closer one on that side", async () => {
	const afternoon = EVERY_STEP.filter((time) => time > "13:40" && time < "16:00");
	const exact = { days: ["2027-01-05"], from: "17:00", to: "17:01" };
	const found = await search(exact, { "2027-01-05": [...afternoon, "16:20", "16:40", "17:00"] });
	assert.equal(shown(found.days)[0], "05: 16:00 17:20 17:40 +0");

	const onlyMorning = EVERY_STEP.filter((time) => time > "12:00");
	const early = await search(exact, { "2027-01-05": onlyMorning });
	assert.equal(shown(early.days)[0], "05: 12:00 +0");
});
