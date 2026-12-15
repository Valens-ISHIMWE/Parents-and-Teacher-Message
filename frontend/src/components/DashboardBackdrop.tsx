type DashboardBackdropProps = {
  /** Which faint photo sits behind the dashboard. */
  image?: "classroom" | "desk" | "collab";
};

const images = {
  classroom: "/images/dashboard-classroom.webp",
  desk: "/images/dashboard-desk.webp",
  collab: "/images/auth-login.webp",
};

/**
 * A clear, mostly transparent decorative layer for dashboard pages: a faint
 * school photo, a soft light wash, a subtle dot grid and brand-colored glows.
 * Fixed to the viewport so it stays put while panels scroll.
 */
export default function DashboardBackdrop({ image = "classroom" }: DashboardBackdropProps) {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0 bg-cover bg-center opacity-[0.16] saturate-[0.85]"
        style={{ backgroundImage: `url('${images[image]}')` }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(243,246,251,0.55)_0%,rgba(243,246,251,0.78)_45%,rgba(243,246,251,0.92)_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(rgba(30,64,175,0.07)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(180deg,black,transparent_75%)]" />
      <div className="absolute -top-28 right-[-6rem] h-80 w-80 rounded-full bg-blue-200/30 blur-3xl" />
      <div className="absolute bottom-[-4rem] left-[-5rem] h-72 w-72 rounded-full bg-emerald-100/40 blur-3xl" />
    </div>
  );
}
