import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { COPY } from "@/ask/copy.ts";
import { isLanguage, LANGUAGES } from "@/ask/language.ts";
import { firjar, miriam } from "@/fonts/fonts.ts";
import "../globals.css";

type Params = { params: Promise<{ lang: string }> };

export const generateStaticParams = () => LANGUAGES.map((lang) => ({ lang }));

export const viewport: Viewport = {
	themeColor: "#f4f5f4",
	viewportFit: "cover",
	// The booking button stays above the keyboard.
	interactiveWidget: "resizes-content",
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
	const { lang } = await params;
	return { title: isLanguage(lang) ? COPY[lang].title : undefined, robots: { index: false, follow: false } };
}

export default async function Layout({ children, params }: Params & { children: ReactNode }) {
	const { lang } = await params;
	if (!isLanguage(lang)) notFound();
	return (
		<html lang={lang} dir="rtl" className={`${firjar.variable} ${miriam.variable}`}>
			<body>{children}</body>
		</html>
	);
}
