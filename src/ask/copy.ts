import { type Hours, onlyHour } from "../mcp/hours.ts";
import type { DayProblem } from "../mcp/results.ts";
import type { ClockTime, LocalDay, Refusal } from "../shop/types.ts";
import type { Language } from "./language.ts";

export interface Copy {
	title: string;
	/** The question, one word to a line. */
	when: readonly [string, string];
	example: string;
	field: string;
	show: string;
	looking: string;
	/** Who reads the sentence: the visitor's own AI account by its name, or a free one. */
	reader: (account: string | null) => string;
	/** Who gave the answer that stands in place of the page's question. */
	answered: (account: string | null) => string;
	/** Before a sentence of the AI's own, so that nobody takes it for the shop's word. */
	adds: (account: string | null) => string;
	useMine: string;
	changeMine: string;
	choose: string;
	rewrite: string;
	/** What the time's line says when the customer said nothing about it. */
	at: string;
	/** Why this time is put forward, which also tells how the hours asked for were understood. */
	best: (hours: Hours) => string;
	/** That no time fits those hours. */
	none: (hours: Hours) => string;
	/** That there is nothing at all to offer. */
	nothing: string;
	otherService: string;
	otherDay: string;
	allTimes: string;
	back: string;
	or: string;
	nearest: string;
	problem: Record<DayProblem, (day: string) => string>;
	book: (day: string, time: ClockTime) => string;
	booking: string;
	/** Above the booking button, for a visitor who has yet to sign in. */
	signIn: string;
	/** The house rule the shop shows above its booking button. */
	rule: string;
	standing: Record<"not_joined" | "pending" | "blocked", string>;
	yours: string;
	done: string;
	payThere: string;
	cancel: string;
	cancelSure: string;
	cancelYes: string;
	cancelNo: string;
	refused: Record<Refusal, string>;
	offline: string;
	/** After an answer was lost on the way, when the shop cannot be asked either. */
	unsure: string;
	today: string;
	tomorrow: string;
	weekdays: readonly string[];
}

/** One thing said about the hours of a search, whichever way they were asked for. */
interface AboutHours {
	near: (time: ClockTime) => string;
	/** Left out where the hour speaks for itself. */
	exactly?: (time: ClockTime) => string;
	between: (from: ClockTime, to: ClockTime) => string;
	from: (time: ClockTime) => string;
	before: (time: ClockTime) => string;
	any: string;
}

const about = (words: AboutHours) => (hours: Hours) => {
	const only = onlyHour(hours);
	if (only && words.exactly) return words.exactly(only);
	const { from, to, near } = hours;
	if (near) return words.near(near);
	if (from && to) return words.between(from, to);
	return from ? words.from(from) : to ? words.before(to) : words.any;
};

