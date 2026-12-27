import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { instantOf, isLocalDay, localOf } from "./dates.ts";
import { MAX_SERVICES, servicesOf } from "./services.ts";
import {
	BookingRow,
	ClientRow,
	HoursRows,
	IdRow,
	read,
	ServiceRows,
	ShopRow,
	Starts,
} from "./supabase-rows.ts";
import { type Caller, type Service, type Shop, ShopError, type ShopFacts } from "./types.ts";

export interface SupabaseShopOptions {
	url: string;
	/** The key made for browsers: row-level security decides what it reads. */
	publishableKey: string;
	slug: string;
	fetch?: typeof fetch;
}

/** The public facts, with the database ids behind them. */
interface Directory {
	facts: ShopFacts;
	shopId: string;
	barberId: string;
	/** In the shop's order, the retired ones too: a booking may still hold one. */
	services: readonly { uuid: string; service: Service }[];
}

const FACTS_KEPT_MS = 60_000;

/** A customer is waiting for the answer, so a slow database counts as an unreachable one. */
const TIMEOUT_MS = 8_000;

/**
 * A short public id for a uuid: its first 8 characters, or more when another uuid starts the same.
 * Only those that clash grow, so the others keep their id when a service is added.
 */
export function publicIdOf(uuid: string, uuids: readonly string[]): string {
	const others = uuids.filter((other) => other !== uuid);
	let length = 8;
	while (length < uuid.length && others.some((other) => other.startsWith(uuid.slice(0, length)))) length++;
	return uuid.slice(0, length);
}

const Claims = z.object({ sub: z.guid() });

/**
 * The customer's token as a header, and the user id it carries. The database checks the signature;
 * the id only narrows a read to the customer's own rows, since an owner may read everybody's.
 */
function customerOf({ token }: Caller): { bearer: string; userId: string } {
	if (token === null) throw new ShopError("not_signed_in");
	try {
		const payload = Buffer.from(token.split(".")[1] ?? "", "base64url").toString();
		return { bearer: `Bearer ${token}`, userId: Claims.parse(JSON.parse(payload)).sub };
	} catch (cause) {
		throw new ShopError("not_signed_in", { cause });
	}
}

