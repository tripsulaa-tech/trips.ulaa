/** The two media outlines used by `.ulaa-wave` headers, as fractions of the box: phones and desktop. */
export default function WaveClipPaths() {
  return (
    <svg width="0" height="0" aria-hidden="true" className="absolute">
      <clipPath id="ulaa-wave-phone" clipPathUnits="objectBoundingBox">
        <path d="M0 .12C.2-.02.4.15.62.08C.8.02.9.05 1 0V.95C.75 1.03.6.9.38.95C.2 1 .08.98 0 .93Z" />
      </clipPath>
      <clipPath id="ulaa-wave-desk" clipPathUnits="objectBoundingBox">
        <path d="M.565 0H1V.8C.964.885.911.958.845.98C.65 1.01.32 1 .19.854C.137.781.093.698.095.563C.089.438.113.313.167.25C.208.198.274.192.333.177C.429.15.512.094.565 0Z" />
      </clipPath>
    </svg>
  );
}
