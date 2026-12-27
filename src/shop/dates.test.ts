import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, instantOf, isLocalDay, localOf, weekdayOf } from "./dates.ts";

const ZONE = "Asia/Jerusalem";

const utc = (day: string, time: string, zone = ZONE) => instantOf(day, time, zone)?.toISOString() ?? null;

test("in March 2027 the clocks go forward: 02:00 to 03:00 never happens", () => {
	assert.equal(utc("2027-03-25", "11:00"), "2027-03-25T09:00:00.000Z");
	assert.equal(utc("2027-03-26", "01:40"), "2027-03-25T23:40:00.000Z");
	assert.equal(utc("2027-03-26", "02:20"), null);
	assert.equal(utc("2027-03-26", "03:00"), "2027-03-26T00:00:00.000Z");
	assert.equal(utc("2027-03-26", "11:00"), "2027-03-26T08:00:00.000Z");
});

test("in October 2027 the clocks go back: 01:00 to 02:00 comes twice, and the second is meant", () => {
	assert.equal(utc("2027-10-30", "11:00"), "2027-10-30T08:00:00.000Z");
	assert.equal(utc("2027-10-31", "00:40"), "2027-10-30T21:40:00.000Z");
	assert.equal(utc("2027-10-31", "01:20"), "2027-10-30T23:20:00.000Z");
	assert.equal(utc("2027-10-31", "11:00"), "2027-10-31T09:00:00.000Z");
});

test("a zone behind UTC follows the same rule", () => {
	assert.equal(utc("2027-03-14", "02:30", "America/New_York"), null);
	assert.equal(utc("2027-11-07", "01:30", "America/New_York"), "2027-11-07T06:30:00.000Z");
});

test("an instant is read as the shop's day and hour, not as UTC's", () => {
	assert.deepEqual(localOf(new Date("2027-01-02T22:05:00Z"), ZONE), { day: "2027-01-03", time: "00:05" });
	assert.deepEqual(localOf(new Date("2027-10-30T22:20:00Z"), ZONE), { day: "2027-10-31", time: "01:20" });
	assert.deepEqual(localOf(new Date("2027-10-30T23:20:00Z"), ZONE), { day: "2027-10-31", time: "01:20" });
});

test("days are counted by the calendar, clock changes or not", () => {
	assert.equal(addDays("2027-03-25", 2), "2027-03-27");
	assert.equal(addDays("2027-10-31", 1), "2027-11-01");
	assert.equal(addDays("2028-03-01", -1), "2028-02-29");
	assert.equal(weekdayOf("2027-01-03"), 0);
});

test("only a day that exists is a day", () => {
	assert.equal(isLocalDay("2028-02-29"), true);
	for (const text of ["2027-02-29", "2027-13-01", "2027-1-3", "tomorrow", ""])
		assert.equal(isLocalDay(text), false);
});
