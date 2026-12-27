"use client";

import { AiConnect } from "@tensorpass/aiconnect";
import { AiConnectProvider } from "@tensorpass/aiconnect-react";
import "@tensorpass/aiconnect-react/styles.css";
import { useMemo, useState } from "react";
import type { ShopFacts } from "../shop/types.ts";
import type { Language } from "./language.ts";
import { type Rehearsal, rehearsalWallet } from "./rehearsal/wallet.ts";
import type { Session } from "./session.ts";
import { useShopNow } from "./use-shop-now.ts";
import { type Surroundings, Visit } from "./visit.tsx";

export interface PageData {
	facts: ShopFacts;
	/** When the server drew the page, in epoch milliseconds. */
	drawnAt: number;
	language: Language;
	siteKey: string | null;
	/** Set in development without a real shop: a sample customer, and a stand-in for their AI where none is real. */
	rehearsal: { token: string; signedIn: boolean; ai: Rehearsal | null } | null;
}

interface Props extends PageData {
	/** What follows the language in this page's address. */
	path?: string;
	around?: Surroundings;
}

export function BookingPage({ facts, drawnAt, language, siteKey, rehearsal, path = "", around }: Props) {
	const now = useShopNow(drawnAt, facts.timeZone);
	const [client] = useState(() => {
		// The first condition is known while building, which leaves the stand-in out of the real page.
		if (process.env.NODE_ENV !== "production" && rehearsal?.ai && typeof window !== "undefined")
			Object.assign(window, { aiwallet: rehearsalWallet(rehearsal.ai) });
		return new AiConnect(siteKey ? { siteKey } : {});
	});
	const [token, setToken] = useState(rehearsal?.signedIn ? rehearsal.token : null);
	const session = useMemo<Session>(
		() => ({
			token,
			signIn: () => rehearsal && setToken(rehearsal.token),
		}),
		[token, rehearsal],
	);
	return (
		<AiConnectProvider client={client} locale={language}>
			<Visit facts={facts} now={now} language={language} session={session} path={path} around={around} />
		</AiConnectProvider>
	);
}
