import { McpToolSource } from "@tensorpass/aiconnect";
import { instantOf } from "../shop/dates.ts";
import type { ClockTime, LocalDay, Standing } from "../shop/types.ts";
import { type createEndpoint, onlyPost } from "./endpoint.ts";
import type { ToolAnswer } from "./results.ts";

export const ADDRESS = "https://salon.test/api/mcp";

/** Two customers the shop approved, and one of every other standing. The token is the key. */
export const CUSTOMERS: ReadonlyMap<string, Standing> = new Map([
	["token-of-first", "approved"],
	["token-of-second", "approved"],
	["token-of-pending", "pending"],
	["token-of-blocked", "blocked"],
	["token-of-stranger", "not_joined"],
]);

/** A clock on the shop's wall that a test sets. */
export function wallClock(day: LocalDay, time: ClockTime) {
	let at = instantOf(day, time, "Asia/Jerusalem") as Date;
	return {
		now: () => at,
		set(later: ClockTime) {
			at = instantOf(day, later, "Asia/Jerusalem") as Date;
		},
	};
}

/** The page's side of the connection: AI Connect's own client, with the endpoint for a network. */
export function openPage(endpoint: ReturnType<typeof createEndpoint>, token: string | null = null) {
	/** Everything the endpoint sent back, as it travelled. */
	const received: string[] = [];
	const source = new McpToolSource(ADDRESS, "test-page", {
		announce: false,
		async fetch(url, init) {
			const request = new Request(url, init);
			request.headers.set("origin", new URL(ADDRESS).origin);
			if (token) request.headers.set("authorization", `Bearer ${token}`);
			const response = request.method === "POST" ? await endpoint(request) : onlyPost();
			received.push(await response.clone().text());
			return response;
		},
	});
	return {
		received,
		tools: () => source.listTools(),
		async call(name: string, args: Record<string, unknown> = {}): Promise<ToolAnswer> {
			return JSON.parse(String(await source.callTool(name, args)));
		},
	};
}
