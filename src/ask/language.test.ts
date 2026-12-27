import assert from "node:assert/strict";
import test from "node:test";
import { createRehearsalShop } from "../shop/rehearsal.ts";
import { namesOf } from "./language.ts";

test("services go by their name in the page's language, and by the shop's own when they have no other", async () => {
	const facts = await createRehearsalShop().facts();
	const both = [{ id: "beard-trim" }, { id: "cut" }];
	assert.equal(namesOf(both, facts, "ar"), "حلاقة عادية + تحديد اللحية");
	assert.equal(namesOf(both, facts, "he"), "תספורת + עיצוב זקן");
	const services = facts.services.map(({ hebrew: _, ...service }) => service);
	assert.equal(namesOf(both, { ...facts, services }, "he"), "حلاقة عادية + تحديد اللحية");
});
