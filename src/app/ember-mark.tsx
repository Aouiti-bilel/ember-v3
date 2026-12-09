type EmberMarkProps = {
  size?: number;
  className?: string;
};

export function EmberMark({ size = 32, className }: EmberMarkProps) {
  return (
    <svg className={`ember-mark${className ? ` ${className}` : ""}`} width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
      <path d="M32.8 13.2C29.5 7.6 22.5 5.4 16.4 7.8 9.5 10.5 5.8 17.2 7.3 24.1 8.8 31.5 15.5 36.9 23.4 36.8c4.8-.1 8.7-2.4 11.3-6.4" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 22.2h26" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M30.7 12.7c.3-5.4 4-8.2 9.7-7.9-.2 5.6-3.8 8.9-9.7 9.4-.3-.5-.3-1-.1-1.5Z" fill="#9BB28B" />
    </svg>
  );
}

export function EmberWordmark({ className }: { className?: string }) {
  return <span className={`ember-wordmark${className ? ` ${className}` : ""}`}>ember</span>;
}