const ar: Copy = {
	title: "احجز بكلامك",
	when: ["متى", "نراك؟"],
	example: "مثلًا: أنا والولدين، اليوم عالخمسة",
	field: "طلبك بكلماتك",
	show: "عرض المواعيد",
	looking: "نبحث عن موعد",
	reader: (account) =>
		account ? `يقرأ ${account} طلبك عبر حسابك.` : "ذكاء اصطناعي يقرأ طلبك. الرجاء عدم كتابة معلومات خاصة.",
	answered: (account) =>
		account ? `هذا رد ${account} عبر حسابك.` : "هذا رد من ذكاء اصطناعي. الرجاء عدم كتابة معلومات خاصة.",
	adds: (account) => `يضيف ${account ?? "الذكاء الاصطناعي"}:`,
	useMine: "استخدام حسابي في ChatGPT أو غيره",
	changeMine: "تغيير الحساب",
	choose: "بدون كتابة",
	rewrite: "طلب جديد",
	at: "الساعة",
	best: about({
		near: (time) => `أقرب موعد إلى ${time}`,
		between: (from, to) => `أول موعد بين ${from} و${to}`,
		from: (time) => `أول موعد من الساعة ${time}`,
		before: (time) => `أول موعد قبل ${time}`,
		any: "أقرب موعد متاح",
	}),
	none: about({
		near: (time) => `لا يتوفر موعد قريب من ${time}.`,
		exactly: (time) => `لا يتوفر موعد الساعة ${time}.`,
		between: (from, to) => `لا يتوفر موعد بين ${from} و${to}.`,
		from: (time) => `لا يتوفر موعد بعد ${time}.`,
		before: (time) => `لا يتوفر موعد قبل ${time}.`,
		any: "لا مواعيد متاحة.",
	}),
	nothing: "لا مواعيد متاحة في الأيام القريبة.",
	otherService: "خدمة أخرى",
	otherDay: "يوم آخر",
	allTimes: "كل الأوقات",
	back: "رجوع",
	or: "أو",
	nearest: "أقرب المواعيد المتاحة",
	problem: {
		closed: (day) => `المحل مغلق ${day}.`,
		full: (day) => `لا مواعيد متاحة ${day}.`,
		past: (day) => `انتهت مواعيد ${day}.`,
		too_far: (day) => `لم يُفتح الحجز ليوم ${day} بعد.`,
	},
	book: (day, time) => `احجز ${day} ${time}`,
	booking: "نحجز لك",
	signIn: "سنطلب تسجيل الدخول قبل الحجز.",
	rule: "من يتغيّب عن موعده ثلاث مرات دون إلغاء يُحظر من الحجز.",
	standing: {
		not_joined: "أول حجز يكون من تطبيق المحل.",
		pending: "لم يوافق صاحب المحل على طلبك بعد.",
		blocked: "الحجز غير متاح لك. تواصل مع المحل.",
	},
	yours: "موعدك",
	done: "تم الحجز",
	payThere: "الدفع في المحل",
	cancel: "إلغاء الموعد",
	cancelSure: "نلغي الموعد؟",
	cancelYes: "نعم، ألغِه",
	cancelNo: "لا، أبقِه",
	refused: {
		not_signed_in: "انتهت الجلسة. سجّل الدخول من جديد.",
		not_approved: "لم يوافق صاحب المحل على طلبك بعد.",
		already_booked: "لديك موعد قادم بالفعل.",
		slot_unavailable: "سبقك أحدهم إلى هذا الموعد.",
		too_late_to_cancel: "لا يمكن الإلغاء قبل الموعد بأقل من ساعة.",
		not_found: "لم يعد لديك موعد قادم.",
		invalid_input: "تحقّق من المعلومات وحاول مرة أخرى.",
		unavailable: "حدث خطأ. حاول مرة أخرى.",
	},
	offline: "تعذّر الاتصال. حاول مرة أخرى.",
	unsure: "انقطع الاتصال قبل أن يصلنا الرد. أعد فتح الصفحة لترى إن تم الحجز.",
	today: "اليوم",
	tomorrow: "غدًا",
	weekdays: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
};

const TODAY_HE = "היום";
const TOMORROW_HE = "מחר";

/** A day inside a Hebrew sentence: "on Tuesday" takes a letter before it, "today" does not. */
const on = (day: string) => (day === TODAY_HE || day === TOMORROW_HE ? day : `ב${day}`);

