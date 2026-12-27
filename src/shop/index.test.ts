import assert from "node:assert/strict";
import { test } from "node:test";
import { shopFrom } from "./index.ts";

test("without settings the shop is the rehearsal, and an empty line counts as no setting", async () => {
	assert.equal((await shopFrom({}).facts()).name, "صالون التجربة");
	assert.equal((await shopFrom({ SHOP_SLUG: "", SUPABASE_URL: "" }).facts()).name, "صالون التجربة");
});

test("half a configuration names what is missing", () => {
	assert.throws(() => shopFrom({ SHOP_SLUG: "salon" }), /SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY/);
	assert.throws(
		() => shopFrom({ SHOP_SLUG: "salon", SUPABASE_URL: "https://database.test" }),
		/Set SUPABASE_PUBLISHABLE_KEY too/,
	);
	assert.doesNotThrow(() =>
		shopFrom({ SHOP_SLUG: "salon", SUPABASE_URL: "https://database.test", SUPABASE_PUBLISHABLE_KEY: "key" }),
	);
});
