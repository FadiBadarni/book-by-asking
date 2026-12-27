import assert from "node:assert/strict";
import test from "node:test";
import { stretchPoint } from "./stretch.ts";

const stretched = (line: string) => {
	const at = stretchPoint(line);
	return at === null ? null : `${line.slice(0, at)}ـــ${line.slice(at)}`;
};

test("a line stretches inside its last word, after a toothed letter when it has one", () => {
	assert.equal(stretched("أنا والولدين"), "أنا والولديـــن");
	assert.equal(stretched("اليوم"), "اليـــوم");
	assert.equal(stretched("عالخمسة"), "عالخمســـة");
	assert.equal(stretched("بعد الشغل"), "بعد الشـــغل");
	assert.equal(stretched("الخميس"), "الخميـــس");
});

test("letters that do not join, and a lam with its alef, are never parted", () => {
	assert.equal(stretched("دور"), null);
	assert.equal(stretched("17:20"), null);
	assert.equal(stretched("لا"), null);
	assert.equal(stretched("يوم الأحد دور"), "يوم الأحـــد دور");
	assert.equal(stretched("היום"), null);
});

test("vowel marks stay on their letter", () => {
	assert.equal(stretched("يومُ الخميسُ"), "يومُ الخميـــسُ");
	assert.equal(stretched("بُد"), "بُـــد");
});
