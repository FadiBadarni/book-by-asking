import assert from "node:assert/strict";
import { test } from "node:test";
import { cut } from "../ask/heard.ts";
import { groupsOf } from "./gloss.ts";

const groups = (sentence: string, heard: Parameters<typeof cut>[1]) =>
	groupsOf(cut(sentence, heard) ?? []).map(({ text, explains }) => [text, ...explains]);

test("words that settled one thing stand together, and each cut word alone", () => {
	assert.deepEqual(
		groups("hi there me and my two boys Tuesday", { service: ["me and my two boys"], day: ["Tuesday"] }),
		[["hi"], ["there"], ["me and my two boys", "service"], ["Tuesday", "day"]],
	);
});

test("a thing said in two places is explained once, under the longer one", () => {
	assert.deepEqual(
		groups("a cut today for my two boys", { service: ["a cut", "for my two boys"], day: ["today"] }),
		[["a cut"], ["today", "day"], ["for my two boys", "service"]],
	);
});

test("words that settled two things carry both meanings", () => {
	assert.deepEqual(groups("tonight please", { day: ["tonight"], time: ["tonight"] }), [
		["tonight", "day", "time"],
		["please"],
	]);
});
