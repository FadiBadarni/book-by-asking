import { z } from "zod";
import { type Refusal, ShopError } from "./types.ts";

/** What the database functions raise, as the message of a P0001 error. */
const RAISED = [
	"not_signed_in",
	"not_approved",
	"already_booked",
	"slot_unavailable",
	"too_late_to_cancel",
	"not_found",
	"invalid_input",
] as const satisfies readonly Refusal[];

/** PostgREST's codes for a token it cannot read, a missing one and an expired one. */
const TOKEN_REFUSED = ["PGRST301", "PGRST302", "PGRST303"];

interface DatabaseError {
	code: string;
	message: string;
}

function shopErrorOf(error: DatabaseError): ShopError {
	const raised = error.code === "P0001" && RAISED.find((reason) => reason === error.message);
	if (raised) return new ShopError(raised, { cause: error });
	if (TOKEN_REFUSED.includes(error.code)) return new ShopError("not_signed_in", { cause: error });
	return new ShopError("unavailable", { cause: error });
}

/** An answer of the database in the shape the caller expects; anything else counts as unavailable. */
export async function read<Shape>(
	shape: z.ZodType<Shape>,
	query: PromiseLike<{ data: unknown; error: DatabaseError | null }>,
): Promise<Shape> {
	const { data, error } = await query;
	if (error) throw shopErrorOf(error);
	const parsed = shape.safeParse(data);
	if (!parsed.success) throw new ShopError("unavailable", { cause: parsed.error });
	return parsed.data;
}

/** Postgres writes a space for the T, and leaves the minutes out of a whole hour's offset. */
function dateOf(text: string): Date {
	return new Date(text.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
}

/** A tstzrange as PostgREST prints it: ["2026-11-05 08:00:00+00","2026-11-05 08:20:00+00") */
const Range = z
	.string()
	.regex(/^\["[^"]+","[^"]+"\)$/)
	.transform((range) => {
		const [start = "", end = ""] = range.slice(2, -2).split('","');
		return { start: dateOf(start), end: dateOf(end) };
	})
	.pipe(z.object({ start: z.date(), end: z.date() }));

export const ShopRow = z.object({
	id: z.string(),
	name: z.string(),
	time_zone: z.string(),
	window_days: z.number(),
	min_notice_minutes: z.number(),
	cancel_cutoff_minutes: z.number(),
});

export const IdRow = z.object({ id: z.string() });

export const ServiceRows = z.array(
	z.object({
		id: z.string(),
		name: z.string(),
		price_agorot: z.number(),
		duration_minutes: z.number(),
		active: z.boolean(),
	}),
);

export const HoursRows = z.array(
	z.object({ weekday: z.number(), start_time: z.string(), end_time: z.string() }),
);

export const ClientRow = z.object({ status: z.enum(["pending", "approved", "blocked"]) });

export const BookingRow = z.object({
	id: z.string(),
	during: Range,
	booking_services: z.array(z.object({ service_id: z.string() })),
});

export const Starts = z.array(z.string().pipe(z.coerce.date()));
