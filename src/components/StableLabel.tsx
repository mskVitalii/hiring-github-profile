/**
 * A label that is as wide as the widest of its variants, so switching between
 * them (e.g. "Checking…" → "Get user & token from GitHub" after hydration)
 * doesn't resize the button and rewrap the row it sits in. Hidden variants
 * keep their space (visibility: hidden) and are out of the accessibility tree.
 */
export default function StableLabel({ labels, active }: { labels: string[]; active: number }) {
  return (
    <span className='inline-grid text-center'>
      {labels.map((label, i) => (
        <span key={i} className={`[grid-area:1/1] ${i === active ? '' : 'invisible'}`}>
          {label}
        </span>
      ))}
    </span>
  );
}
