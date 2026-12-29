interface Props {
  icon: React.ReactNode;
  title: string;
  note?: React.ReactNode;
}

/** One thing to know or do, said once. */
export function StateCard({ icon, title, note }: Props) {
  return (
    <section role="status" className="flex flex-col gap-4 rounded-3xl bg-surface-raised p-5 @3xl:rounded-4xl @3xl:p-7">
      <span aria-hidden className="flex size-12 items-center justify-center rounded-full bg-blue/10 text-blue [&_svg]:size-5">
        {icon}
      </span>
      <div>
        <h2 className="text-2xl font-medium tracking-tight">{title}</h2>
        {note && <p className="mt-2 text-base text-text-secondary">{note}</p>}
      </div>
    </section>
  );
}
