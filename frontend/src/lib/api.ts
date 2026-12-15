import { supabase } from "@/lib/supabase";
import { API_BASE_URL } from "@/lib/config";

export async function apiRequest(
  endpoint: string,
  options: RequestInit = {}
) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const accessToken = session?.access_token;

  if (!accessToken) {
    throw new Error("Please log in to continue.");
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const err = new Error(
      errorData.error || errorData.detail || `Request failed: ${response.status}`
    ) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  return response.json();
}
