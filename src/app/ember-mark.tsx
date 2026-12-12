type EmberMarkProps = {
  size?: number;
  className?: string;
};

export function EmberMark({ size = 32, className }: EmberMarkProps) {
  return (
    <svg className={`ember-mark${className ? ` ${className}` : ""}`} width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
      <rect x="16" y="2" width="16" height="16" rx="5" fill="#0AB39F" />
      <rect x="2" y="16" width="16" height="16" rx="5" fill="#08736D" />
      <rect x="30" y="16" width="16" height="16" rx="5" fill="#13B9AE" />
      <rect x="16" y="30" width="16" height="16" rx="5" fill="#36A9E8" />
      <rect x="16" y="16" width="16" height="16" rx="4" fill="#078F87" />
    </svg>
  );
}

export function EmberWordmark({ className }: { className?: string }) {
  return <span className={`ember-wordmark${className ? ` ${className}` : ""}`}>Ember</span>;
}
