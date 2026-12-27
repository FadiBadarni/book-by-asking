import assert from "node:assert/strict";
import { test } from "node:test";
import { createSupabaseShop, publicIdOf } from "./supabase.ts";

const KEY = "publishable-key";
const SHOP = "10000000-0000-4000-8000-000000000001";
const BARBER = "20000000-0000-4000-8000-000000000001";
const CUT = "aaaaaaaa-0000-4000-8000-000000000001";
const BEARD = "bbbbbbbb-0000-4000-8000-000000000002";
const RETIRED = "cccccccc-0000-4000-8000-000000000003";
const CUSTOMER = "30000000-0000-4000-8000-000000000001";
const BOOKING = "40000000-0000-4000-8000-000000000001";

const TOKEN = `header.${Buffer.from(JSON.stringify({ sub: CUSTOMER })).toString("base64url")}.signature`;
const customer = { token: TOKEN };

/** The rows a small shop answers with, by table or function. */
const ROWS: Record<string, unknown> = {
	shops: [
		{
			id: SHOP,
			name: "صالون",
			time_zone: "Asia/Jerusalem",
			window_days: 8,
			min_notice_minutes: 20,
			cancel_cutoff_minutes: 60,
		},
	],
	barbers: [{ id: BARBER }],
	services: [
		{ id: CUT, name: "حلاقة", price_agorot: 7500, duration_minutes: 20, active: true },
		{ id: BEARD, name: "لحية", price_agorot: 2050, duration_minutes: 20, active: true },
		{ id: RETIRED, name: "قديم", price_agorot: 1000, duration_minutes: 20, active: false },
	],
	working_hours: [{ weekday: 0, start_time: "11:00:00", end_time: "19:00:00" }],
	clients: [{ status: "approved" }],
	bookings: [],
	available_slots_services: [],
};

const failure = (status: number, code: string, message: string) =>
	Response.json({ code, message }, { status });

/** A shop whose database is `answers` over ROWS, and every request that reached it. */
function shopWith(answers: Record<string, unknown> = {}) {
	const sent: { call: string; query: string; body: unknown; bearer: string | null; key: string | null }[] =
		[];
	const shop = createSupabaseShop({
		url: "https://database.test",
		publishableKey: KEY,
		slug: "salon",
		async fetch(input, init) {
			const { pathname, searchParams } = new URL(String(input));
			const headers = new Headers(init?.headers);
			const name = pathname.replace(/^\/rest\/v1\/(rpc\/)?/, "");
			sent.push({
				call: `${init?.method} ${pathname}`,
				query: [...searchParams].map(([field, value]) => `${field}=${value}`).join("&"),
				body: init?.body ? JSON.parse(String(init.body)) : null,
				bearer: headers.get("authorization"),
				key: headers.get("apikey"),
			});
			const answer = answers[name] ?? ROWS[name];
			return answer instanceof Response ? answer.clone() : Response.json(answer);
		},
	});
	return { shop, sent };
}

test("the facts are public reads with no customer in them, kept for a minute", async (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-03T08:00:00Z") });
	const { shop, sent } = shopWith();
	const facts = await shop.facts();
	assert.deepEqual(facts, {
		name: "صالون",
		timeZone: "Asia/Jerusalem",
		windowDays: 8,
		noticeMinutes: 20,
		cancelMinutes: 60,
		maxServices: 2,
		services: [
			{ id: "aaaaaaaa", name: "حلاقة", price: 75, minutes: 20 },
			{ id: "bbbbbbbb", name: "لحية", price: 20.5, minutes: 20 },
		],
		open: [{ weekday: 0, from: "11:00", to: "19:00" }],
	});
	assert.deepEqual(
		sent.map(({ call, query }) => `${call}?${query}`),
		[
			"GET /rest/v1/shops?select=id,name,time_zone,window_days,min_notice_minutes,cancel_cutoff_minutes&slug=eq.salon",
			`GET /rest/v1/barbers?select=id&shop_id=eq.${SHOP}&active=eq.true&order=sort_order.asc,name.asc,id.asc&limit=1`,
			`GET /rest/v1/services?select=id,name,price_agorot,duration_minutes,active&shop_id=eq.${SHOP}&order=sort_order.asc,name.asc,id.asc`,
			`GET /rest/v1/working_hours?select=weekday,start_time,end_time&barber_id=eq.${BARBER}&order=weekday.asc,start_time.asc`,
		],
	);
	assert.ok(sent.every(({ bearer, key }) => bearer === `Bearer ${KEY}` && key === KEY));

	t.mock.timers.tick(59_999);
	await shop.facts();
	assert.equal(sent.length, 4);
	t.mock.timers.tick(1);
	await shop.facts();
	assert.equal(sent.length, 8);
});

test("free times are asked with the services in the shop's order and read on its clock", async () => {
	const { shop, sent } = shopWith({
		available_slots_services: ["2027-03-25T09:00:00+00:00", "2027-03-25T09:20:00+00:00"],
	});
	assert.deepEqual(await shop.freeTimes(["bbbbbbbb", "aaaaaaaa"], "2027-03-25"), ["11:00", "11:20"]);
	assert.deepEqual(sent.at(-1), {
		call: "POST /rest/v1/rpc/available_slots_services",
		query: "",
		body: { p_barber: BARBER, p_services: [CUT, BEARD], p_day: "2027-03-25" },
		bearer: `Bearer ${KEY}`,
		key: KEY,
	});
	await assert.rejects(shop.freeTimes(["cccccccc"], "2027-03-25"), { reason: "invalid_input" });
});

