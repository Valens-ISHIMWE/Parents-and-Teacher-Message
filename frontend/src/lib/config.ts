/**
 * Where the Django backend lives.
 *
 * NEXT_PUBLIC_API_BASE_URL wins when it is set to a real host. Otherwise (or when a
 * localhost value leaks into a deployed build) we fall back to the deployed Render
 * backend in production and to the local Django server in development, so the live
 * site never points visitors at their own machine.
 */
const PRODUCTION_API_BASE_URL = "https://parents-and-teacher-message.onrender.com/api";
const LOCAL_API_BASE_URL = "http://127.0.0.1:8000/api";

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/i;

function isLocalUrl(url: string) {
  try {
    return LOCAL_HOST.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

function resolveApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "") || "";

  if (typeof window !== "undefined") {
    // In the browser: a localhost API is only usable when the site itself runs locally.
    const siteIsLocal = LOCAL_HOST.test(window.location.hostname);
    if (configured && (siteIsLocal || !isLocalUrl(configured))) return configured;
    return siteIsLocal ? LOCAL_API_BASE_URL : PRODUCTION_API_BASE_URL;
  }

  // On the server / at build time (e.g. statically rendered pages).
  const deployed = Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
  if (configured && !(deployed && process.env.VERCEL && isLocalUrl(configured))) return configured;
  return deployed ? PRODUCTION_API_BASE_URL : LOCAL_API_BASE_URL;
}

export const API_BASE_URL = resolveApiBaseUrl();

/** Django admin, served by the same backend at /admin/. */
export const ADMIN_URL = API_BASE_URL.replace(/\/api$/, "") + "/admin/";
