/** ReviewWorks tree mark on a white tile, for use on the forest header band. */
export default function LogoTile({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const icon = size === 'lg' ? 'w-7 h-7' : 'w-6 h-6';
  return (
    <span className={`${box} inline-flex items-center justify-center rounded-md bg-white`} aria-hidden="true">
      <svg className={icon} viewBox="0 0 32 32" fill="none">
        <rect x="14" y="22" width="4" height="8" rx="1" fill="#5c410a" />
        <polygon points="16,2 24,12 20,12 26,20 6,20 12,12 8,12" fill="#154c21" />
      </svg>
    </span>
  );
}
