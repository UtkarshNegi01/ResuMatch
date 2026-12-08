import { useEffect, useState } from "react";
import axios from "axios";

/**
 * Loads GET /api/resume/prefill (account details + the parsed uploaded resume).
 * Pass `initial` to skip the request when the data is already known (the template page
 * hands it to the editor). On failure `prefill` stays null and `failed` is true; the
 * templates still render, with every field marked as needing to be filled.
 */
export const usePrefill = (initial = null) => {
  const [prefill, setPrefill] = useState(initial);
  const [loading, setLoading] = useState(!initial);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(initial ? -1 : 0);

  useEffect(() => {
    if (attempt < 0) return; // data was handed in
    let ignore = false;
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/resume/prefill`)
      .then((res) => {
        if (!ignore) setPrefill(res.data);
      })
      .catch(() => {
        if (!ignore) setFailed(true);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [attempt]);

  const retry = () => {
    setLoading(true);
    setFailed(false);
    setAttempt((n) => Math.max(n, 0) + 1);
  };

  return { prefill, loading, failed, retry };
};
