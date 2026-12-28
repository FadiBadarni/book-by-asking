import assert from "node:assert/strict";
import { test } from "node:test";
import { createRehearsalShop } from "../shop/rehearsal.ts";
import { type ClockTime, type Shop, ShopError } from "../shop/types.ts";
import { createEndpoint } from "./endpoint.ts";
import { HOW_MANY } from "./instructions.ts";
import { CUSTOMERS, openPage, wallClock } from "./test-page.ts";

const TUESDAY = "2027-01-05";
const READING = ["shop_facts", "find_times"];
const FAMILY = { services: ["cut-two-children"], day: TUESDAY, time: "14:00" };

/** The rehearsal on Sunday 2027-01-03, behind the endpoint; `change` stands between the two. */
function open({ taken = [] as ClockTime[], change = (shop: Shop): Shop => shop } = {}) {
	const clock = wallClock("2027-01-03", "08:00");
	const shop = createRehearsalShop({ now: clock.now, customers: CUSTOMERS, taken: () => taken });
	const endpoint = createEndpoint({ shop: change(shop), now: clock.now });
	return { clock, shop, page: (token: string | null = null) => openPage(endpoint, token) };
}

test("each kind of customer finds only the tools they can use", async () => {
	const { page } = open();
	const names = async (token: string | null) => (await page(token).tools()).map(({ name }) => name);
	assert.deepEqual(await names(null), READING);
	assert.deepEqual(await names("token-of-nobody"), READING);
	for (const customer of ["stranger", "pending", "blocked"]) {
		assert.deepEqual(await names(`token-of-${customer}`), [...READING, "my_booking"]);
	}
	assert.deepEqual(await names("token-of-first"), [...READING, "my_booking", "book_time", "cancel_booking"]);
});

test("the tools that write are not labelled as reading", async () => {
	const tools = await open().page("token-of-first").tools();
	const writing = tools.filter(({ annotations }) => annotations?.readOnlyHint !== true);
	assert.deepEqual(
		writing.map(({ name }) => name),
		["book_time", "cancel_booking"],
	);
});

test("a tool that is not listed is refused when called anyway", async () => {
	const { page, shop } = open();
	const cancelled = { day: TUESDAY, time: "14:00" };
	assert.deepEqual(await page().call("book_time", FAMILY), { kind: "refused", reason: "not_signed_in" });
	assert.deepEqual(await page().call("cancel_booking", cancelled), {
		kind: "refused",
		reason: "not_signed_in",
	});
	assert.deepEqual(await page().call("my_booking"), { kind: "refused", reason: "not_signed_in" });
	for (const customer of ["stranger", "pending", "blocked"]) {
		const { call } = page(`token-of-${customer}`);
		assert.deepEqual(await call("book_time", FAMILY), { kind: "refused", reason: "not_approved" });
		assert.deepEqual(await call("cancel_booking", cancelled), { kind: "refused", reason: "not_found" });
	}
	assert.ok((await shop.freeTimes(FAMILY.services, TUESDAY)).includes(FAMILY.time));
});

test("a customer finds a time, books it and sees it", async () => {
	const { page } = open({ taken: ["13:40", "15:00"] });
	const { call } = page("token-of-first");
	const found = await call("find_times", {
		services: FAMILY.services,
		days: [TUESDAY],
		from: "13:00",
		to: "16:00",
		heard: { service: ["حلاقة", "أنا والولدين"], day: ["الثلاثا"] },
	});
	assert.ok(found.kind === "times" && found.fits);
	assert.deepEqual(found.days[0]?.times, ["14:00", "15:20", "15:40"]);

	const booking = {
		services: [{ id: "cut-two-children", name: "حلاقة + ولدين", price: 175 }],
		total: 175,
		day: TUESDAY,
		weekday: "Tuesday",
		time: "14:00",
	};
	assert.deepEqual(await call("book_time", FAMILY), { kind: "booked", booking });
	assert.deepEqual(await call("my_booking"), { kind: "my_booking", standing: "approved", booking });
});

test("three copies of one call make one booking and hear the same answer", async () => {
	const { page, shop } = open();
	const { call, tools } = page("token-of-first");
	await tools();
	const answers = await Promise.all([1, 2, 3].map(() => call("book_time", FAMILY)));
	assert.equal(answers[0]?.kind, "booked");
	assert.deepEqual(answers, [answers[0], answers[0], answers[0]]);
	const free = await shop.freeTimes(["cut"], TUESDAY);
	assert.equal(free.length, 24 - 3);
});

test("a copy refused for the slot its twin just took hears the same answer too", async () => {
	// Two overlapping transactions both see the customer without a booking; the slot stops the second.
	const change = (shop: Shop): Shop => ({
		...shop,
		book: (...order) =>
			shop.book(...order).catch(() => {
				throw new ShopError("slot_unavailable");
			}),
	});
	const { call } = open({ change }).page("token-of-first");
	const answers = await Promise.all([1, 2, 3].map(() => call("book_time", FAMILY)));
	assert.deepEqual(
		answers.map(({ kind }) => kind),
		["booked", "booked", "booked"],
	);
});

