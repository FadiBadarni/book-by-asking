import { type Service, ShopError, type ShopFacts } from "./types.ts";

/** One booking holds one or two services, as the shop's database has it. */
export const MAX_SERVICES = 2;

/** The services with these ids, in the shop's order: the order they are done in, however they were asked for. */
export function servicesOf(
	{ services, maxServices }: Pick<ShopFacts, "services" | "maxServices">,
	ids: readonly string[],
): Service[] {
	const picked = services.filter((service) => ids.includes(service.id));
	// An unknown id and an id given twice both leave fewer services than ids.
	if (ids.length === 0 || ids.length > maxServices || picked.length !== ids.length) {
		throw new ShopError("invalid_input");
	}
	return picked;
}

/** How long these services take back to back. */
export function minutesTogether(services: readonly Service[]): number {
	return services.reduce((sum, service) => sum + service.minutes, 0);
}
