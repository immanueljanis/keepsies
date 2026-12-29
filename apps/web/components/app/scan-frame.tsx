export function ScanFrame({ children }: { children?: React.ReactNode }) {
  return (
    <div className="relative flex min-h-80 flex-1 items-center justify-center overflow-hidden rounded-3xl bg-lens text-accent-fg @3xl:aspect-4/3 @3xl:flex-none">
      {children}
      <svg
        aria-hidden
        viewBox="0 0 256 256"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        className="absolute top-1/2 left-1/2 size-64 -translate-1/2"
      >
        <path d="M4 56V40A36 36 0 0 1 40 4h16M200 4h16a36 36 0 0 1 36 36v16M252 200v16a36 36 0 0 1-36 36h-16M56 252H40a36 36 0 0 1-36-36v-16" />
      </svg>
    </div>
  );
}
