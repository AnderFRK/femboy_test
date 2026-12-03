import { useState, useCallback } from "react";
import { api, ensureSession } from "../api";
export default function useAnalysisHistory() {
  const [historial, setHistorial] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const cargarHistorial = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      await ensureSession();
      setHistorial(await api("/history"));
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);
  const guardarAnalisis = useCallback(async (_userLocalId, detalles) => {
    setError(null);
    try {
      await ensureSession();
      const data = await api("/history", {
        method: "POST",
        body: JSON.stringify(detalles),
      });
      setHistorial((prev) => [data, ...prev].slice(0, 50));
      return data;
    } catch (e) {
      setError(e.message);
      return null;
    }
  }, []);
  const eliminarHistorial = useCallback(async () => {
    setError(null);
    try {
      await ensureSession();
      await api("/history", { method: "DELETE" });
      setHistorial([]);
    } catch (e) {
      setError(e.message);
    }
  }, []);
  return {
    historial,
    cargando,
    error,
    cargarHistorial,
    guardarAnalisis,
    eliminarHistorial,
  };
}
