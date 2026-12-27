import { useEffect, useState } from "react";
import type { ShopNow } from "../mcp/instructions.ts";
import { localOf, weekdayName, weekdayOf } from "../shop/dates.ts";

const MINUTE_MS = 60_000;

function shopNow(instant: number, timeZone: string): ShopNow {
	const { day, time } = localOf(new Date(instant), timeZone);
	return { day, time, weekday: weekdayName(weekdayOf(day)) };
}

/**
 * The clock on the shop's wall. It goes on from the moment the server drew the page, since the
 * visitor's own clock may be wrong, and is read again when they come back to a page left open.
 */
export function useShopNow(drawnAt: number, timeZone: string): ShopNow {
	const [now, setNow] = useState(() => shopNow(drawnAt, timeZone));
	useEffect(() => {
		const ahead = drawnAt - Date.now();
		const read = () => setNow(shopNow(Date.now() + ahead, timeZone));
		const everyMinute = setInterval(read, MINUTE_MS);
		document.addEventListener("visibilitychange", read);
		return () => {
			clearInterval(everyMinute);
			document.removeEventListener("visibilitychange", read);
		};
	}, [drawnAt, timeZone]);
	return now;
}
