import { useEffect, useState } from "react";
import { api } from "../services/api.js";
export function useFinancialQuery(url, refresh = 0) {
  const requestKey = `${url}\u0000${refresh}`;
  const [state, setState] = useState({
    requestKey: null,
    data: null,
    error: "",
  });
  useEffect(() => {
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
  const loading = state.requestKey !== requestKey;
  return {
    loading,
    data: loading ? null : state.data,
    error: loading ? "" : state.error,
  };
}
