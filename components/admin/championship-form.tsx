"use client";

import { useState } from "react";
import type { Championship } from "@/lib/types";
import AdminButton from "@/components/admin/admin-button";
import AdminFormField, {
  INPUT_STYLE,
  SELECT_STYLE,
} from "@/components/admin/admin-form-field";

interface Props {
  initial: Championship;
  onSave: (championship: Championship) => void;
  onCancel: () => void;
  saving?: boolean;
  error?: string | null;
}

export default function ChampionshipForm({
  initial,
  onSave,
  onCancel,
  saving = false,
  error,
}: Props) {
  const [form, setForm] = useState<Championship>(initial);
  const mainClass = form.classes[0];

  const setMainClass = (
    field: "id" | "label" | "car" | "iracingClassId",
    value: string,
  ) => {
    setForm((current) => ({
      ...current,
      classes: current.classes.map((classDef, index) =>
        index === 0 ? { ...classDef, [field]: value } : classDef,
      ),
    }));
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(form);
      }}
      className="glass"
      style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}
    >
      <h2 className="display" style={{ fontSize: 16, margin: 0 }}>
        Nuevo campeonato
      </h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 12,
        }}
      >
        <AdminFormField label="ID">
          <input
            required
            style={INPUT_STYLE}
            value={form.id}
            pattern="cnsrc-[a-z0-9]+(?:-[a-z0-9]+)*"
            title="Usa cnsrc- seguido de letras minusculas, numeros y guiones."
            onChange={(event) =>
              setForm((current) => ({ ...current, id: event.target.value }))
            }
            placeholder="cnsrc-s04"
          />
        </AdminFormField>
        <AdminFormField label="Nombre">
          <input
            required
            style={INPUT_STYLE}
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({ ...current, name: event.target.value }))
            }
          />
        </AdminFormField>
        <AdminFormField label="Temporada">
          <input
            required
            style={INPUT_STYLE}
            value={form.season}
            onChange={(event) =>
              setForm((current) => ({ ...current, season: event.target.value }))
            }
            placeholder="S04"
          />
        </AdminFormField>
        <AdminFormField label="Año">
          <input
            required
            style={INPUT_STYLE}
            type="number"
            min={1900}
            max={9999}
            value={form.year}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                year: Number.parseInt(event.target.value, 10) || 0,
              }))
            }
          />
        </AdminFormField>
        <AdminFormField label="Estado inicial">
          <select
            style={SELECT_STYLE}
            value={form.status}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                status: event.target.value as Championship["status"],
              }))
            }
          >
            <option value="live">LIVE</option>
            <option value="upcoming">UPCOMING</option>
            <option value="complete">COMPLETE</option>
          </select>
        </AdminFormField>
        <AdminFormField label="Simulador">
          <select
            style={SELECT_STYLE}
            value={form.simulator}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                simulator: event.target.value as Championship["simulator"],
              }))
            }
          >
            <option value="assetto-corsa">Assetto Corsa</option>
            <option value="iracing">iRacing</option>
          </select>
        </AdminFormField>
      </div>

      <div>
        <h3 className="display" style={{ fontSize: 13, margin: "0 0 10px" }}>
          Clase inicial
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 12,
          }}
        >
          <AdminFormField label="ID de clase">
            <input
              required
              style={INPUT_STYLE}
              value={mainClass?.id ?? ""}
              onChange={(event) => setMainClass("id", event.target.value)}
            />
          </AdminFormField>
          <AdminFormField label="Nombre de clase">
            <input
              required
              style={INPUT_STYLE}
              value={mainClass?.label ?? ""}
              onChange={(event) => setMainClass("label", event.target.value)}
            />
          </AdminFormField>
          <AdminFormField label="Auto">
            <input
              required
              style={INPUT_STYLE}
              value={mainClass?.car ?? ""}
              onChange={(event) => setMainClass("car", event.target.value)}
            />
          </AdminFormField>
          <AdminFormField label="iRacing class ID (opcional)">
            <input
              style={INPUT_STYLE}
              value={mainClass?.iracingClassId ?? ""}
              onChange={(event) => setMainClass("iracingClassId", event.target.value)}
              placeholder="74"
            />
          </AdminFormField>
        </div>
      </div>

      {error && (
        <p style={{ color: "var(--status-danger)", fontSize: 12, margin: 0 }}>
          {error}
        </p>
      )}

      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
        <AdminButton type="button" variant="secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </AdminButton>
        <AdminButton
          type="submit"
          disabled={saving || !form.classes.length}
        >
          {saving ? "Creando..." : "Crear campeonato"}
        </AdminButton>
      </div>
    </form>
  );
}
