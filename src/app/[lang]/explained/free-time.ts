"use server";

import type { FreeTime } from "@/account/strands.ts";
import { addDays, localOf } from "@/shop/dates.ts";
import { shop } from "@/shop/index.ts";

/** What is free now on every bookable day, asked for the shortest service: every longer one fits inside it. */
export async function freeTime(): Promise<FreeTime> {
	const { services, timeZone, windowDays } = await shop.facts();
	const shortest = services.toSorted((a, b) => a.minutes - b.minutes)[0];
	if (!shortest) return { days: [], step: 1 };
	const { day: today } = localOf(new Date(), timeZone);
	const days = Array.from({ length: windowDays }, async (_, ahead) => {
		const day = addDays(today, ahead);
		return { day, times: await shop.freeTimes([shortest.id], day) };
	});
	return { days: await Promise.all(days), step: shortest.minutes };
}
