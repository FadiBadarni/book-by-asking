import { addDays, weekdayName, weekdayOf } from "../shop/dates.ts";
import type { Booking, LocalDay, Service, ShopFacts } from "../shop/types.ts";
import type { BookingLine, ServiceLine } from "./results.ts";

/** The public fields of a service. Its length stays inside: no finishing time is ever shown. */
export function serviceLine({ id, name, price }: Service): ServiceLine {
	return { id, name, price };
}

/** What services cost together, in shekels. */
export function totalOf(services: readonly Service[]): number {
	return services.reduce((sum, { price }) => sum + price, 0);
}

/** A day with its weekday spelled out, which a model gets wrong when it counts for itself. */
export function dayLine(day: LocalDay): { day: LocalDay; weekday: string } {
	return { day, weekday: weekdayName(weekdayOf(day)) };
}

/** Every day that can be booked, today first. */
export function bookableDays({ windowDays }: ShopFacts, today: LocalDay): LocalDay[] {
	return Array.from({ length: windowDays }, (_, ahead) => addDays(today, ahead));
}

/** The public fields of a booking. */
export function bookingLine({ services, day, time }: Booking): BookingLine {
	return { services: services.map(serviceLine), total: totalOf(services), ...dayLine(day), time };
}
