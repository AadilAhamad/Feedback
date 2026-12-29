interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Geometric feedback mark combining two overlapping speech/note silhouettes
 * with a clean folded corner representing open, anonymous dialogue.
 */
export function BrandLogo({ size = 32, className = '' }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="OpenNote logo"
      className={className}
    >
      {/* Back secondary dialogue card (slate) */}
      <rect
        x="22"
        y="10"
        width="34"
        height="28"
        rx="8"
        fill="#0F172A"
      />
      <path
        d="M44 37L52 44V33L44 37Z"
        fill="#0F172A"
      />
      {/* Crisp subtle note lines on back bubble */}
      <rect x="30" y="19" width="18" height="3" rx="1.5" fill="#475569" />
      <rect x="30" y="25.5" width="12" height="3" rx="1.5" fill="#475569" />

      {/* Crisp cutout separator halo */}
      <rect
        x="6"
        y="20"
        width="38"
        height="30"
        rx="10"
        fill="#F8FAFC"
      />

      {/* Front primary feedback speech/note bubble (teal) */}
      <path
        d="M16 22H34C38.4183 22 42 25.5817 42 30V40C42 44.4183 38.4183 48 34 48H22L13 55.5C12.2268 56.1443 11.0526 55.5944 11.0526 54.5882V47.65C9.22263 46.2089 8 43.9721 8 41.45V30C8 25.5817 11.5817 22 16 22Z"
        fill="#0F766E"
      />

      {/* Open feedback note lines inside front bubble */}
      <rect x="15.5" y="30.5" width="19" height="3.2" rx="1.6" fill="#FFFFFF" />
      <rect x="15.5" y="37.2" width="12.5" height="3.2" rx="1.6" fill="#CCFBF1" />
    </svg>
  );
}
