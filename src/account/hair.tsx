import { useEffect, useRef } from "react";
import { wantsStillness } from "../ask/motion.ts";
import type { BookingState } from "../ask/use-booking.ts";
import type { LocalDay, ShopFacts } from "../shop/types.ts";
import styles from "./hair.module.css";
import { createHairDrawing } from "./hair-drawing.ts";
import { type Seen, sceneOf } from "./hair-scene.ts";
import type { Strand } from "./strands.ts";

interface Props {
	strands: readonly Strand[];
	/** The bookable days, with a comma between them. */
	calendar: string;
	facts: ShopFacts;
	booking: BookingState;
}

/** The shop's free time as uncut hair, which the customer's words cut down to the time they get. */
export function Hair({ strands, calendar, facts, booking }: Props) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const drawing = useRef<ReturnType<typeof createHairDrawing>>(null);
	/** The search whose cuts were played, for the same ones to play once. */
	const played = useRef<string>(undefined);
	const { offer, choice, mine, madeWith, reading, sentence, reply } = booking;
	const reads = sentence !== "" && !offer && !reply;

	useEffect(() => {
		if (!canvas.current) return;
		const days: LocalDay[] = calendar ? calendar.split(",") : [];
		drawing.current = createHairDrawing(canvas.current, days, facts, wantsStillness());
		return () => drawing.current?.stop();
	}, [calendar, facts]);

	// The reading is made anew with every word of the AI's answer, and says the same each time.
	const visit = JSON.stringify({
		offer,
		choice,
		mine,
		madeWith,
		byAi: offer !== null && offer === reading?.offer,
	});
	useEffect(() => {
		const { byAi, ...seen } = JSON.parse(visit) as Seen & { byAi: boolean };
		const search = JSON.stringify(seen.offer?.search);
		const isNew = byAi ? played.current !== search : !seen.offer;
		if (byAi || !seen.offer) played.current = search;
		drawing.current?.play(strands, sceneOf(strands, seen, facts, isNew && !wantsStillness()));
	}, [strands, visit, facts]);

	useEffect(() => drawing.current?.comb(reads), [reads]);

	return (
		<div className={styles.hair} aria-hidden="true">
			<canvas ref={canvas} />
		</div>
	);
}
