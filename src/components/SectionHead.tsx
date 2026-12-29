interface SectionHeadProps {
  /** Numer i nazwa działu, np. "01 / DEMO NA ŻYWO". */
  kicker: string;
  title: string;
  lead?: string;
  isCentered?: boolean;
}

export function SectionHead({ kicker, title, lead, isCentered = false }: SectionHeadProps) {
  return (
    <div className="section-head" data-centered={isCentered || undefined}>
      <div>
        <p className="kicker mono">{kicker}</p>
        <h2>{title}</h2>
      </div>
      {lead && <p className="section-lead">{lead}</p>}
    </div>
  );
}
