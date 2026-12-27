import assert from "node:assert/strict";
import { test } from "node:test";
import { COPY, problemText, weekdayUnder } from "./copy.ts";

const TUESDAY = "2026-12-29";
const SATURDAY = "2027-01-02";

test("a weekday stands under words that do not name it, in either language", () => {
	const { ar, he } = COPY;
	assert.equal(weekdayUnder("بكرا", TUESDAY, ar), "الثلاثاء");
	assert.equal(weekdayUnder("يوم الثلاثاء", TUESDAY, ar), null);
	assert.equal(weekdayUnder("מחר", TUESDAY, he), "יום שלישי");
	assert.equal(weekdayUnder("ביום שלישי", TUESDAY, he), null);
	assert.equal(weekdayUnder("בשבת", SATURDAY, he), null);
});

test("the reason for a time tells how the hours were understood", () => {
	const { ar, he } = COPY;
	assert.equal(ar.best({ near: "17:00" }), "أقرب موعد إلى 17:00");
	assert.equal(ar.best({ from: "17:00" }), "أول موعد من الساعة 17:00");
	assert.equal(ar.best({}), "أقرب موعد متاح");
	assert.equal(he.none({ from: "17:00", to: "17:01" }), "אין תור ב־17:00.");
	assert.equal(he.none({ from: "16:00", to: "18:00" }), "אין תור בין 16:00 ל־18:00.");
});

test("a Hebrew sentence says a weekday with its letter before it, and today without", () => {
	const { he } = COPY;
	assert.equal(he.book("יום שלישי", "17:20"), "לקבוע ביום שלישי ב־17:20");
	assert.equal(he.book("היום", "11:00"), "לקבוע היום ב־11:00");
	assert.equal(problemText({ day: SATURDAY, problem: "full" }, "2026-12-27", he), "אין תורים פנויים בשבת.");
});