test("a booking goes out as the instant the shop's clock means, under the customer's token alone", async () => {
	const { shop, sent } = shopWith({ book_services: { id: BOOKING, shop_id: SHOP } });
	const booking = await shop.book(customer, ["aaaaaaaa"], "2027-03-26", "11:00");
	assert.deepEqual(sent.at(-1), {
		call: "POST /rest/v1/rpc/book_services",
		query: "",
		body: { p_barber: BARBER, p_services: [CUT], p_start: "2027-03-26T08:00:00.000Z" },
		bearer: `Bearer ${TOKEN}`,
		key: KEY,
	});
	assert.deepEqual([booking.id, booking.day, booking.time], [BOOKING, "2027-03-26", "11:00"]);
	assert.equal(booking.services[0]?.id, "aaaaaaaa");

	await shop.freeTimes(["aaaaaaaa"], "2027-03-26");
	assert.equal(sent.at(-1)?.bearer, `Bearer ${KEY}`);
	// 02:20 never comes on that night, so there is nothing to ask for.
	await assert.rejects(shop.book(customer, ["aaaaaaaa"], "2027-03-26", "02:20"), {
		reason: "slot_unavailable",
	});
});

test("a customer reads their own booking and standing, never from a kept copy", async (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-03T08:00:00Z") });
	const { shop, sent } = shopWith({
		bookings: [
			{
				id: BOOKING,
				during: '["2027-01-03 09:00:00+00","2027-01-03 09:40:00+00")',
				booking_services: [{ service_id: RETIRED }, { service_id: CUT }],
			},
		],
	});
	assert.equal(await shop.standing(customer), "approved");
	assert.equal(
		`${sent.at(-1)?.call}?${sent.at(-1)?.query}`,
		`GET /rest/v1/clients?select=status&shop_id=eq.${SHOP}&user_id=eq.${CUSTOMER}`,
	);
	const booking = await shop.myBooking(customer);
	assert.deepEqual([booking?.day, booking?.time], ["2027-01-03", "11:00"]);
	assert.deepEqual(
		booking?.services.map((service) => service.name),
		["حلاقة", "قديم"],
	);
	assert.equal(
		`${sent.at(-1)?.call}?${sent.at(-1)?.query}`,
		`GET /rest/v1/bookings?select=id,during,booking_services(service_id)&shop_id=eq.${SHOP}&client_id=eq.${CUSTOMER}`,
	);
	assert.equal(sent.at(-1)?.bearer, `Bearer ${TOKEN}`);

	const before = sent.length;
	await shop.myBooking(customer);
	assert.equal(sent.length, before + 1);
	t.mock.timers.setTime(Date.parse("2027-01-03T09:40:00Z"));
	assert.equal(await shop.myBooking(customer), null);
});

test("cancelling names the booking under the customer's token", async () => {
	const { shop, sent } = shopWith({ cancel_booking: new Response(null, { status: 204 }) });
	await shop.cancel(customer, BOOKING);
	assert.equal(sent.at(-1)?.call, "POST /rest/v1/rpc/cancel_booking");
	assert.deepEqual(sent.at(-1)?.body, { p_booking: BOOKING });
	assert.equal(sent.at(-1)?.bearer, `Bearer ${TOKEN}`);
});

test("the database's refusals keep their reason and everything else is unavailable", async () => {
	const bookAgainst = (answer: unknown) =>
		shopWith({ book_services: answer }).shop.book(customer, ["aaaaaaaa"], "2027-01-05", "11:00");
	for (const reason of ["already_booked", "slot_unavailable", "not_approved", "invalid_input"]) {
		await assert.rejects(bookAgainst(failure(400, "P0001", reason)), { reason });
	}
	await assert.rejects(bookAgainst(failure(401, "PGRST303", "JWT expired")), { reason: "not_signed_in" });
	await assert.rejects(bookAgainst(failure(400, "P0001", "has_bookings")), { reason: "unavailable" });
	await assert.rejects(bookAgainst(failure(500, "XX000", "internal")), { reason: "unavailable" });
	await assert.rejects(bookAgainst({ unexpected: true }), { reason: "unavailable" });
	await assert.rejects(shopWith({ shops: [] }).shop.facts(), { reason: "unavailable" });
});

test("a visitor without a usable token is signed out, and nothing of theirs is sent", async () => {
	const { shop, sent } = shopWith();
	assert.equal(await shop.standing({ token: null }), "signed_out");
	assert.equal(await shop.standing({ token: "not-a-token" }), "signed_out");
	await assert.rejects(shop.myBooking({ token: null }), { reason: "not_signed_in" });
	await assert.rejects(shop.book({ token: "not-a-token" }, ["aaaaaaaa"], "2027-01-05", "11:00"), {
		reason: "not_signed_in",
	});
	assert.equal(sent.length, 0);

	const expired = shopWith({ clients: failure(401, "PGRST303", "JWT expired") }).shop;
	assert.equal(await expired.standing(customer), "signed_out");
	assert.equal(await shopWith({ clients: [] }).shop.standing(customer), "not_joined");
});

test("a public id is 8 characters, and longer only for the ids that clash", () => {
	const twin = "aaaaaaaa-1000-4000-8000-000000000009";
	const all = [CUT, BEARD, twin];
	assert.deepEqual(
		all.map((uuid) => publicIdOf(uuid, all)),
		["aaaaaaaa-0", "bbbbbbbb", "aaaaaaaa-1"],
	);
});
