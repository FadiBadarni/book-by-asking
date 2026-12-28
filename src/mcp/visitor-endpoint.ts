import { z } from "zod";
import { isLocalDay } from "../shop/dates.ts";
import { APPROVED_TOKEN, createRehearsalShop } from "../shop/rehearsal.ts";
import type { Booking, Shop } from "../shop/types.ts";
import { type AnswerOptions, createAnswer } from "./endpoint.ts";

const COOKIE = "sample-booking";

/** As long as the shop books ahead. */
const DAYS_KEPT = 8;

const Kept = z.object({
	services: z.array(z.string()),
	day: z.string().refine(isLocalDay),
	time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

/** An invented shop for one visitor, with the booking their browser brought along. */
function shopFor(cookies: string | null, now?: () => Date): Shop {
	const [, value] = new RegExp(`(?:^|; )${COOKIE}=([^;]+)`).exec(cookies ?? "") ?? [];
	try {
		if (value) return createRehearsalShop({ now, kept: Kept.parse(JSON.parse(decodeURIComponent(value))) });
	} catch {
		// A visitor can write anything into a cookie. What this shop cannot have booked counts as nothing.
	}
	return createRehearsalShop({ now });
}

function cookieFor(booking: Booking | null): string {
	const kept = booking && {
		services: booking.services.map(({ id }) => id),
		day: booking.day,
		time: booking.time,
	};
	const value = kept ? encodeURIComponent(JSON.stringify(kept)) : "";
	const seconds = kept ? DAYS_KEPT * 24 * 60 * 60 : 0;
	return `${COOKIE}=${value}; Path=/api/mcp; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`;
}

/**
 * Serves the invented shop to the public. Every visitor has it to themselves and their booking stays in
 * their own browser: nobody takes a time from anybody else, and it is still there when another server,
 * or one that has just started, answers next.
 */
export function createVisitorEndpoint(options: AnswerOptions = {}) {
	const answer = createAnswer(options);
	const customer = { token: APPROVED_TOKEN };

	return async function answerVisitor(request: Request): Promise<Response> {
		const shop = shopFor(request.headers.get("cookie"), options.now);
		const before = await shop.myBooking(customer);
		const response = await answer(request, shop);
		// The answer is on its way before the tool has run, and the cookie has to go ahead of it.
		const body = await response.text();
		const after = await shop.myBooking(customer);

		const headers = new Headers(response.headers);
		if (after?.id !== before?.id) headers.set("set-cookie", cookieFor(after));
		return new Response(body || null, { status: response.status, headers });
	};
}
