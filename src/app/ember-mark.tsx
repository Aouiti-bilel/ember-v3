type EmberMarkProps = {
  size?: number;
  className?: string;
};

export function EmberMark({ size = 32, className }: EmberMarkProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="12" fill="#214A3A" />
      <path d="M29.6 8.1C20.2 9.2 11 14.6 9.1 23.4c-1.3 5.9 2.3 9.4 7.5 8.4 8.7-1.7 12.8-12.9 13-23.7Z" fill="#F4F0E5" />
      <path d="M11.5 29.3 27 11.5" stroke="#789477" strokeWidth="1.65" strokeLinecap="round" />
      <path d="M17.2 22.8h8.1m-4-4v8" stroke="#214A3A" strokeWidth="1.65" strokeLinecap="round" />
      <path d="M21.3 18.8v8m-4.1-4h8.1" stroke="#B8C99F" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  );
}