const he: Copy = {
	title: "קובעים תור במשפט",
	when: ["מתי", "נוח לך?"],
	example: "למשל: אני ושני הבנים, היום אחרי חמש",
	field: "הבקשה שלך במילים שלך",
	show: "לראות שעות פנויות",
	looking: "מחפשים תור",
	reader: (account) =>
		account
			? `הבקשה נשלחת ל־${account} דרך החשבון שלך.`
			: "בינה מלאכותית קוראת את הבקשה. בלי פרטים אישיים, בבקשה.",
	answered: (account) =>
		account ? `התשובה מ־${account}, דרך החשבון שלך.` : "התשובה מבינה מלאכותית. בלי פרטים אישיים, בבקשה.",
	adds: (account) => (account ? `תשובת ${account}:` : "תשובת הבינה המלאכותית:"),
	useMine: "להשתמש בחשבון שלי ב־ChatGPT או באחר",
	changeMine: "החלפת חשבון",
	choose: "בלי לכתוב",
	rewrite: "בקשה חדשה",
	at: "בשעה",
	best: about({
		near: (time) => `הכי קרוב ל־${time}`,
		between: (from, to) => `התור הראשון בין ${from} ל־${to}`,
		from: (time) => `התור הראשון מ־${time}`,
		before: (time) => `התור הראשון לפני ${time}`,
		any: "התור הפנוי הקרוב",
	}),
	none: about({
		near: (time) => `אין תור קרוב ל־${time}.`,
		exactly: (time) => `אין תור ב־${time}.`,
		between: (from, to) => `אין תור בין ${from} ל־${to}.`,
		from: (time) => `אין תור אחרי ${time}.`,
		before: (time) => `אין תור לפני ${time}.`,
		any: "אין תורים פנויים.",
	}),
	nothing: "אין תורים פנויים בימים הקרובים.",
	otherService: "שירות אחר",
	otherDay: "יום אחר",
	allTimes: "כל השעות",
	back: "חזרה",
	or: "או",
	nearest: "התורים הפנויים הקרובים",
	problem: {
		closed: (day) => `המספרה סגורה ${on(day)}.`,
		full: (day) => `אין תורים פנויים ${on(day)}.`,
		past: (day) => `נגמרו התורים ${on(day)}.`,
		too_far: (day) => `עוד אי אפשר לקבוע ${on(day)}.`,
	},
	book: (day, time) => `לקבוע ${on(day)} ב־${time}`,
	booking: "קובעים לך",
	signIn: "נבקש להתחבר לפני הקביעה.",
	rule: "מי שלא מגיע שלוש פעמים בלי לבטל, לא יוכל לקבוע תורים.",
	standing: {
		not_joined: "את התור הראשון קובעים באפליקציה של המספרה.",
		pending: "המספרה עוד לא אישרה אותך.",
		blocked: "אי אפשר לקבוע לך תור כאן. דברו עם המספרה.",
	},
	yours: "התור שלך",
	done: "התור נקבע",
	payThere: "משלמים במספרה",
	cancel: "ביטול התור",
	cancelSure: "לבטל את התור?",
	cancelYes: "כן, לבטל",
	cancelNo: "לא, להשאיר",
	refused: {
		not_signed_in: "צריך להתחבר מחדש.",
		not_approved: "המספרה עוד לא אישרה אותך.",
		already_booked: "כבר יש לך תור.",
		slot_unavailable: "מישהו הקדים אותך לשעה הזאת.",
		too_late_to_cancel: "אי אפשר לבטל פחות משעה לפני התור.",
		not_found: "אין לך תור קרוב.",
		invalid_input: "משהו בפרטים לא תקין. נסו שוב.",
		unavailable: "משהו השתבש. נסו שוב.",
	},
	offline: "אין חיבור. נסו שוב.",
	unsure: "החיבור נותק לפני שקיבלנו תשובה. פתחו את הדף מחדש כדי לראות אם התור נקבע.",
	today: TODAY_HE,
	tomorrow: TOMORROW_HE,
	weekdays: ["יום ראשון", "יום שני", "יום שלישי", "יום רביעי", "יום חמישי", "יום שישי", "שבת"],
};

export const COPY: Record<Language, Copy> = { ar, he };

const dayNumber = (day: LocalDay) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

export function weekdayIn(day: LocalDay, { weekdays }: Copy): string {
	return weekdays[new Date(`${day}T00:00:00Z`).getUTCDay()] ?? day;
}

/** The weekday to stand under words about a day, or null when those words name it already. */
export function weekdayUnder(words: string, day: LocalDay, copy: Copy): string | null {
	const weekday = weekdayIn(day, copy);
	// «يوم الثلاثاء» and "ביום שלישי" name it as well: the last word of the name is the one that counts.
	return words.includes(weekday.split(" ").at(-1) ?? weekday) ? null : weekday;
}

/** Today and tomorrow by those names, any other day by its weekday. */
export function dayName(day: LocalDay, today: LocalDay, copy: Copy): string {
	const away = dayNumber(day) - dayNumber(today);
	return away === 0 ? copy.today : away === 1 ? copy.tomorrow : weekdayIn(day, copy);
}

/** 27/12, as the shop writes it. */
export function shortDate(day: LocalDay): string {
	const [, month, date] = day.split("-").map(Number);
	return `${date}/${month}`;
}

/** Why a day has no time. A day too far ahead needs its date: its weekday alone would mean a nearer one. */
export function problemText(
	{ day, problem }: { day: LocalDay; problem: DayProblem },
	today: LocalDay,
	copy: Copy,
) {
	const name = dayName(day, today, copy);
	return copy.problem[problem](problem === "too_far" ? `${name} ${shortDate(day)}` : name);
}
