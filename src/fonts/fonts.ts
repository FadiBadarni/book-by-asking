import localFont from "next/font/local";

/** The shop's own lettering, a square Kufic. It has no Hebrew. */
export const firjar = localFont({
	src: [
		{ path: "./firjar-regular.woff2", weight: "400" },
		{ path: "./firjar-semibold.woff2", weight: "600" },
		{ path: "./firjar-bold.woff2", weight: "700" },
	],
	variable: "--font-firjar",
	adjustFontFallback: false,
});

/** Its Hebrew partner: the flat strokes of both bold weights are equally thick (117 and 118 of 1000). */
export const miriam = localFont({
	src: [
		{ path: "./miriam-libre-regular.woff2", weight: "400" },
		{ path: "./miriam-libre-bold.woff2", weight: "700" },
	],
	variable: "--font-miriam",
	adjustFontFallback: false,
});
