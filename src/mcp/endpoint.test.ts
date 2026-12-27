import assert from "node:assert/strict";
import { test } from "node:test";
import { DELETE, GET, POST } from "../app/api/mcp/route.ts";
import { createRehearsalShop } from "../shop/rehearsal.ts";
import { createEndpoint } from "./endpoint.ts";
import { ADDRESS } from "./test-page.ts";

const LIST = { jsonrpc: "2.0", id: 1, method: "tools/list" };

function post(message: unknown, headers: Record<string, string> = {}): Request {
	return new Request(ADDRESS, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			accept: "application/json, text/event-stream",
			...headers,
		},
		body: typeof message === "string" ? message : JSON.stringify(message),
	});
}

const open = () => createEndpoint({ shop: createRehearsalShop() });

test("the route answers a POST and has no session or stream to offer", async () => {
	const response = await POST(post(LIST));
	assert.equal(response.status, 200);
	assert.equal(response.headers.get("content-type"), "text/event-stream");
	assert.equal(response.headers.get("mcp-session-id"), null);
	assert.match(await response.text(), /"find_times"/);
	for (const other of [GET(), DELETE()]) {
		assert.equal(other.status, 405);
		assert.equal(other.headers.get("allow"), "POST");
	}
});

test("only the site's own pages, and clients outside a browser, are answered", async () => {
	const endpoint = open();
	const from = async (headers: Record<string, string>) => (await endpoint(post(LIST, headers))).status;
	assert.equal(await from({}), 200);
	assert.equal(await from({ origin: "https://salon.test" }), 200);
	assert.equal(await from({ origin: "https://salon.test", host: "10.0.0.1:3010" }), 403);
	assert.equal(
		await from({ origin: "https://salon.test", host: "10.0.0.1:3010", "x-forwarded-host": "salon.test" }),
		200,
	);
	assert.equal(await from({ origin: "https://elsewhere.test" }), 403);
	assert.equal(await from({ origin: "https://salon.test.elsewhere.test" }), 403);
	assert.equal(await from({ origin: "null" }), 403);
});

test("a body over 16 KB is refused, whatever it holds", async () => {
	const endpoint = open();
	const padded = (bytes: number) => JSON.stringify(LIST).padEnd(bytes, " ");
	assert.equal((await endpoint(post(padded(16 * 1024)))).status, 200);
	assert.equal((await endpoint(post(padded(16 * 1024 + 1)))).status, 413);
});

test("what is not one JSON message is refused", async () => {
	const endpoint = open();
	assert.equal((await endpoint(post("{"))).status, 400);
	assert.equal((await endpoint(post([LIST, LIST]))).status, 400);
	assert.equal((await endpoint(post({ hello: "there" }))).status, 400);
});

test("an address gets 60 requests a minute and hears how long to wait", async (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-03T08:00:00Z") });
	const endpoint = open();
	const from = (addresses: string) => endpoint(post(LIST, { "x-forwarded-for": addresses }));
	for (let sent = 0; sent < 60; sent++) assert.equal((await from("203.0.113.7")).status, 200);

	t.mock.timers.tick(20_000);
	// The caller wrote the first address; the last one is the proxy's.
	const refused = await from("198.51.100.1, 203.0.113.7");
	assert.equal(refused.status, 429);
	assert.equal(refused.headers.get("retry-after"), "40");
	assert.equal((await from("203.0.113.8")).status, 200);

	t.mock.timers.tick(40_000);
	assert.equal((await from("203.0.113.7")).status, 200);
});
