import assert from "node:assert/strict";
import test from "node:test";
import { stretchOf } from "./stretch.ts";

const drawn = (line: string) => {
	const { lead, word, trail } = stretchOf(line);
	const reach = {
		join: () => word.kind === "join" && `${word.before}ـــ${word.after}`,
		wide: () => word.kind === "wide" && `${word.before}<${word.letter}>${word.after}`,
		after: () => `${word.before} ___`,
	}[word.kind]();
	return [...lead, reach, ...trail].join(" ");
};

test("Arabic stretches between joined letters of the last word, after a toothed letter when it has one", () => {
	assert.equal(drawn("أنا والولدين"), "أنا والولديـــن");
	assert.equal(drawn("اليوم"), "اليـــوم");
	assert.equal(drawn("عالخمسة"), "عالخمســـة");
	assert.equal(drawn("بعد الشغل"), "بعد الشـــغل");
	assert.equal(drawn("الخميس"), "الخميـــس");
	assert.equal(drawn("يوم الأحد دور"), "يوم الأحـــد دور");
});

test("a lam and its alef are never parted, and vowel marks stay on their letter", () => {
	assert.equal(drawn("لا"), "لا ___");
	assert.equal(drawn("يومُ الخميسُ"), "يومُ الخميـــسُ");
	assert.equal(drawn("بُد"), "بُـــد");
});

test("Hebrew widens the last letter that scribes widen", () => {
	assert.equal(drawn("אני ושני הבנים"), "אני ושני הבני<ם>");
	assert.equal(drawn("אחרי חמש"), "אחרי <ח>מש");
	assert.equal(drawn("מחר"), "מח<ר>");
	assert.equal(drawn("יום שני"), "יו<ם> שני");
});

test("a line that can do neither is followed by the stroke", () => {
	assert.equal(drawn("17:20"), "17:20 ___");
	assert.equal(drawn("tomorrow"), "tomorrow ___");
	assert.equal(drawn(""), " ___");
});
