import assert from "node:assert/strict";
import { test } from "node:test";
import { APPROVED_TOKEN } from "../shop/rehearsal.ts";
import { openPage, wallClock } from "./test-page.ts";
import { createVisitorEndpoint } from "./visitor-endpoint.ts";

const { now } = wallClock("2027-01-03", "08:00");
const TUESDAY = "2027-01-05";

/** The page in a browser that keeps the one cookie, with a new server behind every opening. */
function browser(cookie = "") {
	let jar = cookie;
	return () => {
		const server = createVisitorEndpoint({ now });
		return openPage(async (request) => {
			if (jar) request.headers.set("cookie", `other=1; ${jar}`);
			const response = await server(request);
			const set = response.headers.get("set-cookie");
			if (set) jar = /Max-Age=0;/.test(set) ? "" : (set.split(";")[0] ?? "");
			return response;
		}, APPROVED_TOKEN);
	};
}

/** The first free time on Tuesday for a plain cut. */
async function firstFree(open: ReturnType<typeof browser>): Promise<string | undefined> {
	const found = await open().call("find_times", { services: ["cut"], days: [TUESDAY] });
	return found.kind === "times" ? found.days[0]?.times[0] : undefined;
}

test("a booking stays with the browser it was made in, whichever server answers", async () => {
	const mine = browser();
	const time = await firstFree(mine);
	const booked = await mine().call("book_time", { services: ["cut"], day: TUESDAY, time });
	assert.equal(booked.kind, "booked");

	const later = await mine().call("my_booking");
	assert.ok(later.kind === "my_booking" && later.booking?.time === time);
	assert.notEqual(await firstFree(mine), time);

	const theirs = browser();
	assert.equal(await firstFree(theirs), time);

	assert.equal((await mine().call("cancel_booking", { day: TUESDAY, time })).kind, "cancelled");
	const after = await mine().call("my_booking");
	assert.ok(after.kind === "my_booking" && after.booking === null);
});

test("what a visitor writes into the cookie themselves is no booking, and breaks nothing", async () => {
	const written = [
		"%",
		"[]",
		JSON.stringify({ services: ["perm"], day: TUESDAY, time: "12:00" }),
		JSON.stringify({ services: ["cut"], day: "2027-02-30", time: "12:00" }),
	];
	for (const value of written) {
		const open = browser(`sample-booking=${value === "%" ? value : encodeURIComponent(value)}`);
		const answer = await open().call("my_booking");
		assert.ok(answer.kind === "my_booking" && answer.booking === null, value);
	}
});
