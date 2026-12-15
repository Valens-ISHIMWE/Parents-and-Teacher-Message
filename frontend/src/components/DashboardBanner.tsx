type DashboardBannerProps = {
  /** Path of a photo in /public, e.g. "/images/banner-parent.webp". */
  image: string;
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** CSS background-position for the photo, e.g. "center 35%". */
  position?: string;
  className?: string;
  /** Optional content shown on the right (badges, steps, actions). */
  children?: React.ReactNode;
};

/**
 * A photo banner for dashboard pages: the image sits under a brand-tinted
 * gradient that is dark on the left (where the text is) and opens up to the right.
 */
export default function DashboardBanner({
  image,
  eyebrow,
  title,
  subtitle,
  position = "center",
  className = "",
  children,
}: DashboardBannerProps) {
  return (
    <div className={`relative isolate overflow-hidden rounded-2xl bg-slate-900 shadow-sm ring-1 ring-slate-900/5 ${className}`}>
      <div
        className="absolute inset-0 -z-10 bg-cover"
        style={{ backgroundImage: `url('${image}')`, backgroundPosition: position }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(15,23,42,0.88)_0%,rgba(23,37,84,0.70)_45%,rgba(30,64,175,0.20)_100%)]"
        aria-hidden="true"
      />
      <div className="flex h-full flex-col gap-3 px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">{eyebrow}</p>
          )}
          <p className="mt-0.5 truncate text-lg font-bold tracking-tight sm:text-xl">{title}</p>
          {subtitle && <p className="mt-0.5 text-xs text-blue-100/85 sm:text-[13px]">{subtitle}</p>}
        </div>
        {children && <div className="shrink-0 self-start rounded-xl bg-slate-950/50 px-3 py-2 ring-1 ring-white/15 backdrop-blur-sm sm:self-auto">{children}</div>}
      </div>
    </div>
  );
}