test("a booking whose answer got lost on the way is still reported as booked", async () => {
	const change = (shop: Shop): Shop => ({
		...shop,
		async book(...order) {
			await shop.book(...order);
			throw new ShopError("unavailable");
		},
	});
	const { call } = open({ change }).page("token-of-first");
	assert.equal((await call("book_time", FAMILY)).kind, "booked");
});

test("a time taken in between is refused with the nearest free ones", async () => {
	const { page } = open();
	const first = page("token-of-first");
	await first.call("find_times", { services: ["cut"], days: [TUESDAY] });
	await page("token-of-second").call("book_time", FAMILY);

	const refused = await first.call("book_time", { ...FAMILY, services: ["cut"], time: "14:20" });
	assert.ok(refused.kind === "refused" && refused.reason === "slot_unavailable");
	assert.deepEqual(
		refused.nearest?.map(({ day, times }) => [day, ...times]),
		[
			[TUESDAY, "13:20", "13:40", "15:00", "15:20"],
			["2027-01-06", "14:20"],
			["2027-01-07", "14:20"],
		],
	);
	assert.equal(refused.booking, undefined);
});

test("a second, different booking is refused with the one the customer holds", async () => {
	const { call } = open().page("token-of-first");
	await call("book_time", FAMILY);
	for (const other of [{ time: "16:00" }, { day: "2027-01-06" }, { services: ["cut"] }]) {
		const refused = await call("book_time", { ...FAMILY, ...other });
		assert.ok(refused.kind === "refused" && refused.reason === "already_booked");
		assert.deepEqual([refused.booking?.day, refused.booking?.time], [TUESDAY, "14:00"]);
	}
});

test("only the booking the customer means is cancelled, and only in time", async () => {
	const { page, clock } = open();
	const { call } = page("token-of-first");
	const today = { day: "2027-01-03", time: "14:00" };
	await call("book_time", { services: ["cut"], ...today });

	for (const wrong of [
		{ ...today, time: "14:20" },
		{ ...today, day: TUESDAY },
	]) {
		assert.deepEqual(await call("cancel_booking", wrong), { kind: "refused", reason: "not_found" });
	}
	clock.set("13:01");
	assert.deepEqual(await call("cancel_booking", today), { kind: "refused", reason: "too_late_to_cancel" });
	clock.set("13:00");
	const cancelled = await call("cancel_booking", today);
	assert.ok(cancelled.kind === "cancelled" && cancelled.booking.time === "14:00");
	assert.deepEqual(await call("my_booking"), { kind: "my_booking", standing: "approved", booking: null });
});

test("a shop out of reach is an answer too, and what is logged quotes nobody", async (t) => {
	const logged = t.mock.method(console, "error", () => {});
	const change = (shop: Shop): Shop => ({
		...shop,
		freeTimes: () => Promise.reject(new TypeError("could not read token-of-first")),
	});
	const { call } = open({ change }).page("token-of-first");
	assert.deepEqual(await call("find_times", { services: ["cut"] }), {
		kind: "refused",
		reason: "unavailable",
	});
	assert.deepEqual(
		logged.mock.calls.map((entry) => entry.arguments),
		[["find_times is unavailable: TypeError"]],
	);
});

test("a malformed call never reaches the shop", async () => {
	const { call } = open().page("token-of-first");
	for (const args of [
		{},
		{ services: [] },
		{ services: ["cut", "beard-trim", "hair-dye"] },
		{ services: ["cut"], days: ["2027-02-30"] },
		{ services: ["cut"], from: "5pm" },
		{ services: ["cut"], heard: { day: "today" } },
		{ services: ["cut"], heard: { day: ["x".repeat(81)] } },
		{ services: ["cut"], heard: { day: ["one", "two", "three", "four"] } },
	]) {
		// AI Connect marks a tool's error with words of its own, which are not JSON.
		await assert.rejects(call("find_times", args), SyntaxError);
	}
});

test("a date that is not the weekday given with it goes back to the model", async () => {
	const { call, received } = open().page();
	const on = (day: string) => call("find_times", { services: ["cut"], days: [day] });
	for (const day of [TUESDAY, `Tuesday ${TUESDAY}`]) {
		const found = await on(day);
		assert.ok(found.kind === "times" && found.best?.day === TUESDAY);
	}
	// AI Connect marks a tool's error with words of its own, which are not JSON.
	await assert.rejects(on("Tuesday 2027-01-06"), SyntaxError);
	assert.match(received.at(-1) ?? "", /That date is Wednesday 2027-01-06\./);
});

test("children without a number are asked about before a search", async () => {
	const { call, received } = open().page();
	await assert.rejects(call("find_times", { services: [HOW_MANY], days: [TUESDAY] }), SyntaxError);
	assert.match(received.at(-1) ?? "", /did not say how many children get a cut/);
});

test("a customer's token is in no answer", async () => {
	const { page } = open();
	for (const token of CUSTOMERS.keys()) {
		const { call, tools, received } = page(token);
		await tools();
		await call("shop_facts");
		await call("find_times", { services: ["cut"] });
		await call("my_booking");
		await call("book_time", FAMILY);
		await call("cancel_booking", { day: TUESDAY, time: "14:00" });
		assert.ok(received.length > 6);
		assert.ok(received.every((text) => !text.includes(token)));
	}
});
