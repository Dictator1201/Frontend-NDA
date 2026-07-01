export function ArthMark({ className, title = 'Arth' }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      role="img"
      aria-label={title}
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <title>{title}</title>
      <rect x="14" y="18" width="52" height="5" rx="2.5" fill="currentColor" />
      <rect x="19" y="24" width="4.4" height="26" fill="currentColor" />
      <rect x="30.8" y="24" width="4.4" height="35" fill="currentColor" />
      <rect x="42.6" y="24" width="4.4" height="26" fill="currentColor" />
      <polygon points="53,24 66,42 53,60" fill="#F07222" />
    </svg>
  );
}
