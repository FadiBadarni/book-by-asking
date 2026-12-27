import { clockTimeOf, minutesOf } from "../shop/dates.ts";
import {
	type Booking,
	type Caller,
	type ClockTime,
	type LocalDay,
	type Refusal,
	type Shop,
	ShopError,
} from "../shop/types.ts";
import { findTimes } from "./find-times.ts";
import { bookingLine } from "./lines.ts";
import type { BookedResult, CancelledResult, DayTimes, MyBookingResult, RefusedResult } from "./results.ts";

export interface WantedTime {
	services: readonly string[];
	day: LocalDay;
	time: ClockTime;
}

/** Refusals that leave open whether this very booking was already made. */
const OPEN: readonly Refusal[] = ["already_booked", "slot_unavailable", "unavailable"];

function isWanted(booking: Booking, { services, day, time }: WantedTime): boolean {
	return (
		booking.day === day &&
		booking.time === time &&
		booking.services.length === services.length &&
		booking.services.every(({ id }) => services.includes(id))
	);
}

/** The free times around one that is gone: that day's closest, and the same time on the next days. */
async function nearestTo({ services, day, time }: WantedTime, shop: Shop, now: Date): Promise<DayTimes[]> {
	const range = { from: time, to: clockTimeOf(minutesOf(time) + 1) };
	return (await findTimes(shop, { services, days: [day], ...range }, now)).days;
}

/**
 * Books a time. One approved call can arrive two or three times within milliseconds, and each copy
 * has to hear the same answer. A customer holds one booking, so what they hold after a refusal tells:
 * the wanted booking means another copy made it. Overlapping copies can be refused for the slot as
 * well as for the booking, depending on which of its rules the database reaches first.
 */
export async function bookTime(
	wanted: WantedTime,
	shop: Shop,
	caller: Caller,
	now: Date,
): Promise<BookedResult | RefusedResult> {
	try {
		const booking = await shop.book(caller, wanted.services, wanted.day, wanted.time);
		return { kind: "booked", booking: bookingLine(booking) };
	} catch (error) {
		if (!(error instanceof ShopError) || !OPEN.includes(error.reason)) throw error;
		const held = await shop.myBooking(caller);
		if (held && isWanted(held, wanted)) return { kind: "booked", booking: bookingLine(held) };
		if (held) return { kind: "refused", reason: "already_booked", booking: bookingLine(held) };
		if (error.reason !== "slot_unavailable") throw error;
		return { kind: "refused", reason: error.reason, nearest: await nearestTo(wanted, shop, now) };
	}
}

/** Cancels the booking at this day and time, and no other the customer may hold by now. */
export async function cancelBooking(
	{ day, time }: Pick<WantedTime, "day" | "time">,
	shop: Shop,
	caller: Caller,
): Promise<CancelledResult> {
	const held = await shop.myBooking(caller);
	if (held?.day !== day || held.time !== time) throw new ShopError("not_found");
	try {
		await shop.cancel(caller, held.id);
	} catch (error) {
		// Gone since it was read a moment ago: another copy of this call cancelled it.
		if (!(error instanceof ShopError) || error.reason !== "not_found") throw error;
	}
	return { kind: "cancelled", booking: bookingLine(held) };
}

export async function myBooking(shop: Shop, caller: Caller): Promise<MyBookingResult> {
	const [standing, booking] = await Promise.all([shop.standing(caller), shop.myBooking(caller)]);
	return { kind: "my_booking", standing, booking: booking && bookingLine(booking) };
}
