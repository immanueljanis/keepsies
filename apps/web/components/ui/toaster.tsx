"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ArrowRight, Check, X } from "lucide-react";

interface Message {
  id: number;
  title: string;
  note: string;
  good?: boolean;
}

const SHOWN_MS = 7_000;
let current: Message | null = null;
let count = 0;
const listeners = new Set<() => void>();

function set(next: Message | null) {
  current = next;
  listeners.forEach((notify) => notify());
}

/** Messages end with what to do next. That sentence leads, the reason goes under it. */
export function toast(text: string): () => void {
  const sentences = text.trim().split(/(?<=[.?!])\s+/);
  const title = sentences.pop()!.replace(/\.$/, "");
  const id = ++count;
  set({ id, title, note: sentences.join(" ") });
  return () => {
    if (current?.id === id) set(null);
  };
}

/** Good news. It stays while the person moves on to the next screen. */
export function celebrate(title: string, note: string) {
  set({ id: ++count, title, note, good: true });
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

export function Toaster() {
  const message = useSyncExternalStore(subscribe, () => current, () => null);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => current?.id === message.id && set(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [message]);
  return (
    <div role="alert" className="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex justify-center md:top-24 lg:top-auto lg:right-6 lg:bottom-6 lg:justify-end">
      {message && (
        <div
          key={message.id}
          className="pointer-events-auto flex w-full max-w-md animate-toast items-center gap-3.5 rounded-3xl bg-accent p-3.5 pr-2 text-accent-fg shadow-2xl"
        >
          <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-blue text-accent-fg">
            {message.good ? <Check className="size-6 animate-pop" strokeWidth={2.6} /> : <ArrowRight className="size-5" />}
          </span>
          <p className="min-w-0 flex-1">
            <b className="block text-base font-medium">{message.title}</b>
            {message.note && <span className="block text-sm opacity-75">{message.note}</span>}
          </p>
          <button type="button" aria-label="Close" onClick={() => set(null)} className="flex size-11 shrink-0 items-center justify-center rounded-full">
            <X aria-hidden className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
