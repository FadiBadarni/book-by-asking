import assert from "node:assert/strict";
import { test } from "node:test";
import { dayInWords, daysInWords, hoursInWords, servicesInWords } from "./english.ts";

test("a day keeps its date and month together", () => {
	assert.equal(dayInWords("2026-12-29"), "Tuesday 29\u00a0December");
	assert.equal(
		daysInWords(["2026-12-29", "2026-12-30"]),
		"Tuesday 29\u00a0December or Wednesday 30\u00a0December",
	);
	assert.equal(daysInWords(["2026-12-29", "2026-12-30", "2026-12-31"]), "any of 3 days");
});

test("hours are told the way they were asked for", () => {
	assert.equal(hoursInWords({ near: "17:00" }), "near 17:00");
	assert.equal(hoursInWords({ from: "17:00", to: "17:01" }), "at 17:00 exactly");
	assert.equal(hoursInWords({ from: "16:00", to: "18:00" }), "between 16:00 and 18:00");
	assert.equal(hoursInWords({ from: "17:00" }), "from 17:00 on");
	assert.equal(hoursInWords({ to: "13:00" }), "before 13:00");
	assert.equal(hoursInWords({}), null);
});

test("a service without an English name keeps the shop's own", () => {
	const services = [
		{ id: "cut", name: "حلاقة عادية", english: "a haircut", price: 75, minutes: 20 },
		{ id: "beard", name: "تحديد اللحية", price: 30, minutes: 20 },
	];
	assert.equal(servicesInWords(["beard", "cut"], { services }), "a haircut and تحديد اللحية");
});
