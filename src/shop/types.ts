/** A calendar day in the shop's time zone, 'YYYY-MM-DD'. */
export type LocalDay = string;

/** A wall clock time in the shop's time zone, 'HH:MM'. */
export type ClockTime = string;

export interface Service {
	/** Short and stable, so a model copies it without mistakes. */
	id: string;
	name: string;
	/** What the shop calls it in Hebrew, where it has such a name. */
	hebrew?: string;
	/** What it is in English, as it stands inside a sentence, for readers who know neither of the page's languages. */
	english?: string;
	/** In shekels. */
	price: number;
	/** How much of the day it takes. Cuts run early or late, so no finishing time is ever shown. */
	minutes: number;
}

/** One opening period; weekday 0 is Sunday. */
export interface OpenPeriod {
	weekday: number;
	from: ClockTime;
	to: ClockTime;
}

export interface ShopFacts {
	name: string;
	timeZone: string;
	/** How many days can be booked, today included. */
	windowDays: number;
	/** A booking starts at least this long from now. */
	noticeMinutes: number;
	/** A customer cancels up to this long before the start. */
	cancelMinutes: number;
	/** The most services one booking holds, back to back. */
	maxServices: number;
	services: Service[];
	open: OpenPeriod[];
}

export interface Booking {
	id: string;
	services: Service[];
	day: LocalDay;
	time: ClockTime;
}

/** Where a customer stands with the shop, which approves each new customer once. */
export type Standing = "signed_out" | "not_joined" | "pending" | "approved" | "blocked";

/** Who is asking. The page attaches the token to the request; the model never sees it. */
export interface Caller {
	token: string | null;
}

export type Refusal =
	| "not_signed_in"
	| "not_approved"
	| "already_booked"
	| "slot_unavailable"
	| "too_late_to_cancel"
	| "not_found"
	| "invalid_input"
	| "unavailable";

export class ShopError extends Error {
	readonly reason: Refusal;

	constructor(reason: Refusal, options?: ErrorOptions) {
		super(reason, options);
		this.name = "ShopError";
		this.reason = reason;
	}
}

/**
 * A shop as the tools see it. Every rule (free times, approval, one booking per customer, the
 * cancelling limit) is checked behind this interface, never by the page or the model. Failures
 * are thrown as ShopError.
 */
export interface Shop {
	facts(): Promise<ShopFacts>;
	/** Free starts on `day` for these services done back to back, earliest first. */
	freeTimes(serviceIds: readonly string[], day: LocalDay): Promise<ClockTime[]>;
	standing(caller: Caller): Promise<Standing>;
	/** The customer's upcoming booking, or null. */
	myBooking(caller: Caller): Promise<Booking | null>;
	book(caller: Caller, serviceIds: readonly string[], day: LocalDay, time: ClockTime): Promise<Booking>;
	cancel(caller: Caller, bookingId: string): Promise<void>;
}
