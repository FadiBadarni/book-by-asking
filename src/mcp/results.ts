import type { ClockTime, LocalDay, Refusal, Standing } from "../shop/types.ts";

/**
 * What each tool answers, as JSON. The model reads it to choose its words; the page reads the same
 * JSON to draw times, prices and bookings, so nothing a customer can book comes from the model.
 */
export interface ServiceLine {
	id: string;
	name: string;
	price: number;
}

export interface DayTimes {
	day: LocalDay;
	/** In English, for the model; the page writes its own. */
	weekday: string;
	times: ClockTime[];
	/** How many more fit that day than `times` shows. */
	more: number;
}

/** Why a day the customer named has no time to offer. */
export type DayProblem = "closed" | "full" | "past" | "too_far";

export interface FoundTimes {
	kind: "times";
	services: ServiceLine[];
	total: number;
	/** False when nothing fits and `days` holds the nearest times instead. */
	fits: boolean;
	/** The time that suits them most, which the page puts forward. Null when nothing fits. */
	best: { day: LocalDay; weekday: string; time: ClockTime } | null;
	days: DayTimes[];
	/** The named days with nothing to offer, and why. */
	problems: { day: LocalDay; weekday: string; problem: DayProblem }[];
}

export interface BookingLine {
	services: ServiceLine[];
	total: number;
	day: LocalDay;
	weekday: string;
	time: ClockTime;
}

export interface BookedResult {
	kind: "booked";
	booking: BookingLine;
}

export interface RefusedResult {
	kind: "refused";
	reason: Refusal;
	/** The booking that stands in the way, for already_booked. */
	booking?: BookingLine;
	/** The nearest free times, for slot_unavailable. */
	nearest?: DayTimes[];
}

export interface CancelledResult {
	kind: "cancelled";
	booking: BookingLine;
}

export interface MyBookingResult {
	kind: "my_booking";
	standing: Standing;
	booking: BookingLine | null;
}

export type ToolAnswer = FoundTimes | BookedResult | RefusedResult | CancelledResult | MyBookingResult;
