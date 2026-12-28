import { createRehearsalShop } from "./rehearsal.ts";
import { createSupabaseShop } from "./supabase.ts";
import type { Shop } from "./types.ts";

const SETTINGS = ["SHOP_SLUG", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];

/** Whether the shop is the rehearsal, as it is where no real one is set. */
export const invented = !process.env.SHOP_SLUG;

/** The real shop when it is fully configured, the rehearsal when nothing is; in between is a mistake. */
export function shopFrom(env: Readonly<Record<string, string | undefined>>): Shop {
	const { SHOP_SLUG: slug, SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: publishableKey } = env;
	if (slug && url && publishableKey) return createSupabaseShop({ slug, url, publishableKey });
	if (slug || url || publishableKey) {
		const missing = SETTINGS.filter((name) => !env[name]);
		throw new Error(`The shop is half configured. Set ${missing.join(" and ")} too, or none of them.`);
	}
	return createRehearsalShop();
}

/**
 * Pages and the endpoint each load a copy of this module, and an invented shop keeps its bookings in
 * memory. So there is one shop until the server stops, also while its code changes in development.
 */
const everywhere = globalThis as { bookingShop?: Shop };
everywhere.bookingShop ??= shopFrom(process.env);

export const shop = everywhere.bookingShop;
