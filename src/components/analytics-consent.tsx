import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { queryClient, useApi } from "@/lib/api";
import {
  syncAnalytics,
  analyticsWithdrawalKey,
  refreshAnalyticsWithdrawal,
} from "@/lib/analytics";
import type { CookiePreferences } from "@/components/cookies";

export function AnalyticsConsent({
  userId,
  sessionResolved,
}: {
  userId?: string;
  sessionResolved: boolean;
}) {
  const { pathname } = useLocation();
  const preferences = useApi<CookiePreferences>(
    ["cookies"],
    "/cookie-preferences",
  );
  useEffect(() => {
    function changed(event: StorageEvent) {
      if (event.key === analyticsWithdrawalKey || event.key === null) {
        refreshAnalyticsWithdrawal();
        void queryClient.invalidateQueries({ queryKey: ["cookies"] });
      }
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  useEffect(() => {
    syncAnalytics(
      !preferences.isError &&
        preferences.data?.recorded === true &&
        preferences.data.analytics === true,
      userId,
      pathname,
      sessionResolved && !userId,
    );
  }, [
    preferences.data,
    preferences.isError,
    pathname,
    userId,
    sessionResolved,
  ]);
  return null;
}
