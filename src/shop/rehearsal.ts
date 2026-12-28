import { createHash, randomUUID } from "node:crypto";
import { addDays, clockTimeOf, instantOf, localOf, minutesOf, weekdayOf } from "./dates.ts";
import { MAX_SERVICES, minutesTogether, servicesOf } from "./services.ts";
import {
	type Booking,
	type Caller,
	type ClockTime,
	type LocalDay,
	type OpenPeriod,
	type Service,
	type Shop,
	ShopError,
	type ShopFacts,
	type Standing,
} from "./types.ts";

export const APPROVED_TOKEN = "rehearsal-approved";
export const PENDING_TOKEN = "rehearsal-pending";

/** A booking as it is written down outside the shop. */
export interface KeptBooking {
	services: string[];
	day: LocalDay;
	time: ClockTime;
}

export interface RehearsalOptions {
	now?: () => Date;
	/** Where each token's customer stands. A token that is not here belongs to nobody. */
	customers?: ReadonlyMap<string, Standing>;
	/** The times other people hold on a day, one step each. */
	taken?: (day: LocalDay) => readonly ClockTime[];
	/** What the approved customer has booked before. */
	kept?: KeptBooking;
}

const MINUTE_MS = 60_000;

/** Between one bookable start and the next. */
const STEP_MINUTES = 20;

const FACTS: ShopFacts = {
	name: "صالون التجربة",
	timeZone: "Asia/Jerusalem",
	windowDays: 8,
	noticeMinutes: 20,
	cancelMinutes: 60,
	maxServices: MAX_SERVICES,
	services: [
		{ id: "cut", name: "حلاقة عادية", hebrew: "תספורת", english: "a haircut", price: 75, minutes: 20 },
		{
			id: "kids-cut",
			name: "حلاقة للأطفال",
			hebrew: "תספורת ילדים",
			english: "a children's haircut",
			price: 55,
			minutes: 20,
		},
		{
			id: "cut-one-child",
			name: "حلاقة + ولد",
			hebrew: "תספורת + ילד",
			english: "a haircut with one child",
			price: 125,
			minutes: 40,
		},
		{
			id: "cut-two-children",
			name: "حلاقة + ولدين",
			hebrew: "תספורת + שני ילדים",
			english: "a haircut with two children",
			price: 175,
			minutes: 60,
		},
		{
			id: "cut-skin-clean",
			name: "تنظيف بشرة + حلاقة",
			hebrew: "ניקוי פנים + תספורת",
			english: "skin cleaning and a haircut",
			price: 140,
			minutes: 20,
		},
		{
			id: "skin-clean-steam",
			name: "تنظيف بشرة + بخار",
			hebrew: "ניקוי פנים + אדים",
			english: "skin cleaning and steam",
			price: 160,
			minutes: 60,
		},
		{
			id: "beard-trim",
			name: "تحديد اللحية",
			hebrew: "עיצוב זקן",
			english: "a beard trim",
			price: 30,
			minutes: 20,
		},
		{
			id: "hair-straighten",
			name: "تمليس الشعر",
			hebrew: "החלקת שיער",
			english: "hair straightening",
			price: 180,
			minutes: 40,
		},
		{
			id: "beard-straighten",
			name: "تمليس اللحية",
			hebrew: "החלקת זקן",
			english: "beard straightening",
			price: 90,
			minutes: 20,
		},
		{
			id: "hair-dye",
			name: "صبغة الشعر",
			hebrew: "צביעת שיער",
			english: "hair dye",
			price: 110,
			minutes: 20,
		},
		{
			id: "beard-dye",
			name: "صبغة اللحية",
			hebrew: "צביעת זקן",
			english: "beard dye",
			price: 45,
			minutes: 20,
		},
	],
	open: [0, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, from: "11:00", to: "19:00" })),
};

/** The starts of a period from which `minutes` still end by its close. */
function startsIn({ from, to }: OpenPeriod, minutes: number): ClockTime[] {
	const starts: ClockTime[] = [];
	for (let start = minutesOf(from); start + minutes <= minutesOf(to); start += STEP_MINUTES) {
		starts.push(clockTimeOf(start));
	}
	return starts;
}

function startsOn(day: LocalDay, minutes: number): ClockTime[] {
	return FACTS.open
		.filter((period) => period.weekday === weekdayOf(day))
		.flatMap((period) => startsIn(period, minutes));
}

