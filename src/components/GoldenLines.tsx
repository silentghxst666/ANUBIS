/**
 * The construction drawing from the Oculus 1.618 print: a golden rectangle divided into
 * squares, with its spiral. The collection on the home page is laid out on the same lines.
 * Wide on desktop, turned upright on phones and tablets.
 */
export default function GoldenLines() {
  const shared = { fill: "none", stroke: "currentColor", "aria-hidden": true } as const;
  return (
    <div className="golden pointer-events-none absolute inset-0 text-fg/25">
      <svg {...shared} strokeWidth={1.3} viewBox="0 0 1618 1000" className="hidden h-full w-full overflow-visible lg:block">
        <path pathLength={1} d="M0 0H1618V1000H0Z" />
        <path pathLength={1} d="M1000 0V1000" />
        <path pathLength={1} d="M1000 618H1618" />
        <path pathLength={1} d="M1236 618V1000" />
        <path pathLength={1} d="M1000 764H1236" />
        <path pathLength={1} d="M0 1000A1000 1000 0 0 1 1000 0A618 618 0 0 1 1618 618A382 382 0 0 1 1236 1000A236 236 0 0 1 1000 764A146 146 0 0 1 1146 618" />
      </svg>
      <svg {...shared} strokeWidth={2.6} viewBox="0 0 1000 1618" className="h-full w-full overflow-visible lg:hidden">
        <path pathLength={1} d="M0 0H1000V1618H0Z" />
        <path pathLength={1} d="M0 1000H1000" />
        <path pathLength={1} d="M618 1000V1618" />
        <path pathLength={1} d="M618 1236H1000" />
        <path pathLength={1} d="M764 1000V1236" />
        <path pathLength={1} d="M1000 0A1000 1000 0 0 0 0 1000A618 618 0 0 0 618 1618A382 382 0 0 0 1000 1236A236 236 0 0 0 764 1000A146 146 0 0 0 618 1146" />
      </svg>
    </div>
  );
}
