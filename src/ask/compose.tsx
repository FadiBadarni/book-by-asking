import { useAiConnect } from "@tensorpass/aiconnect-react";
import { type FormEvent, type KeyboardEvent, useEffect, useEffectEvent, useRef } from "react";
import styles from "./compose.module.css";
import type { Copy } from "./copy.ts";
import { Foot } from "./foot.tsx";
import { LONG } from "./sentence.tsx";
import { Stretched } from "./stretched.tsx";

interface Props {
	copy: Copy;
	/** What came back in place of an answer: the AI's own words, or why it could not speak. */
	reply: { text: string; failed: boolean } | null;
	draft: string;
	onDraft: (draft: string) => void;
	onSend: () => void;
	/** Why the last step failed. */
	trouble: string | null;
}

/** Up to this many letters, what the AI asks back is set as large as the page's own question. */
const SHORT = 26;

/** The page's question, and a place to answer it in one's own words. */
export function Compose({ copy, reply, draft, onDraft, onSend, trouble }: Props) {
	const { state, openPicker } = useAiConnect();
	const field = useRef<HTMLTextAreaElement>(null);
	const account = state.status === "connected" ? state.providerName : null;

	const onShown = useEffectEvent(() => {
		if (!field.current) return;
		const { value } = field.current;
		// On a slow phone words can be typed before the page listens to them.
		if (value !== draft) onDraft(value);
		field.current.focus({ preventScroll: true });
		field.current.setSelectionRange(value.length, value.length);
	});
	useEffect(() => onShown(), []);

	const submit = (event: FormEvent) => {
		event.preventDefault();
		if (draft.trim()) onSend();
		else field.current?.focus();
	};

	const onKeyDown = (event: KeyboardEvent) => {
		// Enter that confirms a word in an input method is not Enter that sends.
		if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
		submit(event);
	};

	return (
		<form className={styles.compose} onSubmit={submit}>
			{reply ? (
				<h1
					className={reply.text.length > SHORT ? styles.reply : styles.asks}
					data-moves="question"
					// A failure is told in the page's language, though it may start with the account's Latin name.
					dir={reply.failed ? undefined : "auto"}
					role="status"
				>
					{reply.text.length > SHORT ? reply.text : <Stretched text={reply.text} />}
				</h1>
			) : (
				<h1 className={styles.when} data-moves="question">
					{copy.when.map((word) => (
						<Stretched key={word} text={word} widens />
					))}
				</h1>
			)}
			<textarea
				ref={field}
				className={styles.field}
				data-moves="sentence"
				data-long={draft.length > LONG}
				aria-label={copy.field}
				placeholder={reply ? undefined : copy.example}
				value={draft}
				rows={1}
				maxLength={300}
				dir={draft ? "auto" : "rtl"}
				enterKeyHint="search"
				onChange={(event) => onDraft(event.target.value)}
				onKeyDown={onKeyDown}
			/>
			<Foot
				urgent={trouble !== null}
				note={
					trouble ?? (
						<>
							{reply && !reply.failed ? copy.answered(account) : copy.reader(account)}{" "}
							<button type="button" onClick={openPicker}>
								{account ? copy.changeMine : copy.useMine}
							</button>
						</>
					)
				}
				bar={{ text: copy.show, submit: true }}
			/>
		</form>
	);
}
