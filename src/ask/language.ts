import type { Service, ShopFacts } from "../shop/types.ts";

export const LANGUAGES = ["ar", "he"] as const;

export type Language = (typeof LANGUAGES)[number];

/** What a service is called in the page's language, or in the shop's own when it has no other name. */
export function serviceName(service: Pick<Service, "name" | "hebrew">, language: Language): string {
	return (language === "he" && service.hebrew) || service.name;
}

/** The names of these services, as the shop lists them, in the page's language. */
export function namesOf(ids: readonly { id: string }[], { services }: ShopFacts, language: Language): string {
	const listed = services.filter(({ id }) => ids.some((each) => each.id === id));
	return listed.map((service) => serviceName(service, language)).join(" + ");
}

/** Each language by the name its readers know it by. */
export const LANGUAGE_NAMES: Record<Language, string> = { ar: "العربية", he: "עברית" };

export function isLanguage(value: string): value is Language {
	return (LANGUAGES as readonly string[]).includes(value);
}
