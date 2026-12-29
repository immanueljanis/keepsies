import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-tight whitespace-nowrap transition duration-150 ease-soft active:scale-[0.97] disabled:active:scale-100 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-fg hover:bg-accent-hover disabled:bg-border-strong",
        secondary: "bg-surface-raised text-text-primary hover:bg-surface-raised/70",
        soft: "bg-surface-base text-text-primary hover:bg-surface-sunken",
      },
      size: { sm: "min-h-12 px-5 text-base", md: "min-h-14 px-5 text-base", lg: "min-h-15 px-6 text-lg" },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "lg" },
  },
);

type Look = VariantProps<typeof buttonVariants>;

interface ButtonProps extends Look, React.ComponentProps<"button"> {
  /** What is going on, while the person has to wait. It takes the place of the label. */
  busy?: string | null | false;
}

export function Button({ variant, size, block, busy, disabled, className, children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || !!busy}
      aria-busy={!!busy}
      className={cn(buttonVariants({ variant, size, block }), busy && (variant ?? "primary") === "primary" && "button-busy disabled:bg-accent", className)}
      {...props}
    >
      {busy ? (
        <span role="status" className="flex animate-rise items-center gap-2.5">
          <LoaderCircle aria-hidden className="animate-spin" />
          {busy}
        </span>
      ) : (
        children
      )}
    </button>
  );
}

export function ButtonLink({ variant, size, block, className, ...props }: Look & React.ComponentProps<typeof Link>) {
  return <Link className={cn(buttonVariants({ variant, size, block }), className)} {...props} />;
}
