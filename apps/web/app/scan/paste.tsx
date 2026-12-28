import type { SubmitEvent } from "react";

export function Paste({ onRead }: { onRead: (text: string) => void }) {
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onRead(String(new FormData(event.currentTarget).get("code") ?? ""));
  };
  return (
    <form onSubmit={submit}>
      <label htmlFor="code">Or paste a bill link or a Stellar address</label>
      <br />
      <input id="code" name="code" required autoComplete="off" spellCheck={false} /> <button type="submit">Open</button>
    </form>
  );
}
