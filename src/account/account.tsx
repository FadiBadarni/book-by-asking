import { type CSSProperties, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { VisitState } from "../ask/visit.tsx";
import styles from "./account.module.css";
import { captionOf } from "./captions.ts";
import { Cuts } from "./cuts.tsx";
import { Exchange } from "./exchange.tsx";
import { Hair } from "./hair.tsx";
import { beatsOf, endOf } from "./hair-scene.ts";
import { EXAMPLES, Invitation } from "./invitation.tsx";
import { type FreeTime, fatesOf, strandsOf, withBooking } from "./strands.ts";
import { useFreeTime } from "./use-free-time.ts";

interface Props extends VisitState {
	/** What was free when the page opened, and how to ask again. */
	free: FreeTime;
	readFree: () => Promise<FreeTime>;
}

/**
 * What the AI, the shop and the customer each did, drawn and told in English from what really
 * happened. It is for people who build such pages, so it stands beside the page and never in it.
 */
export function Account({ facts, language, booking, write, free: first, readFree }: Props) {
	const { sentence, reading, mine, sent } = booking;
	const free = useFreeTime(first, readFree, booking);
	const [asSent, setAsSent] = useState(false);
	const exact = asSent && sent.turns.length > 0;
	const opener = useRef<HTMLButtonElement>(null);
	const close = () => {
		flushSync(() => setAsSent(false));
		opener.current?.focus();
	};
	const strands = useMemo(() => {
		const all = strandsOf(free);
		return mine ? withBooking(all, mine) : all;
	}, [free, mine]);
	const calendar = free.days.map(({ day }) => day).join();
	const read = reading?.offer ?? null;
	const beats = useMemo(
		() => (read ? beatsOf(read, fatesOf(strands, read, facts)) : []),
		[read, strands, facts],
	);
	const caption = captionOf(booking);
	const example = read ? undefined : EXAMPLES[language].find(({ say }) => say === sentence);
	return (
		<aside className={styles.account} lang="en" dir="ltr" aria-label="What happens on the page">
			<Hair strands={strands} calendar={calendar} facts={facts} booking={booking} />
			<div className={styles.words} aria-live="polite" inert={exact}>
				{caption ? null : <Invitation language={language} onTake={write} />}
				{read ? (
					<Cuts offer={read} beats={beats} all={strands.length} facts={facts} language={language} />
				) : null}
				{caption?.heading ? <h2>{caption.heading}</h2> : null}
				{caption && example ? <p className={styles.quiet}>{example.means}</p> : null}
				{caption?.text ? <p>{caption.text}</p> : null}
				<footer style={{ "--at": `${endOf(beats, strands.length)}ms` } as CSSProperties}>
					{caption?.turn ? <p className={read ? styles.turn : undefined}>{caption.turn}</p> : null}
					<div className={styles.label}>
						<p>Prototype with an invented shop. No real bookings.</p>
						{sent.turns.length > 0 ? (
							<button ref={opener} type="button" onClick={() => setAsSent(true)}>
								Show the full conversation
							</button>
						) : null}
					</div>
				</footer>
			</div>
			{exact ? (
				<div className={styles.exact}>
					{/* biome-ignore lint/a11y/noAutofocus: the customer opened this, and the button that did it is covered. */}
					<button type="button" autoFocus onClick={close}>
						Back to the drawing
					</button>
					<Exchange sent={sent} />
				</div>
			) : null}
		</aside>
	);
}
