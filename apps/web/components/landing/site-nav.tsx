"use client";

import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Wordmark } from "@/components/ui/wordmark";
import { cn } from "@/lib/utils";

const LINKS = [
  { id: "how", label: "How" },
  { id: "cost", label: "Keep or sell" },
  { id: "shop", label: "Shops" },
];

export function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [active, setActive] = useState("");

  useEffect(() => {
    const update = () => {
      setScrolled(scrollY > 24);
      // The steps have their own tabs, so the nav leaves until they are done.
      const story = document.getElementById("top");
      setHidden(scrollY > innerHeight * 0.3 && !!story && story.getBoundingClientRect().bottom > 90);
      const passed = LINKS.filter(({ id }) => {
        const el = document.getElementById(id);
        return el && el.getBoundingClientRect().top < innerHeight * 0.5;
      });
      setActive(passed.at(-1)?.id ?? "");
    };
    update();
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, []);

  return (
    <header className="open-drop pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-3.5 sm:px-8">
      <div
        data-scrolled={scrolled}
        data-hidden={hidden}
        className="site-nav pointer-events-auto flex w-full items-center justify-between gap-3 rounded-full"
      >
        <a href="#top" aria-label="Keepsies, back to top">
          <Wordmark />
        </a>
        <nav aria-label="Main" className="flex max-md:hidden">
          {LINKS.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              aria-current={active === l.id ? "true" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition duration-200 hover:text-blue",
                active === l.id ? "text-blue" : "text-text-secondary",
              )}
            >
              {l.label}
            </a>
          ))}
        </nav>
        <ButtonLink href="/home" size="sm" className="min-h-11 text-sm">
          Open app
        </ButtonLink>
      </div>
    </header>
  );
}
