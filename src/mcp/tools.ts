import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
	CallToolRequestSchema,
	type CallToolResult,
	ListToolsRequestSchema,
	type Tool,
	type ToolAnnotations,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { dateOf, isLocalDay, namedDay } from "../shop/dates.ts";
import { MAX_SERVICES } from "../shop/services.ts";
import { type Caller, type Shop, ShopError, type Standing } from "../shop/types.ts";
import { bookTime, cancelBooking, myBooking } from "./bookings.ts";
import { findTimes } from "./find-times.ts";
import { HOW_MANY } from "./instructions.ts";
import type { RefusedResult, ToolAnswer } from "./results.ts";
import { describeShop, type ShopFactsResult } from "./shop-facts.ts";

export interface ToolServerOptions {
	shop: Shop;
	caller: Caller;
	now: () => Date;
}

interface ToolSpec<Input extends z.ZodObject> {
	name: string;
	title: string;
	description: string;
	input: Input;
	annotations: ToolAnnotations;
	/** Who finds the tool in the list. Whether a call goes through is the shop's decision. */
	listedFor(standing: Standing): boolean;
	run(input: z.output<Input>): Promise<ToolAnswer | ShopFactsResult>;
}

const READS: ToolAnnotations = { readOnlyHint: true, openWorldHint: false };

const everyone = () => true;
const signedIn = (standing: Standing) => standing !== "signed_out";
const approved = (standing: Standing) => standing === "approved";

const Day = z
	.string()
	.regex(/^\d{4}-\d{2}-\d{2}$/)
	.refine(isLocalDay, "Not a day that exists")
	.describe("A day at the shop, YYYY-MM-DD");
/**
 * A day to search. Its weekday in front says a second time which day is meant, so a model that got the
 * date wrong hears of it, and the customer is not shown another day than theirs.
 */
