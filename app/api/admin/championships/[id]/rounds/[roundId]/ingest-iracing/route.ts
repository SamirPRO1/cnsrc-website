import {
  listChampionshipIds,
  readChampionshipFile,
  readDriversFile,
  writeDriversFile,
  writeChampionshipFile,
} from "@/lib/admin/data-io";
import { readRaceFile, sanitizeFilename } from "@/lib/admin/raceFilesIo";
import {
  createIRacingDriverMatcher,
  ingestIRacingSession,
  iracingDriverKey,
  type IRacingDriverReference,
  type IRacingSessionResult,
} from "@/lib/admin/ingestIRacingResult";
import type { Round, Session } from "@/lib/types";
import { getIRacingCustomerIds } from "@/lib/types";

interface RequestBody {
  filename?: string;
  clear?: boolean;
  driverMappings?: unknown;
}

type ImportTarget = {
  sourceName: "PRACTICE" | "QUALIFY" | "HEAT 1" | "FEATURE";
  type: Session["type"];
  subLabel?: string;
  raceIndex?: number;
  scorePoints: boolean;
  isRace2?: boolean;
};

const IMPORT_TARGETS: ImportTarget[] = [
  { sourceName: "PRACTICE", type: "practice", scorePoints: false },
  { sourceName: "QUALIFY", type: "qualifying", scorePoints: false },
  { sourceName: "HEAT 1", type: "race", subLabel: "R1", raceIndex: 0, scorePoints: true },
  { sourceName: "FEATURE", type: "race", subLabel: "R2", raceIndex: 1, scorePoints: true, isRace2: true },
];

function createSession(round: Round, target: ImportTarget): Session {
  const suffix = target.type === "practice"
    ? "practice"
    : target.type === "qualifying"
      ? "qualifying"
      : target.subLabel?.toLowerCase();
  let id = `${round.id}-${suffix}`;
  let duplicate = 2;
  while (round.sessions.some((session) => session.id === id)) {
    id = `${round.id}-${suffix}-${duplicate++}`;
  }

  const session: Session = {
    id,
    type: target.type,
    subLabel: target.subLabel,
    conditions: { airTemp: 0, weather: "—" },
    results: [],
    laps: [],
    incidents: [],
    status: "upcoming",
    penalties: [],
  };
  round.sessions.push(session);
  return session;
}

