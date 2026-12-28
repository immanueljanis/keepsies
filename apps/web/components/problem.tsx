export function Problem({ text }: { text: string | null }) {
  return text ? <p role="alert">{text}</p> : null;
}