const DayMeant = z
	.string()
	.regex(/^((Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day )?\d{4}-\d{2}-\d{2}$/)
	.refine((text) => isLocalDay(dateOf(text)), { error: "Not a day that exists", abort: true })
	.refine((text) => text === dateOf(text) || text === namedDay(dateOf(text)), {
		error: ({ input }) =>
			`That date is ${namedDay(dateOf(String(input)))}. Take the day the customer named from the list of days.`,
	});
const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const Services = z
	.array(z.string().min(1).max(36))
	.min(1)
	.max(MAX_SERVICES)
	.refine((ids) => !ids.includes(HOW_MANY), {
		error:
			"They did not say how many children get a cut. Ask them that in one short question, in their language, and search once they answered.",
	})
	.describe(
		`Service ids exactly as the shop lists them, not names, and none twice. Two are done back to back. For a cut with children when the customer did not say how many, give ${HOW_MANY} alone.`,
	);
/** An empty list or quote says nothing, and is no reason to refuse a search. */
const Quotes = z.array(z.string().max(80)).max(3).optional();

const NoInput = z.object({});

const FindTimesInput = z.object({
	services: Services,
	days: z
		.array(DayMeant)
		.max(14)
		.optional()
		.describe(
			'The days the customer named, copied from the list of days with the weekday: "Tuesday 2027-01-05". Leave out when they named none, to search every bookable day.',
		),
	from: Time.optional().describe("Earliest start, HH:MM on a 24 hour clock. Leave out for no limit."),
	to: Time.optional().describe("Starts before this time, HH:MM. Leave out for no limit."),
	near: Time.optional().describe(
		"The one hour they named, HH:MM, when a time close to it will do. Used instead of from and to.",
	),
	heard: z
		.object({ service: Quotes, day: Quotes, time: Quotes })
		.optional()
		.describe(
			"The customer's own words, copied letter for letter, that led to each choice. Take every word that carries it, including the one that names the service (cut, beard), and leave out greetings and filler. Words that stand apart are separate quotes. Leave a part out when they said nothing about it.",
		),
});

const BookTimeInput = z.object({
	services: Services,
	day: Day,
	time: Time.describe("A start that find_times returned for that day, HH:MM"),
});

const CancelBookingInput = z.object({
	day: Day,
	time: Time.describe("The start of the booking to cancel, HH:MM"),
});

/** A failure's kind alone: messages can quote what the customer sent. */
function kindOf(error: unknown): string {
	const cause = error instanceof ShopError ? (error.cause ?? error) : error;
	const { code, name } = Object(cause) as { code?: unknown; name?: unknown };
	return String(code || name || "unknown");
}

function refusal(tool: string, error: unknown): RefusedResult {
	const reason = error instanceof ShopError ? error.reason : "unavailable";
	if (reason === "unavailable") console.error(`${tool} is unavailable: ${kindOf(error)}`);
	return { kind: "refused", reason };
}

function text(content: string, isError = false): CallToolResult {
	return { content: [{ type: "text", text: content }], ...(isError && { isError }) };
}

/** Ties a tool's listing to its run, so that `run` only ever sees input its schema let through. */
function tool<Input extends z.ZodObject>({ input, listedFor, run, ...about }: ToolSpec<Input>) {
	const listing: Tool = { ...about, inputSchema: z.toJSONSchema(input) as Tool["inputSchema"] };
	async function call(args: unknown): Promise<CallToolResult> {
		const parsed = input.safeParse(args ?? {});
		// Marked as an error, so the model corrects its call instead of explaining it to the customer.
		if (!parsed.success) return text(z.prettifyError(parsed.error), true);
		const answer = await run(parsed.data).catch((error) => refusal(about.name, error));
		return text(JSON.stringify(answer));
	}
	return { listing, listedFor, call };
}

function toolsOf({ shop, caller, now }: ToolServerOptions) {
	return [
		tool({
			name: "shop_facts",
			title: "Shop facts",
			description:
				"The barbershop's services with ids and prices in shekels, its opening hours and booking rules, and the day, weekday and time there now. Read it once before the other tools, unless you were already given these facts.",
			input: NoInput,
			annotations: READS,
			listedFor: everyone,
			run: async () => describeShop(await shop.facts(), now()),
		}),
		tool({
			name: "find_times",
			title: "Find free times",
			description:
				"Free start times for the services a customer wants. Limit the days and hours only as far as they did. `best` is the time that suits them most. When `fits` is false nothing matched, and `days` holds the nearest free times instead. `problems` says why a named day has none: closed, full, past or too_far. `more` counts the times of a day that are not shown.",
			input: FindTimesInput,
			annotations: READS,
			listedFor: everyone,
			run: ({ heard: _, days, ...query }) =>
				findTimes(shop, { ...query, ...(days && { days: days.map(dateOf) }) }, now()),
		}),
		tool({
			name: "my_booking",
			title: "My booking",
			description:
				"The signed in customer's upcoming booking, or null, and their standing with the shop: only an approved customer can book.",
			input: NoInput,
			annotations: READS,
			listedFor: signedIn,
			run: () => myBooking(shop, caller),
		}),
		tool({
			name: "book_time",
			title: "Book a time",
			description:
				"Books a free time for the customer, once they asked for it. The booking is made only when the answer is `booked`. A customer holds one upcoming booking: `already_booked` comes with the one they have, and `slot_unavailable` with the nearest free times.",
			input: BookTimeInput,
			annotations: {
				readOnlyHint: false,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
			listedFor: approved,
			run: (wanted) => bookTime(wanted, shop, caller, now()),
		}),
		tool({
			name: "cancel_booking",
			title: "Cancel my booking",
			description:
				"Cancels the customer's upcoming booking, once they asked for it. Give the day and time of the booking they mean: `not_found` means they hold no booking then, and `too_late_to_cancel` that it starts too soon.",
			input: CancelBookingInput,
			annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
			listedFor: approved,
			run: (booking) => cancelBooking(booking, shop, caller),
		}),
	];
}

/**
 * The shop's tools for one caller. McpServer calls only what it lists; here a tool can be missing
 * from a customer's list and still answer a call with a refusal their model can explain, so the two
 * requests are handled on Server itself.
 */
export function createToolServer(options: ToolServerOptions): Server {
	const { shop, caller } = options;
	const tools = toolsOf(options);
	const server = new Server({ name: "book-by-asking", version: "0.1.0" }, { capabilities: { tools: {} } });

	server.setRequestHandler(ListToolsRequestSchema, async () => {
		const standing = await shop.standing(caller);
		return { tools: tools.filter((each) => each.listedFor(standing)).map((each) => each.listing) };
	});

	server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
		const called = tools.find((each) => each.listing.name === params.name);
		return called ? called.call(params.arguments) : text("There is no such tool", true);
	});

	return server;
}
