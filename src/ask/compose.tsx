import { useAiConnect } from "@tensorpass/aiconnect-react";
import { type FormEvent, type KeyboardEvent, useEffect, useRef } from "react";
import styles from "./compose.module.css";
import type { Copy } from "./copy.ts";
import { Foot } from "./foot.tsx";
import { Stretched } from "./stretched.tsx";

interface Props {
	copy: Copy;
	/** What the customer's AI said back, in place of the page's question. */
	reply: string | null;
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

	useEffect(() => {
		field.current?.focus({ preventScroll: true });
	}, []);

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
					className={reply.length > SHORT ? styles.reply : styles.asks}
					data-moves="question"
					dir="auto"
					role="status"
				>
					{reply.length > SHORT ? reply : <Stretched text={reply} />}
				</h1>
			) : (
				<h1 className={styles.when} data-moves="question">
					{copy.when.map((word) => (
						<Stretched key={word} text={word} />
					))}
				</h1>
			)}
			<textarea
				ref={field}
				className={styles.field}
				data-moves="sentence"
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
							{copy.reader(account)}{" "}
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
