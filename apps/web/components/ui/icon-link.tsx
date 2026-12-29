import Link from "next/link";

export const iconButton =
  "flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-raised transition duration-150 ease-soft hover:bg-surface-raised/70 active:scale-95 [&_svg]:size-5";

export function IconLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <Link href={href} aria-label={label} className={iconButton}>
      {children}
    </Link>
  );
}
