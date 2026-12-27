import { useAiConnect } from "@tensorpass/aiconnect-react";
import type { ReactNode } from "react";
import type { VisitState } from "../ask/visit.tsx";
import styles from "./account.module.css";
import { DayLine } from "./day-line.tsx";
import { Glossed } from "./glossed.tsx";
import { Invitation } from "./invitation.tsx";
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
	const { sentence, reading, offer, choice, mine, madeWith } = booking;
	const shop = aboutTheShop(booking, facts);
	const you = aboutYou(booking);
	return (
		<aside
			className={styles.account}
			lang="en"
			dir="ltr"
			aria-label="What happens on the page"
			aria-live="polite"
		>
			<p className={styles.label}>Prototype with an invented shop. Nothing booked here reaches a barber.</p>
			{sentence || offer ? (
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
				</Step>
			) : mine ? null : (
				<Invitation language={language} onTake={write} />
			)}
			{shop && offer ? (
				<Step told={shop}>
					<DayLine offer={offer} choice={choice} facts={facts} booked={madeWith !== null} />
				</Step>
			) : null}
			{you ? <Step told={you} last /> : null}
		</aside>
	);
}
