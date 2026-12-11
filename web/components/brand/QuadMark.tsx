export function QuadMark({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" fill="none" role="img" aria-label="Quad">
      <rect x="3.25" y="3.25" width="21.5" height="21.5" rx="5.5" stroke="currentColor" strokeWidth="2.5" />
      <rect x="7.5" y="7.5" width="7" height="7" rx="1.75" fill="currentColor" />
      <path d="M17.5 17.5 28.5 28.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function QuadLockup({ size = 24 }: { size?: number }) {
  return <span className="quad-lockup"><QuadMark size={size} /><span>quad</span></span>;
}
