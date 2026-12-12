import { createContext, createElement, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/axiosInstance.js';

/**
 * The browser never inspects tier names. It asks the server (Entitlement Service)
 * for a map of feature -> allowed, and renders from that. can('chat') is just a lookup.
 */
const EntitlementContext = createContext(null);

export function EntitlementProvider({ children }) {
  const [summary, setSummary] = useState(null);

  const refresh = useCallback(async () => {
    const { data } = await api.get('/therapists/me/entitlements');
    setSummary(data);
    return data;
  }, []);

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  const can = useCallback((key) => Boolean(summary && summary.access[key] && summary.access[key].allowed), [summary]);

  // Opens the same upgrade modal that a blocked API call would
  const promptUpgrade = useCallback(
    (key, message) => {
      const a = summary && summary.access[key];
      window.dispatchEvent(
        new CustomEvent('upgrade-required', {
          detail: { feature: key, reason: a && a.reason, upgradeTo: a && a.upgradeTo, message: message || 'This is not included in your current plan.' },
        })
      );
    },
    [summary]
  );

  const value = { summary, can, refresh, promptUpgrade, loading: !summary };
  return createElement(EntitlementContext.Provider, { value }, children);
}

export const useEntitlement = () => useContext(EntitlementContext);
