import { useEffect, useState } from "react";
import { api } from "../services/api.js";

export function useFinancialQuery(url, refresh = 0) {
  const requestKey = url ? `${url}\u0000${refresh}` : null;
  const [state, setState] = useState({
    requestKey: null,
    url: null,
    data: null,
    error: "",
  });

  useEffect(() => {
    if (!url || !requestKey) return undefined;
    const controller = new AbortController();
    let active = true;
    api(url, { signal: controller.signal })
      .then((data) => {
        if (active) setState({ requestKey, url, data, error: "" });
      })
      .catch((error) => {
        if (error?.name === "AbortError") return;
        if (active)
          setState({ requestKey, url, data: null, error: error.message });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [url, refresh, requestKey]);

  if (!url) {
    return { loading: false, data: null, error: "" };
  }

  const loading = state.requestKey !== requestKey;
  const sameUrl = state.url === url;
  return {
    loading,
    data: sameUrl ? state.data : loading ? null : state.data,
    error: loading ? "" : state.error,
  };
}
