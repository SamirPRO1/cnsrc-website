"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { RaceFileMeta } from "@/lib/admin/raceFilesIo";
import { getIRacingCustomerIds, type Driver } from "@/lib/types";
import { useQuery } from "@/lib/admin/use-api";
import AdminButton from "./admin-button";

interface Props {
  championshipId: string;
  roundId: string;
  currentFile?: string;
  onIngested: () => void;
}

interface ImportResponse {
  filename: string;
  sessionsIngested: number;
  resultsIngested: number;
  profilesUpdated?: number;
  skippedDrivers: string[];
  unmappedClasses: string[];
  needsDriverAssignments?: boolean;
  unmatchedDrivers?: Array<{
    key: string;
    customerId?: string;
    displayName: string;
  }>;
  error?: string;
}

export default function IRacingEventPanel({
  championshipId,
  roundId,
  currentFile,
  onIngested,
}: Props) {
  const { data: files, refetch: refetchFiles } = useQuery<RaceFileMeta[]>(
    "/api/admin/race-files",
  );
  const { data: drivers, refetch: refetchDrivers } = useQuery<Driver[]>("/api/admin/drivers");
  const [selected, setSelected] = useState(currentFile ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [skippedDrivers, setSkippedDrivers] = useState<string[]>([]);
  const [unmappedClasses, setUnmappedClasses] = useState<string[]>([]);
  const [unmatchedDrivers, setUnmatchedDrivers] = useState<NonNullable<ImportResponse["unmatchedDrivers"]>>([]);
  const [driverAssignments, setDriverAssignments] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const endpoint = `/api/admin/championships/${championshipId}/rounds/${roundId}/ingest-iracing`;
  const iracingFiles = files?.filter((file) => file.format === "iracing") ?? [];

  useEffect(() => {
    setSelected(currentFile ?? "");
  }, [currentFile]);

  const handleUpload = async (file: File) => {
    setBusy(true);
    setMessage(null);
    setSkippedDrivers([]);
    setUnmappedClasses([]);
    setUnmatchedDrivers([]);
    setDriverAssignments({});
    try {
      const content = await file.text();
      const parsed: unknown = JSON.parse(content);
      if (!parsed || typeof parsed !== "object" || !("type" in parsed) || parsed.type !== "event_result") {
        setMessage("El archivo debe ser un resultado de evento de iRacing.");
        return;
      }
      const response = await fetch("/api/admin/race-files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: file.name, content }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error ?? "No se pudo subir el archivo.");
      } else {
        setSelected(data.filename);
        await refetchFiles();
        setMessage(`Archivo ${data.filename} subido.`);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo leer el archivo.");
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleIngest = async () => {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    setSkippedDrivers([]);
    setUnmappedClasses([]);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: selected, driverMappings: driverAssignments }),
      });
      const data: ImportResponse = await response.json();
      setUnmappedClasses(data.unmappedClasses ?? []);
      setSkippedDrivers(data.skippedDrivers ?? []);
      if (data.needsDriverAssignments) {
        setUnmatchedDrivers(data.unmatchedDrivers ?? []);
        setMessage("Asigna cada piloto del archivo a su perfil para continuar con la importación.");
        return;
      }
      if (!response.ok) {
        setMessage(data.error ?? "No se pudo ingerir el evento.");
      } else {
        setMessage(
          `${data.sessionsIngested} sesiones · ${data.resultsIngested} resultados importados. WARMUP omitido.${data.profilesUpdated ? ` ${data.profilesUpdated} perfil(es) vinculados con iRacing.` : ""}`,
        );
        setUnmatchedDrivers([]);
        setDriverAssignments({});
        await refetchDrivers();
        onIngested();
      }
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    if (!confirm("¿Vaciar los resultados importados de este evento?")) return;
    setBusy(true);
    setMessage(null);
    setSkippedDrivers([]);
    setUnmappedClasses([]);
    setUnmatchedDrivers([]);
    setDriverAssignments({});
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clear: true }),
      });
      if (!response.ok) {
        setMessage("No se pudieron vaciar los resultados.");
      } else {
        setSelected("");
        setMessage("Resultados del evento eliminados.");
        onIngested();
      }
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setBusy(false);
    }
  };

  const assignmentsComplete = unmatchedDrivers.every(
    (driver) => !!driverAssignments[driver.key],
  ) && new Set(Object.values(driverAssignments)).size === unmatchedDrivers.length;

  return (
    <div
      style={{
        background: "var(--bg-surface-p1)",
        border: "1px solid var(--border-accent)",
        padding: 14,
        marginBottom: 16,
      }}
    >
      <div style={{ marginBottom: 10 }}>
        <h3 className="label" style={{ margin: "0 0 5px" }}>
          Resultados de evento iRacing
        </h3>
        <p style={{ color: "var(--text-tertiary)", fontSize: 11, margin: 0 }}>
          Sube un solo archivo: se importan PRACTICE, QUALIFY, HEAT 1 y FEATURE; WARMUP se descarta.
        </p>
        <p style={{ color: "var(--text-tertiary)", fontSize: 11, margin: "5px 0 0" }}>
          Se buscan perfiles primero por customer ID y luego por nombre. Los IDs asignados o encontrados por nombre se agregan al perfil y sirven para futuras importaciones. En multiclass, configura el iRacing class ID de cada clase.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(180px, 1fr) auto auto",
          gap: 8,
          alignItems: "center",
        }}
      >
        <select
          value={selected}
          disabled={busy}
          onChange={(event) => {
            setSelected(event.target.value);
            setUnmatchedDrivers([]);
            setDriverAssignments({});
            setMessage(null);
            setSkippedDrivers([]);
            setUnmappedClasses([]);
          }}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "7px 8px",
            fontSize: 12,
            background: "var(--bg-surface)",
            border: "1px solid var(--border-primary)",
            color: "var(--text-primary)",
            fontFamily: "var(--font-mono)",
          }}
        >
          <option value="">Selecciona un archivo iRacing...</option>
          {iracingFiles.map((file) => (
            <option key={file.filename} value={file.filename}>
              {[file.filename, file.eventName, file.trackName].filter(Boolean).join(" · ")}
            </option>
          ))}
        </select>

        <AdminButton
          variant="secondary"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
          style={{ fontSize: 11, padding: "6px 12px", whiteSpace: "nowrap" }}
        >
          + Subir
        </AdminButton>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: "none" }}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleUpload(file);
          }}
        />
        <AdminButton
          onClick={handleIngest}
          disabled={busy || !selected || (unmatchedDrivers.length > 0 && !assignmentsComplete)}
          style={{ fontSize: 11, padding: "6px 12px", whiteSpace: "nowrap" }}
        >
          {busy ? "Procesando..." : unmatchedDrivers.length > 0 ? "Asignar perfiles e ingerir" : "Ingerir evento"}
        </AdminButton>
        {currentFile && (
          <AdminButton
            variant="danger"
            onClick={handleClear}
            disabled={busy}
            style={{ gridColumn: "1 / -1", justifySelf: "end", fontSize: 11, padding: "6px 12px" }}
          >
            Vaciar resultados
          </AdminButton>
        )}
      </div>

      {unmatchedDrivers.length > 0 && (
        <div style={{ marginTop: 14, borderTop: "1px solid var(--border-hairline)", paddingTop: 12 }}>
          <h4 className="label" style={{ margin: "0 0 8px" }}>Asignar pilotos a perfiles</h4>
          <div style={{ display: "grid", gap: 8 }}>
            {unmatchedDrivers.map((sourceDriver) => {
              const selectedElsewhere = new Set(
                Object.entries(driverAssignments)
                  .filter(([key]) => key !== sourceDriver.key)
                  .map(([, driverId]) => driverId),
              );
              const availableDrivers = (drivers ?? []).filter((driver) =>
                !selectedElsewhere.has(driver.id) || driverAssignments[sourceDriver.key] === driver.id,
              );

              return (
                <div
                  key={sourceDriver.key}
                  style={{ display: "grid", gridTemplateColumns: "minmax(180px, 1fr) minmax(220px, 1.5fr)", gap: 10, alignItems: "center" }}
                >
                  <div style={{ fontSize: 12 }}>
                    <div style={{ color: "var(--text-primary)" }}>{sourceDriver.displayName}</div>
                    <div className="mono" style={{ color: "var(--text-tertiary)", fontSize: 10 }}>
                      iRacing ID: {sourceDriver.customerId ?? "no disponible"}
                    </div>
                  </div>
                  <select
                    value={driverAssignments[sourceDriver.key] ?? ""}
                    disabled={busy || !drivers}
                    onChange={(event) => setDriverAssignments((current) => ({
                      ...current,
                      [sourceDriver.key]: event.target.value,
                    }))}
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "7px 8px",
                      fontSize: 12,
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-primary)",
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    <option value="">Selecciona un perfil...</option>
                    {availableDrivers.map((driver) => (
                      <option key={driver.id} value={driver.id}>
                        {driver.number ? `#${driver.number} ` : ""}{driver.name}
                        {getIRacingCustomerIds(driver).length > 0
                          ? ` · iRacing ${getIRacingCustomerIds(driver).join(", ")}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 10 }}>
            <p style={{ color: "var(--text-tertiary)", fontSize: 11, margin: 0 }}>
              ¿Falta un perfil? <Link href="/admin/drivers" target="_blank" style={{ color: "var(--text-secondary)" }}>Créalo en Pilotos</Link> y actualiza la lista.
            </p>
            <AdminButton
              variant="secondary"
              onClick={() => void refetchDrivers()}
              disabled={busy}
              style={{ fontSize: 10, padding: "4px 9px", whiteSpace: "nowrap" }}
            >
              Actualizar perfiles
            </AdminButton>
          </div>
        </div>
      )}

      {currentFile && (
        <div className="mono" style={{ marginTop: 8, fontSize: 11, color: "var(--status-success)" }}>
          Evento asociado: {currentFile}
        </div>
      )}
      {message && (
        <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-secondary)" }}>
          {message}
          {skippedDrivers.length > 0 && (
            <div style={{ marginTop: 5, color: "var(--status-warning)" }}>
              Pilotos sin coincidencia en el registro: {skippedDrivers.join(", ")}
            </div>
          )}
          {unmappedClasses.length > 0 && (
            <div style={{ marginTop: 5, color: "var(--status-warning)" }}>
              Clases sin mapeo: {unmappedClasses.join(", ")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
