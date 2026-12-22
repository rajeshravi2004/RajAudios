/** Rajify mark: acid-lime square with a play wedge cut into scan lines (Neon Grid identity). */
export function BrandMark({ size = 44 }) {
  return (
    <span
      role="img"
      aria-label="Rajify logo"
      style={{ display: 'grid', placeItems: 'center', width: size, height: size, flexShrink: 0, background: 'var(--accent)', color: 'var(--accent-ink)' }}
    >
      <svg width={size} height={size} viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">
        <defs><clipPath id="rajify-wedge"><path d="M16 12v40l34-20z" /></clipPath></defs>
        <g clipPath="url(#rajify-wedge)">
          <rect x="16" y="12" width="40" height="7" /><rect x="16" y="21" width="40" height="7" /><rect x="16" y="30" width="40" height="7" />
          <rect x="16" y="39" width="40" height="7" /><rect x="16" y="48" width="40" height="7" />
        </g>
      </svg>
    </span>
  )
}
