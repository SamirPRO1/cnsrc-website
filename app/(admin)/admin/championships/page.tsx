"use client";

import Link from "next/link";
import { useState } from "react";
import type { Championship } from "@/lib/types";
import { useQuery } from "@/lib/admin/use-api";
import AdminButton from "@/components/admin/admin-button";
import AdminDialog from "@/components/admin/admin-dialog";
import ChampionshipForm from "@/components/admin/championship-form";

interface ChampSummary {
  id: string;
  name: string;
  season: string;
  year: number;
  status: string;
  rounds: number;
}

const STATUS_COLORS: Record<string, string> = {
  live: "var(--accent-red)",
  complete: "var(--status-success)",
  upcoming: "var(--status-warning)",
};

export default function ChampionshipsAdminPage() {
  const { data: champs, loading, refetch } = useQuery<ChampSummary[]>("/api/admin/championships");
  const [newChampionship, setNewChampionship] = useState<Championship | null>(null);
  const [savingNew, setSavingNew] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [savingStatusId, setSavingStatusId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [deletingChampionship, setDeletingChampionship] = useState<ChampSummary | null>(null);
  const [deletingChampionshipId, setDeletingChampionshipId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const startNewChampionship = () => {
    const nextSeasonNumber = Math.max(
      0,
      ...(champs ?? []).map((champ) =>
        Number(champ.season.match(/\d+/)?.[0] ?? 0),
      ),
    ) + 1;
    const season = `S${String(nextSeasonNumber).padStart(2, "0")}`;
    const year = Math.max(
      new Date().getFullYear(),
      ...((champs ?? []).map((champ) => champ.year + 1)),
    );
    setCreateError(null);
    setNewChampionship({
      id: `cnsrc-${season.toLowerCase()}`,
      season,
      year,
      name: `Campeonato Nacional Simracing Cuba ${year}`,
      classes: [{ id: "main", label: "General", car: "Por definir" }],
      rounds: [],
      status: "live",
      simulator: "assetto-corsa",
      teamPoints: false,
      minLapsPercent: 0.75,
      classOverrides: {},
      dropRaces: 0,
    });
  };

  const handleCreate = async (championship: Championship) => {
    setSavingNew(true);
    setCreateError(null);
    try {
      const response = await fetch("/api/admin/championships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(championship),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setCreateError(result?.error ?? "No se pudo crear el campeonato.");
        return;
      }
      setNewChampionship(null);
      refetch();
    } catch {
      setCreateError("No se pudo conectar con el servidor.");
    } finally {
      setSavingNew(false);
    }
  };

  const markComplete = async (championshipId: string) => {
    setSavingStatusId(championshipId);
    setStatusError(null);
    try {
      const response = await fetch(`/api/admin/championships/${championshipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "complete" }),
      });
      if (!response.ok) {
        setStatusError("No se pudo actualizar el estado del campeonato.");
        return;
      }
      refetch();
    } catch {
      setStatusError("No se pudo conectar con el servidor.");
    } finally {
      setSavingStatusId(null);
    }
  };

  const deleteChampionship = async () => {
    if (!deletingChampionship) return;
    const championshipId = deletingChampionship.id;
    setDeletingChampionshipId(championshipId);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/admin/championships/${championshipId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setDeleteError(result?.error ?? "No se pudo eliminar el campeonato.");
        return;
      }
      setDeletingChampionship(null);
      refetch();
    } catch {
      setDeleteError("No se pudo conectar con el servidor.");
    } finally {
      setDeletingChampionshipId(null);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 24 }}>
        <h1 className="display" style={{ fontSize: 28, margin: 0 }}>
          Campeonatos
        </h1>
        <AdminButton onClick={startNewChampionship} disabled={loading}>
          + Nuevo campeonato
        </AdminButton>
      </div>

      {newChampionship && (
        <div style={{ marginBottom: 24 }}>
          <ChampionshipForm
            initial={newChampionship}
            saving={savingNew}
            error={createError}
            onSave={handleCreate}
            onCancel={() => {
              setNewChampionship(null);
              setCreateError(null);
            }}
          />
        </div>
      )}

      {statusError && (
        <p style={{ color: "var(--status-danger)", fontSize: 12, margin: "0 0 16px" }}>
          {statusError}
        </p>
      )}

      {loading ? (
        <p style={{ color: "var(--text-tertiary)" }}>Cargando...</p>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {champs?.map((c) => (
            <div
              key={c.id}
              className="glass"
              style={{
                padding: "20px 24px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 16,
              }}
            >
              <Link
                href={`/admin/championships/${c.id}`}
                style={{ textDecoration: "none", color: "inherit", flex: 1, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}
              >
                <div>
                  <div className="display" style={{ fontSize: 18 }}>
                    {c.name}
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      color: "var(--text-tertiary)",
                      marginTop: 4,
                    }}
                  >
                    {c.season} &middot; {c.year} &middot; {c.rounds} rondas
                  </div>
                </div>
                <span
                  className="chip"
                  style={{
                    color: STATUS_COLORS[c.status] ?? "var(--text-tertiary)",
                    borderColor: STATUS_COLORS[c.status] ?? "var(--border-hairline)",
                  }}
                >
                  {c.status.toUpperCase()}
                </span>
              </Link>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
                {c.status !== "complete" && (
                  <AdminButton
                    variant="secondary"
                    onClick={() => markComplete(c.id)}
                    disabled={savingStatusId === c.id || deletingChampionshipId === c.id}
                    style={{ fontSize: 10, padding: "6px 10px" }}
                  >
                    {savingStatusId === c.id ? "Guardando..." : "Marcar COMPLETE"}
                  </AdminButton>
                )}
                <AdminButton
                  variant="danger"
                  onClick={() => {
                    setDeleteError(null);
                    setDeletingChampionship(c);
                  }}
                  disabled={!!deletingChampionshipId}
                  style={{ fontSize: 10, padding: "6px 10px" }}
                >
                  {deletingChampionshipId === c.id ? "Eliminando..." : "Eliminar"}
                </AdminButton>
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminDialog
        open={!!deletingChampionship}
        title="Eliminar campeonato"
        message={deletingChampionship
          ? `¿Eliminar “${deletingChampionship.name}” y sus rondas y resultados del sitio? Esta acción no se puede deshacer.`
          : "¿Eliminar este campeonato?"}
        confirmLabel={deletingChampionshipId ? "Eliminando..." : "Eliminar campeonato"}
        busy={!!deletingChampionshipId}
        error={deleteError ?? undefined}
        onConfirm={deleteChampionship}
        onCancel={() => {
          if (deletingChampionshipId) return;
          setDeletingChampionship(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
