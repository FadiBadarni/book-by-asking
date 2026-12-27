import { useAiConnect } from "@tensorpass/aiconnect-react";
import { type ReactNode, useState } from "react";
import type { VisitState } from "../ask/visit.tsx";
import styles from "./account.module.css";
import { DayLine } from "./day-line.tsx";
import { Exchange } from "./exchange.tsx";
import { Glossed } from "./glossed.tsx";
import { EXAMPLES, Invitation } from "./invitation.tsx";
import { aboutTheAi, aboutTheShop, aboutYou, type Told } from "./telling.ts";

function Step({ told, last, children }: { told: Told; last?: boolean; children?: ReactNode }) {
	return (
		<section className={styles.step} data-last={last}>
			<h2>{told.title}</h2>
			{children}
			<p>{told.text}</p>
		</section>
	);
}

/**
 * What the AI, the shop and the customer each did, in English and from what really happened. It is for
 * people who build such pages, so it stands beside the page and never in it.
 */
export function Account({ facts, language, booking, write }: VisitState) {
	const { state } = useAiConnect();
	const account = state.status === "connected" ? state.providerName : null;
	const { sentence, reading, offer, choice, mine, madeWith, sent } = booking;
	const [asSent, setAsSent] = useState(false);
	const exact = asSent && sent.turns.length > 0;
	const example = EXAMPLES[language].find(({ say }) => say === sentence);
	const shop = aboutTheShop(booking, facts);
	const you = aboutYou(booking);
	return (
		<aside
			className={styles.account}
			lang="en"
			dir="ltr"
			aria-label="What happens on the page"
			aria-live={exact ? "off" : "polite"}
		>
			<div className={styles.label}>
				<p>Prototype with an invented shop. Nothing booked here reaches a barber.</p>
				{sent.turns.length > 0 ? (
					<button type="button" onClick={() => setAsSent(!asSent)}>
						{exact ? "Show the explanation" : "Show the full conversation"}
					</button>
				) : null}
			</div>
			{exact ? <Exchange sent={sent} /> : null}
			{exact ? null : sentence || offer ? (
				<Step told={aboutTheAi(booking, account)}>
					{sentence ? (
						<Glossed
							sentence={sentence}
							words={reading?.words ?? null}
							search={reading?.offer.search ?? null}
							facts={facts}
							language={language}
						/>
					) : null}
					{example && !reading ? <p className={styles.meaning}>{example.means}</p> : null}
				</Step>
			) : mine ? null : (
				<Invitation language={language} onTake={write} />
			)}
			{shop && offer && !exact ? (
				<Step told={shop}>
					<DayLine offer={offer} choice={choice} facts={facts} booked={madeWith !== null} />
				</Step>
			) : null}
			{you && !exact ? <Step told={you} last /> : null}
		</aside>
	);
}
