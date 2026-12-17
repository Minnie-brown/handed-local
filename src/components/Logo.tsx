export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="19" fill="#ffc6da" />
      <path d="M11 24c3-6 6-9 9-9s6 3 9 9" stroke="#3b1c52" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <circle cx="20" cy="27" r="3.4" fill="#e5337a" />
    </svg>
  );
}