function getOrCreateTargetSession(round: Round, target: ImportTarget): Session {
  if (target.type === "race") {
    const races = round.sessions.filter((session) => session.type === "race");
    const labelledRace = races.find((session) => {
      const label = (session.subLabel ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
      return target.raceIndex === 0
        ? label === "r1" || label.includes("heat1")
        : label === "r2" || label.includes("feature");
    });
    return labelledRace ?? races[target.raceIndex!] ?? createSession(round, target);
  }
  if (target.type === "practice") {
    const practices = round.sessions.filter((session) => session.type === "practice");
    const labelledPractice = practices.find((session) =>
      (session.subLabel ?? "").trim().toLowerCase() === "practice",
    );
    const unlabeledPractice = practices.find((session) => !session.subLabel?.trim());
    return labelledPractice ?? unlabeledPractice ?? createSession(round, target);
  }
  return round.sessions.find((session) => session.type === target.type)
    ?? createSession(round, target);
}

function parseDriverMappings(value: unknown): Record<string, string> | null {
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const mappings: Record<string, string> = {};
  for (const [key, driverId] of Object.entries(value)) {
    if (!key || typeof driverId !== "string" || !driverId.trim()) return null;
    mappings[key] = driverId.trim();
  }
  return mappings;
}

function getMappedSourceEntries(
  sourceSessions: Map<string | undefined, IRacingSessionResult>,
) {
  return IMPORT_TARGETS.flatMap((target) =>
    sourceSessions.get(target.sourceName)?.results ?? [],
  );
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; roundId: string }> },
) {
  const { id, roundId } = await params;
  if (!listChampionshipIds().includes(id)) {
    return Response.json({ error: "Campeonato no encontrado" }, { status: 404 });
  }

  let body: RequestBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }

  const championship = readChampionshipFile(id);
  if ((championship.simulator ?? "assetto-corsa") !== "iracing") {
    return Response.json({ error: "Este campeonato no usa iRacing" }, { status: 400 });
  }

  const round = championship.rounds.find((item) => item.id === roundId);
  if (!round) return Response.json({ error: "Ronda no encontrada" }, { status: 404 });

  if (body.clear) {
    const sourceFile = round.eventResultFile;
    if (sourceFile) {
      for (const session of round.sessions) {
        if (session.raceDataFile !== sourceFile) continue;
        session.results = [];
        session.laps = [];
        session.incidents = [];
        session.conditions = { airTemp: 0, weather: "—" };
        session.status = "upcoming";
        delete session.raceDataFile;
      }
      delete round.eventResultFile;
      writeChampionshipFile(id, championship);
    }
    return Response.json({ cleared: true });
  }

  const filename = body.filename ? sanitizeFilename(body.filename) : null;
  if (!filename) {
    return Response.json({ error: "Archivo no especificado" }, { status: 400 });
  }

  let raw: unknown;
  try {
    raw = readRaceFile(filename);
  } catch {
    return Response.json({ error: "Archivo no encontrado" }, { status: 404 });
  }
  if (!raw || typeof raw !== "object" || !("type" in raw) || raw.type !== "event_result" || !("data" in raw)) {
    return Response.json({ error: "El archivo seleccionado no es un resultado de iRacing" }, { status: 400 });
  }

  const event = raw.data as { session_results?: IRacingSessionResult[] };
  if (!Array.isArray(event.session_results)) {
    return Response.json({ error: "El archivo de iRacing no contiene sesiones" }, { status: 400 });
  }

  const sourceSessions = new Map<string | undefined, IRacingSessionResult>(
    event.session_results.map((session): [string | undefined, IRacingSessionResult] => [
      session.simsession_name?.trim().toUpperCase(),
      session,
    ]),
  );
  if (!sourceSessions.get("HEAT 1") || !sourceSessions.get("FEATURE")) {
    return Response.json({ error: "El evento debe incluir HEAT 1 y FEATURE" }, { status: 400 });
  }

  const driverMappings = parseDriverMappings(body.driverMappings);
  if (!driverMappings) {
    return Response.json({ error: "Las asignaciones de pilotos no son válidas" }, { status: 400 });
  }

  const driverFile = readDriversFile();
  const drivers = driverFile.drivers;
  const matchDriver = createIRacingDriverMatcher(drivers);
  const unmatchedByKey = new Map<string, IRacingDriverReference>();
  const sourceEntries = getMappedSourceEntries(sourceSessions);

  for (const entry of sourceEntries) {
    if (matchDriver(entry).driver) continue;
    const customerId = entry.cust_id == null ? undefined : String(entry.cust_id).trim() || undefined;
    const reference: IRacingDriverReference = {
      key: iracingDriverKey(entry),
      customerId,
      displayName: entry.display_name?.trim() || "Piloto sin nombre",
    };
    unmatchedByKey.set(reference.key, reference);
  }

  for (const key of Object.keys(driverMappings)) {
    if (!unmatchedByKey.has(key)) {
      return Response.json(
        { error: "La lista de pilotos cambió. Vuelve a ingerir el archivo para actualizar las asignaciones." },
        { status: 409 },
      );
    }
  }

  const assignedProfileIds = new Map<string, string>();
  for (const [key, driverId] of Object.entries(driverMappings)) {
    const reference = unmatchedByKey.get(key)!;
    const targetDriver = drivers.find((driver) => driver.id === driverId);
    if (!targetDriver) {
      return Response.json({ error: `No se encontró el perfil seleccionado para ${reference.displayName}.` }, { status: 400 });
    }
    const existingOwner = reference.customerId
      ? drivers.find((driver) =>
          driver.id !== targetDriver.id && getIRacingCustomerIds(driver).includes(reference.customerId!),
        )
      : undefined;
    if (existingOwner) {
      return Response.json(
        { error: `El iRacing customer ID ${reference.customerId} ya pertenece a ${existingOwner.name}.` },
        { status: 409 },
      );
    }
    const previousKey = assignedProfileIds.get(targetDriver.id);
    if (previousKey && previousKey !== key) {
      return Response.json(
        { error: `El perfil ${targetDriver.name} fue asignado a más de un piloto del archivo.` },
        { status: 409 },
      );
    }
    assignedProfileIds.set(targetDriver.id, key);
  }

  const missingAssignments = [...unmatchedByKey.values()].filter(
    (reference) => !driverMappings[reference.key],
  );
  if (missingAssignments.length > 0) {
    return Response.json({
      needsDriverAssignments: true,
      unmatchedDrivers: [...unmatchedByKey.values()],
    });
  }

  // A unique name match is sufficient for this import. Save its customer ID
  // too, so later imports can use the stable ID-first match.
  const customerIdsByProfile = new Map<string, Set<string>>();
  for (const entry of sourceEntries) {
    const match = matchDriver(entry);
    const customerId = entry.cust_id == null ? "" : String(entry.cust_id).trim();
    if (!match.driver || match.matchedBy !== "name" || !customerId) continue;

    const existingOwner = drivers.find(
      (driver) => driver.id !== match.driver!.id && getIRacingCustomerIds(driver).includes(customerId),
    );
    if (existingOwner) {
      return Response.json(
        { error: `El iRacing customer ID ${customerId} ya pertenece a ${existingOwner.name}.` },
        { status: 409 },
      );
    }
    const profileIds = customerIdsByProfile.get(match.driver.id) ?? new Set<string>();
    profileIds.add(customerId);
    customerIdsByProfile.set(match.driver.id, profileIds);
  }

  const nextDrivers = drivers.map((driver) => ({ ...driver }));
  const addCustomerId = (driverId: string, customerId: string) => {
    const driver = nextDrivers.find((item) => item.id === driverId);
    if (!driver) return;
    const customerIds = getIRacingCustomerIds(driver);
    if (!customerIds.includes(customerId)) customerIds.push(customerId);
    driver.iracingCustomerIds = customerIds;
    delete driver.iracingCustomerId;
  };
  for (const [key, driverId] of Object.entries(driverMappings)) {
    const customerId = unmatchedByKey.get(key)?.customerId;
    if (!customerId) continue;
    addCustomerId(driverId, customerId);
  }
  for (const [driverId, customerIds] of customerIdsByProfile) {
    for (const customerId of customerIds) addCustomerId(driverId, customerId);
  }

  const skippedDrivers = new Set<string>();
  const unmappedClasses = new Set<string>();
  let resultsIngested = 0;
  let sessionsIngested = 0;
  const importedSessions: Session[] = [];

  for (const target of IMPORT_TARGETS) {
    const source = sourceSessions.get(target.sourceName);
    if (!source) continue;

    const session = getOrCreateTargetSession(round, target);
    const ingested = ingestIRacingSession(source, {
      drivers: nextDrivers,
      driverMappings,
      classes: championship.classes,
      classOverrides: championship.classOverrides ?? {},
      pointsTable: championship.pointsTable,
      minLapsPercent: championship.minLapsPercent ?? 0.75,
      isRace2: target.isRace2,
      scorePoints: target.scorePoints,
    });

    session.subLabel = target.subLabel ?? session.subLabel;
    session.results = ingested.results;
    session.laps = [];
    session.incidents = [];
    session.conditions = ingested.conditions;
    session.status = "done";
    session.raceDataFile = filename;
    importedSessions.push(session);
    sessionsIngested++;
    resultsIngested += ingested.results.length;
    ingested.skippedDrivers.forEach((name) => skippedDrivers.add(name));
    ingested.unmappedClasses.forEach((name) => unmappedClasses.add(name));
  }

  if (unmappedClasses.size > 0) {
    return Response.json(
      {
        error: `Configura el iRacing class ID para estas clases: ${[...unmappedClasses].join(", ")}`,
        unmappedClasses: [...unmappedClasses],
      },
      { status: 400 },
    );
  }
  if (skippedDrivers.size > 0) {
    return Response.json(
      {
        needsDriverAssignments: true,
        unmatchedDrivers: [...unmatchedByKey.values()],
        skippedDrivers: [...skippedDrivers],
      },
    );
  }

  const importedIds = new Set(importedSessions.map((session) => session.id));
  round.sessions = [
    ...importedSessions,
    ...round.sessions.filter((session) => !importedIds.has(session.id)),
  ];
  round.eventResultFile = filename;
  if (round.status === "upcoming") round.status = "done";
  const updatedDrivers = nextDrivers.filter((driver, index) => {
    const previous = drivers[index];
    return JSON.stringify(getIRacingCustomerIds(driver)) !==
        JSON.stringify(getIRacingCustomerIds(previous)) ||
      driver.iracingCustomerId !== previous?.iracingCustomerId;
  }).length;
  if (updatedDrivers > 0) writeDriversFile({ ...driverFile, drivers: nextDrivers });
  writeChampionshipFile(id, championship);

  return Response.json({
    filename,
    sessionsIngested,
    resultsIngested,
    skippedDrivers: [...skippedDrivers],
    unmappedClasses: [...unmappedClasses],
    profilesUpdated: updatedDrivers,
  });
}
