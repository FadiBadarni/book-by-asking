"use client";

import { AiConnect } from "@tensorpass/aiconnect";
import { AiConnectProvider } from "@tensorpass/aiconnect-react";
import "@tensorpass/aiconnect-react/styles.css";
import { useMemo, useState } from "react";
import type { ShopNow } from "../mcp/instructions.ts";
import type { ShopFacts } from "../shop/types.ts";
import type { Language } from "./language.ts";
import { type Rehearsal, rehearsalWallet } from "./rehearsal/wallet.ts";
import type { Session } from "./session.ts";
import { Stage } from "./stage.tsx";

interface Props {
	facts: ShopFacts;
	now: ShopNow;
	language: Language;
	siteKey: string | null;
	/** Set in development without a real shop: a sample customer and a stand-in for their AI account. */
	rehearsal: (Rehearsal & { token: string }) | null;
}

export function BookingPage({ facts, now, language, siteKey, rehearsal }: Props) {
	const [client] = useState(() => {
		if (rehearsal && typeof window !== "undefined")
			Object.assign(window, { aiwallet: rehearsalWallet(rehearsal) });
		return new AiConnect(siteKey ? { siteKey } : {});
	});
	const [token, setToken] = useState(rehearsal?.token ?? null);
	const session = useMemo<Session>(
		() => ({
			token,
			standing: token ? "approved" : "signed_out",
			signIn: () => rehearsal && setToken(rehearsal.token),
		}),
		[token, rehearsal],
	);
	return (
		<AiConnectProvider client={client} locale={language}>
			<Stage facts={facts} now={now} language={language} session={session} />
		</AiConnectProvider>
	);
}