/** The real shop. Its database holds every rule; this asks it the way the phone app does. */
export function createSupabaseShop({ url, publishableKey, slug, fetch }: SupabaseShopOptions): Shop {
	const db = createClient(url, publishableKey, {
		// No session is kept: a customer's token is a header of their own requests and of no other.
		accessToken: async () => null,
		global: { fetch },
		db: { timeout: TIMEOUT_MS, retry: false },
	});

	async function readDirectory(): Promise<Directory> {
		const shop = await read(
			ShopRow,
			db
				.from("shops")
				.select("id, name, time_zone, window_days, min_notice_minutes, cancel_cutoff_minutes")
				.eq("slug", slug)
				.maybeSingle(),
		);
		const [barber, rows] = await Promise.all([
			read(
				IdRow,
				db
					.from("barbers")
					.select("id")
					.eq("shop_id", shop.id)
					.eq("active", true)
					.order("sort_order")
					.order("name")
					.order("id")
					.limit(1)
					.maybeSingle(),
			),
			read(
				ServiceRows,
				db
					.from("services")
					.select("id, name, price_agorot, duration_minutes, active")
					.eq("shop_id", shop.id)
					.order("sort_order")
					.order("name")
					.order("id"),
			),
		]);
		const hours = await read(
			HoursRows,
			db
				.from("working_hours")
				.select("weekday, start_time, end_time")
				.eq("barber_id", barber.id)
				.order("weekday")
				.order("start_time"),
		);

		const uuids = rows.map((row) => row.id);
		const services = rows.map(({ id: uuid, active, name, price_agorot, duration_minutes }) => ({
			uuid,
			active,
			service: {
				id: publicIdOf(uuid, uuids),
				name,
				price: price_agorot / 100,
				minutes: duration_minutes,
			},
		}));
		return {
			shopId: shop.id,
			barberId: barber.id,
			services,
			facts: {
				name: shop.name,
				timeZone: shop.time_zone,
				windowDays: shop.window_days,
				noticeMinutes: shop.min_notice_minutes,
				cancelMinutes: shop.cancel_cutoff_minutes,
				maxServices: MAX_SERVICES,
				services: services.filter(({ active }) => active).map(({ service }) => service),
				open: hours.map(({ weekday, start_time, end_time }) => ({
					weekday,
					// Postgres prints 'HH:MM:SS'.
					from: start_time.slice(0, 5),
					to: end_time.slice(0, 5),
				})),
			},
		};
	}

	let kept: { until: number; reading: Promise<Directory> } | null = null;

	function directory(): Promise<Directory> {
		if (kept && Date.now() < kept.until) return kept.reading;
		const reading = readDirectory();
		kept = { until: Date.now() + FACTS_KEPT_MS, reading };
		// A failed reading is dropped, so the next question asks again.
		reading.catch(() => {
			if (kept?.reading === reading) kept = null;
		});
		return reading;
	}

	/** What a time is asked for with: the services in the shop's order, and the database's ids. */
	async function order(serviceIds: readonly string[]) {
		const { facts, barberId, services: all } = await directory();
		const services = servicesOf(facts, serviceIds);
		const uuids = all.filter(({ service }) => services.includes(service)).map(({ uuid }) => uuid);
		return { services, timeZone: facts.timeZone, ids: { p_barber: barberId, p_services: uuids } };
	}

	return {
		async facts() {
			return (await directory()).facts;
		},

		async freeTimes(serviceIds, day) {
			const { ids, timeZone } = await order(serviceIds);
			if (!isLocalDay(day)) throw new ShopError("invalid_input");
			const starts = await read(Starts, db.rpc("available_slots_services", { ...ids, p_day: day }));
			return starts.map((start) => localOf(start, timeZone).time);
		},

		async standing(caller) {
			if (caller.token === null) return "signed_out";
			try {
				const { bearer, userId } = customerOf(caller);
				const { shopId } = await directory();
				const client = await read(
					ClientRow.nullable(),
					db
						.from("clients")
						.select("status")
						.eq("shop_id", shopId)
						.eq("user_id", userId)
						.maybeSingle()
						.setHeader("Authorization", bearer),
				);
				return client?.status ?? "not_joined";
			} catch (error) {
				// An expired or unreadable token belongs to a visitor who has to sign in again.
				if (error instanceof ShopError && error.reason === "not_signed_in") return "signed_out";
				throw error;
			}
		},

		async myBooking(caller) {
			const { bearer, userId } = customerOf(caller);
			const { shopId, services, facts } = await directory();
			const row = await read(
				BookingRow.nullable(),
				db
					.from("bookings")
					.select("id, during, booking_services(service_id)")
					.eq("shop_id", shopId)
					.eq("client_id", userId)
					.maybeSingle()
					.setHeader("Authorization", bearer),
			);
			// The database clears ended bookings once a minute; until then they can still be read.
			if (!row || row.during.end.getTime() <= Date.now()) return null;
			const uuids = row.booking_services.map((line) => line.service_id);
			const held = services.filter(({ uuid }) => uuids.includes(uuid));
			// A service newer than the kept facts: better no answer than a booking with a part missing.
			if (held.length !== uuids.length) throw new ShopError("unavailable");
			return {
				id: row.id,
				services: held.map(({ service }) => service),
				...localOf(row.during.start, facts.timeZone),
			};
		},

		async book(caller, serviceIds, day, time) {
			const { bearer } = customerOf(caller);
			const { services, ids, timeZone } = await order(serviceIds);
			const start = instantOf(day, time, timeZone);
			if (!start) throw new ShopError("slot_unavailable");
			const { id } = await read(
				IdRow,
				db.rpc("book_services", { ...ids, p_start: start.toISOString() }).setHeader("Authorization", bearer),
			);
			return { id, services, day, time };
		},

		async cancel(caller, bookingId) {
			const { bearer } = customerOf(caller);
			await read(
				z.unknown(),
				db.rpc("cancel_booking", { p_booking: bookingId }).setHeader("Authorization", bearer),
			);
		},
	};
}