/** How much of each weekday other people hold, Sunday first: the week fills up towards Friday. */
const BUSY_SHARE = [0.3, 0, 0.3, 0.4, 0.6, 0.75, 0.5];

/** A lived-in week. Hashing the day and time gives the same answer each time, on every server. */
function takenByOthers(day: LocalDay): ClockTime[] {
	const share = BUSY_SHARE[weekdayOf(day)] ?? 0;
	return startsOn(day, STEP_MINUTES).filter((time) => {
		const [chance = 0] = createHash("sha256").update(`${day} ${time}`).digest();
		return chance < share * 256;
	});
}

/** A stretch of the shop's day, in epoch milliseconds; the end is not part of it. */
interface Span {
	start: number;
	end: number;
}

function spanOf(day: LocalDay, time: ClockTime, minutes: number): Span {
	const start = instantOf(day, time, FACTS.timeZone)?.getTime();
	if (start === undefined) throw new ShopError("invalid_input");
	return { start, end: start + minutes * MINUTE_MS };
}

/** An invented shop held in memory, with the rules of the real shop's database. */
export function createRehearsalShop({
	now = () => new Date(),
	customers = new Map<string, Standing>([
		[APPROVED_TOKEN, "approved"],
		[PENDING_TOKEN, "pending"],
	]),
	taken = takenByOthers,
	kept,
}: RehearsalOptions = {}): Shop {
	/** Each customer's one booking, by token. */
	const bookings = new Map<string, { booking: Booking; span: Span }>();

	function write(token: string, services: Service[], day: LocalDay, time: ClockTime): Booking {
		const booking = { id: randomUUID(), services, day, time };
		bookings.set(token, { booking, span: spanOf(day, time, minutesTogether(services)) });
		return booking;
	}

	if (kept) write(APPROVED_TOKEN, servicesOf(FACTS, kept.services), kept.day, kept.time);

	function standingOf({ token }: Caller): Standing {
		return (token !== null && customers.get(token)) || "signed_out";
	}

	function tokenOf(caller: Caller): string {
		if (caller.token === null || standingOf(caller) === "signed_out") throw new ShopError("not_signed_in");
		return caller.token;
	}

	function heldBy(token: string) {
		const held = bookings.get(token);
		return held && held.span.end > now().getTime() ? held : null;
	}

	function freeTimes(serviceIds: readonly string[], day: LocalDay): ClockTime[] {
		const minutes = minutesTogether(servicesOf(FACTS, serviceIds));
		const { day: today } = localOf(now(), FACTS.timeZone);
		if (day < today || day >= addDays(today, FACTS.windowDays)) return [];

		const earliest = now().getTime() + FACTS.noticeMinutes * MINUTE_MS;
		const busy = [
			...taken(day).map((time) => spanOf(day, time, STEP_MINUTES)),
			...[...bookings.values()].map((held) => held.span),
		];
		return startsOn(day, minutes).filter((time) => {
			const { start, end } = spanOf(day, time, minutes);
			return start >= earliest && !busy.some((other) => other.start < end && start < other.end);
		});
	}

	return {
		async facts() {
			return FACTS;
		},

		async freeTimes(serviceIds, day) {
			return freeTimes(serviceIds, day);
		},

		async standing(caller) {
			return standingOf(caller);
		},

		async myBooking(caller) {
			return heldBy(tokenOf(caller))?.booking ?? null;
		},

		// The checks run in the database's order, so a caller who breaks two rules hears the same one.
		async book(caller, serviceIds, day, time) {
			const token = tokenOf(caller);
			const services = servicesOf(FACTS, serviceIds);
			if (standingOf(caller) !== "approved") throw new ShopError("not_approved");
			if (heldBy(token)) throw new ShopError("already_booked");
			if (!freeTimes(serviceIds, day).includes(time)) throw new ShopError("slot_unavailable");
			return write(token, services, day, time);
		},

		async cancel(caller, bookingId) {
			const token = tokenOf(caller);
			const held = heldBy(token);
			if (held?.booking.id !== bookingId) throw new ShopError("not_found");
			if (held.span.start - FACTS.cancelMinutes * MINUTE_MS < now().getTime()) {
				throw new ShopError("too_late_to_cancel");
			}
			bookings.delete(token);
		},
	};
}
