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
	useMine: string;
	changeMine: string;
	choose: string;
	rewrite: string;
	/** What a line says when the customer said nothing about it. */
	at: string;
	otherService: string;
	otherDay: string;
	allTimes: string;
	done: string;
	back: string;
	or: string;
	nearest: string;
	problem: Record<DayProblem, (day: string) => string>;
	book: (day: string, time: ClockTime) => string;
	booking: string;
	signIn: string;
	/** The house rule the shop shows above its booking button. */
	rule: string;
	standing: Record<"not_joined" | "pending" | "blocked", string>;
	yours: string;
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

const ar: Copy = {
	title: "احجز بكلامك",
	when: ["متى", "نراك؟"],
	example: "أنا والولدين، اليوم عالخمسة",
	field: "اكتب متى يناسبك",
	show: "أرني المواعيد",
	looking: "نبحث لك",
	reader: (account) =>
		account ? `يقرأ جملتك ${account} من حسابك.` : "يقرأ جملتك ذكاء اصطناعي، فلا تكتب معلومات خاصة.",
	useMine: "استخدم حسابك",
	changeMine: "تغيير الحساب",
	choose: "اختر بنفسك",
	rewrite: "اكتب من جديد",
	at: "الساعة",
	otherService: "خدمة أخرى",
	otherDay: "يوم آخر",
	allTimes: "كل الأوقات",
	done: "تم",
	back: "رجوع",
	or: "أو",
	nearest: "الأقرب",
	problem: {
		closed: (day) => `المحل مغلق ${day}.`,
		full: (day) => `لا مواعيد متاحة ${day}.`,
		past: (day) => `انتهت مواعيد ${day}.`,
		too_far: (day) => `لم يُفتح الحجز ليوم ${day} بعد.`,
	},
	book: (day, time) => `احجز ${day} ${time}`,
	booking: "نحجز لك",
	signIn: "سجّل الدخول للحجز",
	rule: "من يتغيّب عن موعده ثلاث مرات دون إلغاء يُحظر من الحجز.",
	standing: {
		not_joined: "أول حجز يكون من تطبيق المحل.",
		pending: "لم يوافق صاحب المحل على طلبك بعد.",
		blocked: "الحجز غير متاح لك. تواصل مع المحل.",
	},
	yours: "موعدك",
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

const he: Copy = {
	title: "קובעים תור במשפט",
	when: ["מתי", "באים?"],
	example: "אני ושני הבנים, היום אחרי חמש",
	field: "כתבו מתי נוח לכם",
	show: "הראו לי שעות",
	looking: "מחפשים לך",
	reader: (account) =>
		account ? `את המשפט קורא ${account} מהחשבון שלך.` : "בינה מלאכותית קוראת את המשפט, אז בלי פרטים אישיים.",
	useMine: "להשתמש בחשבון שלי",
	changeMine: "להחליף חשבון",
	choose: "לבחור לבד",
	rewrite: "לכתוב מחדש",
	at: "בשעה",
	otherService: "שירות אחר",
	otherDay: "יום אחר",
	allTimes: "כל השעות",
	done: "סיום",
	back: "חזרה",
	or: "או",
	nearest: "הכי קרוב",
	problem: {
		closed: (day) => `המספרה סגורה ${day}.`,
		full: (day) => `אין תורים פנויים ${day}.`,
		past: (day) => `נגמרו התורים ${day}.`,
		too_far: (day) => `עוד אי אפשר לקבוע ${day}.`,
	},
	book: (day, time) => `לקבוע ${day} ב־${time}`,
	booking: "קובעים לך",
	signIn: "להתחבר כדי לקבוע",
	rule: "מי שלא מגיע שלוש פעמים בלי לבטל, לא יוכל לקבוע תורים.",
	standing: {
		not_joined: "את התור הראשון קובעים באפליקציה של המספרה.",
		pending: "המספרה עוד לא אישרה אותך.",
		blocked: "אי אפשר לקבוע לך תור כאן. דברו עם המספרה.",
	},
	yours: "התור שלך",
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
	today: "היום",
	tomorrow: "מחר",
	weekdays: ["ביום ראשון", "ביום שני", "ביום שלישי", "ביום רביעי", "ביום חמישי", "ביום שישי", "בשבת"],
};

export const COPY: Record<Language, Copy> = { ar, he };

const dayNumber = (day: LocalDay) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

export function weekdayIn(day: LocalDay, { weekdays }: Copy): string {
	return weekdays[new Date(`${day}T00:00:00Z`).getUTCDay()] ?? day;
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
