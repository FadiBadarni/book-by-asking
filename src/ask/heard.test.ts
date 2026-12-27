import assert from "node:assert/strict";
import test from "node:test";
import { cut, keptFor } from "./heard.ts";

const kept = (sentence: string, heard: Parameters<typeof cut>[1]) =>
	cut(sentence, heard)
		?.filter(({ parts }) => parts.length)
		.map(({ text }) => text);

test("the quoted words stay and every other word is cut", () => {
	const words = cut("مرحبا، بدي أحلق أنا والولدين اليوم بعد الشغل إذا في محل، يعني عالخمسة هيك", {
		service: ["أحلق أنا والولدين"],
		day: ["اليوم"],
		time: ["عالخمسة"],
	});
	assert.ok(words);
	assert.deepEqual(
		words.filter(({ parts }) => !parts.length).map(({ text }) => text),
		["مرحبا،", "بدي", "بعد", "الشغل", "إذا", "في", "محل،", "يعني", "هيك"],
	);
	assert.equal(keptFor(words, "service"), "أحلق أنا والولدين");
	assert.equal(keptFor(words, "time"), "عالخمسة");
});

test("punctuation, vowel marks and glued letters do not hide a quote", () => {
	assert.deepEqual(
		kept("אני ושני הבנים, היום אחרי חמש!", { service: ["אני ושני הבנים"], time: ["אחרי חמש"] }),
		["אני", "ושני", "הבנים,", "אחרי", "חמש!"],
	);
	assert.deepEqual(kept("بكرا عالخمسة", { time: ["الخمسة"] }), ["عالخمسة"]);
	assert.deepEqual(kept("يومُ الخميس", { day: ["يوم الخميس"] }), ["يومُ", "الخميس"]);
});

test("words the customer never wrote are not shown as understood", () => {
	assert.equal(cut("Tomorrow please", { service: ["a haircut"] }), null);
	assert.deepEqual(kept("Tomorrow please", { service: ["a haircut"], day: ["tomorrow"] }), ["Tomorrow"]);
	assert.equal(cut("Tomorrow please", {}), null);
	assert.equal(cut("Tomorrow please", { day: [" , "] }), null);
});

test("one word may settle two things", () => {
	const words = cut("me tonight", { service: ["me"], day: ["tonight"], time: ["tonight"] });
	assert.deepEqual(words?.[1]?.parts, ["day", "time"]);
});

test("words said in two places about one thing all stay", () => {
	const words = cut("I need a cut today, for my two boys too", {
		service: ["a cut", "my two boys"],
		day: ["today"],
	});
	assert.ok(words);
	assert.equal(keptFor(words, "service"), "a cut my two boys");
	assert.equal(keptFor(words, "day"), "today");
});
