import type { ToolSource } from "@tensorpass/aiconnect";
import type { McpToolSource } from "@tensorpass/aiconnect/mcp";
import type { Hours } from "../mcp/hours.ts";
import type { ToolAnswer } from "../mcp/results.ts";
import { dateOf } from "../shop/dates.ts";
import type { LocalDay } from "../shop/types.ts";
import type { Heard } from "./heard.ts";

/** What a search asks for. The model fills it from a sentence, the page from a tap. */
export interface Search extends Hours {
	services: string[];
	days?: LocalDay[];
}

/**
 * All the customer's model is offered. Cancelling and reading a booking stay with the page's own
 * buttons, so a sentence can never do them.
 */
const FOR_THE_MODEL: ReadonlySet<string> = new Set(["find_times", "book_time"]);

/** A tool's answer, or null for text that is not one, such as an error the kit wrote. */
export function readAnswer(result: unknown): ToolAnswer | null {
	if (typeof result !== "string") return null;
	try {
		const answer: unknown = JSON.parse(result);
		return typeof answer === "object" && answer !== null && "kind" in answer ? (answer as ToolAnswer) : null;
	} catch {
		return null;
	}
}

/** The search a call to find_times made, and the words it quoted for it. */
export function readSearch(args: Record<string, unknown>): { search: Search; heard: Heard } {
	const { heard, days, ...search } = args as unknown as Search & { heard?: Heard };
	return { search: { ...search, ...(days && { days: days.map(dateOf) }) }, heard: heard ?? {} };
}

export interface ShopTools {
	forModel: ToolSource;
	/** Calls a tool from the page, with no model in between. Throws when the shop cannot be reached. */
	call(name: string, args: Record<string, unknown>): Promise<ToolAnswer>;
	/** Loads the connection ahead of its first use, once the page itself stands. */
	prepare(): void;
	/** To be told of every sign in and sign out, which change the tools a customer has. */
	customerChanged(): void;
}

/** The shop's tools, with the customer's token on each request, where no model can read it. */
export function createShopTools(token: () => string | null): ShopTools {
	const withToken = (url: string | URL, init?: RequestInit) => {
		const headers = new Headers(init?.headers);
		const mine = token();
		if (mine) headers.set("authorization", `Bearer ${mine}`);
		return fetch(url, { ...init, headers });
	};

	/** The kit's connection. Its library weighs more than the rest of the page, so it comes after it. */
	let connection: Promise<McpToolSource> | null = null;
	const connect = () => {
		connection ??= import("@tensorpass/aiconnect/mcp").then(
			({ McpToolSource }) => new McpToolSource("/api/mcp", "booking-page", { fetch: withToken }),
			(error: unknown) => {
				// Lost on the way: the next call loads it again.
				connection = null;
				throw error;
			},
		);
		return connection;
	};

	return {
		forModel: {
			listTools: async (options) => {
				const tools = await (await connect()).listTools(options);
				return tools.filter(({ name }) => FOR_THE_MODEL.has(name));
			},
			callTool: async (name, args, options) => (await connect()).callTool(name, args, options),
		},
		call: async (name, args) => {
			const answer = readAnswer(await (await connect()).callTool(name, args));
			if (!answer) throw new Error(`${name} gave no answer the page can read`);
			return answer;
		},
		// Whoever calls a tool next hears of a failure.
		prepare: () => void connect().catch(() => {}),
		customerChanged: () => void connection?.then((source) => source.authorizationChanged()).catch(() => {}),
	};
}
