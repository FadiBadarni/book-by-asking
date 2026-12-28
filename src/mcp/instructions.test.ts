import assert from "node:assert/strict";
import { test } from "node:test";
import { createRehearsalShop } from "../shop/rehearsal.ts";
import { instructionsFor } from "./instructions.ts";

test("the model is given the date of every day that can be booked", async () => {
	const told = instructionsFor({
		facts: await createRehearsalShop().facts(),
		now: { day: "2026-12-28", weekday: "Monday", time: "09:13" },
		standing: "signed_out",
		booking: null,
	});
	const days = told.split("\n").find((line) => line.startsWith("DAYS"));
	assert.match(
		days ?? "",
		/: Monday 2026-12-28 \(today\), Tuesday 2026-12-29 \(tomorrow\), Wednesday 2026-12-30,/,
	);
	assert.match(days ?? "", /, Sunday 2027-01-03, Monday 2027-01-04\.$/);
});
