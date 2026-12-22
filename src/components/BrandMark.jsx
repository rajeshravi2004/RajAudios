/** Rajify mark — acid-lime square with a play wedge (Neon Grid identity). */
export function BrandMark({ size = 44 }) {
  return (
    <span
      role="img"
      aria-label="Rajify logo"
      style={{ display: 'grid', placeItems: 'center', width: size, height: size, flexShrink: 0, background: 'var(--accent)', color: 'var(--accent-ink)' }}
    >
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>
    </span>
  )
}
