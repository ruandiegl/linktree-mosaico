import { QueryClient, useQuery } from "@tanstack/react-query";
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 15000, refetchOnWindowFocus: true },
    mutations: { retry: false },
  },
});
function expiredSession() {
  const privateQueries = {
    predicate: (query: { queryKey: readonly unknown[] }) =>
      !["profile", "cookies", "policy"].includes(String(query.queryKey[0])) &&
      !(query.queryKey[0] === "home" && query.queryKey[1] === "public"),
  };
  void queryClient.cancelQueries(privateQueries);
  queryClient.removeQueries(privateQueries);
  queryClient.setQueryData(["profile"], null);
}
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}
let renewal: Promise<void> | undefined;
async function csrfToken() {
  const res = await fetch("/api/v1/auth/csrf", {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Não foi possível verificar a conexão.");
  return (await res.json()).token as string;
}
async function renew() {
  const work = async () => {
    const res = await fetch("/api/v1/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      headers: { "x-csrf-token": await csrfToken() },
    });
    if (!res.ok && res.status !== 409)
      throw new ApiError(
        401,
        "UNAUTHENTICATED",
        "Sua sessão expirou. Entre novamente.",
      );
  };
  if (!renewal)
    renewal = (
      navigator.locks
        ? navigator.locks.request("mosaico-refresh", work)
        : work()
    )
      .then(() => undefined)
      .catch((error) => {
        if (error instanceof ApiError && error.status === 401) expiredSession();
        throw error;
      })
      .finally(() => {
        renewal = undefined;
      });
  return renewal;
}
export async function api<T = any>(
  path: string,
  method = "GET",
  body?: unknown,
  retry = true,
): Promise<T> {
  const multipart = body instanceof FormData;
  const headers: Record<string, string> = {};
  if (body && !multipart) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["x-csrf-token"] = await csrfToken();
  const res = await fetch(`/api/v1${path}`, {
    method,
    credentials: "same-origin",
    headers,
    body: body ? (multipart ? body : JSON.stringify(body)) : undefined,
  });
  if (
    res.status === 401 &&
    retry &&
    !["/auth/login", "/auth/refresh"].includes(path)
  ) {
    await renew();
    return api<T>(path, method, body, false);
  }
  const data = res.status === 204 ? {} : await res.json();
  if (!res.ok) {
    if (res.status === 401 && path !== "/auth/login") expiredSession();
    if (retry && data.error?.code === "CSRF")
      return api<T>(path, method, body, false);
    throw new ApiError(
      res.status,
      data.error?.code || "FAILED",
      data.error?.message || "Não foi possível concluir.",
      data.error?.fieldErrors,
    );
  }
  return data as T;
}
export async function reauthenticate(password: string) {
  try {
    await api("/auth/reauthenticate", "POST", { password });
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.fieldErrors?.password || error.code === "INVALID_CREDENTIALS")
    )
      throw new ApiError(error.status, error.code, error.message, {
        reauthPassword: error.fieldErrors?.password || [error.message],
      });
    throw error;
  }
}
export function useApi<T>(key: string[], path: string, enabled = true) {
  return useQuery<T>({
    queryKey: key,
    queryFn: () => api<T>(path),
    enabled,
    refetchInterval: 60000,
  });
}
export async function refreshData() {
  await queryClient.invalidateQueries();
}
