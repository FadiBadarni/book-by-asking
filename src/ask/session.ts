import type { Standing } from "../shop/types.ts";

/** The customer's sign in with the shop, which is separate from their AI account. */
export interface Session {
	/** Sent with the page's requests to the shop. No model sees it. */
	token: string | null;
	standing: Standing;
	signIn: () => void;
}
