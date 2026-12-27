import { useEffect, useRef, useState } from "react";
import type { BookingState } from "../ask/use-booking.ts";
import type { FreeTime } from "./strands.ts";

/**
 * The shop's free time as it was when the page opened. It is read again each time the strands grow
 * back, since a cancelled booking frees its time and other customers book meanwhile.
 */
export function useFreeTime(
	first: FreeTime,
	read: () => Promise<FreeTime>,
	{ sentence, offer, mine }: Pick<BookingState, "sentence" | "offer" | "mine">,
): FreeTime {
	const [free, setFree] = useState(first);
	const uncut = !sentence && !offer && !mine;
	const wasCut = useRef(false);
	useEffect(() => {
		if (uncut && wasCut.current) {
			// Where the shop cannot be reached, what was free before is still the best there is to show.
			read().then(setFree, () => {});
		}
		wasCut.current = !uncut;
	}, [uncut, read]);
	return free;
}
