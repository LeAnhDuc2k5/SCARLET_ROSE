import Link from 'next/link';

type BrandLogoProps = {
  brand?: string;
  logoUrl?: string;
  href?: string;
  variant?: 'navy' | 'light' | 'mark';
  className?: string;
};

export function BrandLogo({
  brand = 'SCARLET ROSE',
  logoUrl,
  href = '/',
  variant = 'navy',
  className = '',
}: BrandLogoProps) {
  const src = logoUrl
    ? logoUrl
    : variant === 'light'
      ? '/brand/scarlet-rose-logo-white.svg'
      : variant === 'mark'
        ? '/brand/scarlet-rose-mark.svg'
        : '/brand/scarlet-rose-logo.svg';

  const content = (
    <img
      src={src}
      alt={brand}
      className={variant === 'mark' ? 'brand-mark-img' : 'brand-logo-img'}
    />
  );

  if (!href) {
    return <span className={`brand-logo ${className}`.trim()}>{content}</span>;
  }

  return (
    <Link href={href} className={`brand-logo ${className}`.trim()} aria-label={brand}>
      {content}
    </Link>
  );
}
