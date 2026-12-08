import { useEffect, useState } from "react";
import { api } from "../services/api.js";

export function useFinancialQuery(url, refresh = 0) {
  const requestKey = url ? `${url}\u0000${refresh}` : null;
  const [state, setState] = useState({
    requestKey: null,
    data: null,
    error: "",
  });

  useEffect(() => {
    if (!url || !requestKey) return undefined;
    let active = true;
    api(url)
      .then((data) => {
        if (active) setState({ requestKey, data, error: "" });
      })
      .catch((error) => {
        if (active) setState({ requestKey, data: null, error: error.message });
      });
    return () => {
      active = false;
    };
  }, [url, refresh, requestKey]);

  if (!url) {
    return { loading: false, data: null, error: "" };
  }

  const loading = state.requestKey !== requestKey;
  return {
    loading,
    data: loading ? null : state.data,
    error: loading ? "" : state.error,
  };
}
