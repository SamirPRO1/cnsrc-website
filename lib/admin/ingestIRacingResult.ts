import { getIRacingCustomerIds, type ClassDef, type Driver, type PointsTable, type Result } from "@/lib/types";

export interface IRacingResultEntry {
  cust_id?: number | string;
  display_name?: string;
  car_class_id?: number | string;
  car_class_name?: string;
  car_class_short_name?: string;
  car_name?: string;
  finish_position?: number;
  finish_position_in_class?: number;
  starting_position?: number;
  starting_position_in_class?: number;
  laps_complete?: number;
  best_lap_time?: number;
  best_lap_num?: number;
  average_lap?: number;
  interval?: number;
  class_interval?: number;
  reason_out?: string;
  incidents?: number;
}

export interface IRacingSessionResult {
  simsession_name?: string;
  simsession_type_name?: string;
  weather_result?: {
    avg_temp?: number;
    temp_units?: number;
    precip_time_pct?: number;
    precip_mm?: number;
    max_fog?: number;
    fog_time_pct?: number;
  };
  results?: IRacingResultEntry[];
}

export interface IRacingIngestOptions {
  drivers: Driver[];
  /** Explicit source-entry key → driver profile ID assignments from the admin UI. */
  driverMappings?: Record<string, string>;
  classes: ClassDef[];
  classOverrides?: Record<string, string>;
  pointsTable?: PointsTable;
  minLapsPercent?: number;
  isRace2?: boolean;
  scorePoints?: boolean;
}

export interface IRacingDriverReference {
  key: string;
  customerId?: string;
  displayName: string;
}

export interface IRacingIngestedSession {
  results: Result[];
  conditions: {
    airTemp: number;
    trackTemp?: number;
    weather: string;
  };
  skippedDrivers: string[];
  unmatchedDrivers: IRacingDriverReference[];
  unmappedClasses: string[];
}

interface ClassifiedEntry {
  source: IRacingResultEntry;
  driverId?: string;
  classId: string;
  sourceIdentity: string;
  position: number;
  gridPosition: number;
  laps: number;
  bestLap: number;
}

function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function iracingDriverKey(entry: IRacingResultEntry): string {
  const customerId = entry.cust_id == null ? "" : String(entry.cust_id).trim();
  if (customerId) return `cust:${customerId}`;
  return `name:${normalizeName(entry.display_name ?? "")}`;
}

function toNumber(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function timeToLapString(iracingTime: number): string {
  if (!Number.isFinite(iracingTime) || iracingTime <= 0) return "0.000";
  // iRacing event-result times in this export are in 1/10,000-second ticks.
  const milliseconds = iracingTime / 10;
  const minutes = Math.floor(milliseconds / 60_000);
  const seconds = (milliseconds - minutes * 60_000) / 1000;
  if (minutes === 0) return seconds.toFixed(3);
  return `${minutes}:${seconds.toFixed(3).padStart(6, "0")}`;
}

function timeToGap(iracingTime: number): string {
  if (!Number.isFinite(iracingTime) || iracingTime <= 0) return "—";
  const milliseconds = iracingTime / 10;
  if (milliseconds < 60_000) return `+${(milliseconds / 1000).toFixed(3)}`;
  const minutes = Math.floor(milliseconds / 60_000);
  const seconds = (milliseconds - minutes * 60_000) / 1000;
  return `+${minutes}:${seconds.toFixed(3).padStart(6, "0")}`;
}

export function createIRacingDriverMatcher(
  drivers: Driver[],
  assignments: Record<string, string> = {},
) {
  const byCustomerId = new Map<string, Driver | null>();
  const byName = new Map<string, Driver | null>();
  const byDriverId = new Map<string, Driver>(
    drivers.map((driver): [string, Driver] => [driver.id, driver]),
  );

  for (const driver of drivers) {
    for (const customerId of getIRacingCustomerIds(driver)) {
      byCustomerId.set(customerId, byCustomerId.has(customerId) ? null : driver);
    }

    const name = normalizeName(driver.name);
    if (name) byName.set(name, byName.has(name) ? null : driver);
  }

  return (entry: IRacingResultEntry): {
    driver?: Driver;
    matchedBy?: "customerId" | "name" | "assignment";
  } => {
    const customerId = entry.cust_id == null ? "" : String(entry.cust_id).trim();
    const byId = customerId ? byCustomerId.get(customerId) : undefined;
    if (byId) return { driver: byId, matchedBy: "customerId" };
    const name = normalizeName(entry.display_name ?? "");
    const byDisplayName = name ? byName.get(name) ?? undefined : undefined;
    if (byDisplayName) return { driver: byDisplayName, matchedBy: "name" };

    const assignedDriverId = assignments[iracingDriverKey(entry)];
    const assignedDriver = assignedDriverId ? byDriverId.get(assignedDriverId) : undefined;
    return assignedDriver
      ? { driver: assignedDriver, matchedBy: "assignment" }
      : {};
  };
}

function resolveClassId(
  entry: IRacingResultEntry,
  driverId: string | undefined,
  classes: ClassDef[],
  classOverrides: Record<string, string>,
): string | undefined {
  const override = driverId ? classOverrides[driverId] : undefined;
  if (override) return override;

  const iracingClassId = entry.car_class_id == null ? "" : String(entry.car_class_id);
  const byId = classes.find((classDef) => classDef.iracingClassId === iracingClassId);
  if (byId) return byId.id;

  const names = [entry.car_class_name, entry.car_class_short_name]
    .filter((name): name is string => !!name)
    .map(normalizeName);
  const byName = classes.filter((classDef) => names.includes(normalizeName(classDef.label)));
  if (byName.length === 1) return byName[0].id;

  if (classes.length === 1) return classes[0].id;
  return undefined;
}

function pointsForPosition(
  position: number,
  isRace2: boolean,
  fastestLap: boolean,
  table?: PointsTable,
): number {
  if (!table) return 0;
  const positions = isRace2 ? table.r2 : table.r1;
  const bonus = fastestLap
    ? isRace2
      ? table.fastestLapR2
      : table.fastestLapR1
    : 0;
  return (positions[position - 1] ?? 0) + bonus;
}

export function ingestIRacingSession(
  session: IRacingSessionResult,
  options: IRacingIngestOptions,
): IRacingIngestedSession {
  const drivers = options.drivers;
  const getDriver = createIRacingDriverMatcher(drivers, options.driverMappings);
  const classOverrides = options.classOverrides ?? {};
  const unmatchedDrivers = new Map<string, IRacingDriverReference>();
  const unmappedClasses = new Set<string>();
  const byClass = new Map<string, ClassifiedEntry[]>();

  for (const entry of session.results ?? []) {
    const match = getDriver(entry);
    const driver = match.driver;
    const driverId = driver?.id;
    const reference: IRacingDriverReference = {
      key: iracingDriverKey(entry),
      customerId: entry.cust_id == null ? undefined : String(entry.cust_id).trim() || undefined,
      displayName: entry.display_name?.trim() || "Piloto sin nombre",
    };
    if (!driverId) {
      unmatchedDrivers.set(reference.key, reference);
    }

    const classId = resolveClassId(entry, driverId, options.classes, classOverrides);
    const className = entry.car_class_name ?? entry.car_class_short_name ?? "unknown";
    if (!classId) {
      unmappedClasses.add(`${className} (${entry.car_class_id ?? "?"})`);
      continue;
    }
    const positionInClass = toNumber(entry.finish_position_in_class, -1);
    const overallPosition = toNumber(entry.finish_position, -1);
    const startInClass = toNumber(entry.starting_position_in_class, -1);
    const overallStart = toNumber(entry.starting_position, -1);
    const sourceIdentity = entry.cust_id == null
      ? normalizeName(entry.display_name ?? "")
      : String(entry.cust_id).trim();
    const classified: ClassifiedEntry = {
      source: entry,
      driverId,
      classId,
      sourceIdentity,
      position: (positionInClass >= 0 ? positionInClass : overallPosition) + 1,
      gridPosition: (startInClass >= 0 ? startInClass : overallStart) + 1,
      laps: Math.max(0, toNumber(entry.laps_complete)),
      bestLap: toNumber(entry.best_lap_time, -1),
    };
    const group = byClass.get(classId);
    if (group) group.push(classified);
    else byClass.set(classId, [classified]);
  }

  const results: Result[] = [];
  const minimumLapsPercent = Math.min(1, Math.max(0, options.minLapsPercent ?? 0.75));

  for (const entries of byClass.values()) {
    entries.sort((a, b) => a.position - b.position);
    const leaderLaps = Math.max(0, ...entries.map((entry) => entry.laps));
    const fastestLap = entries
      .filter((entry) => entry.bestLap > 0)
      .sort((a, b) => a.bestLap - b.bestLap)[0];

    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index];
      if (!entry.driverId) continue;

      const reason = (entry.source.reason_out ?? "").toLowerCase();
      const disqualified = reason.includes("disqual");
      const retired = reason !== "" && reason !== "running" && reason !== "finished";
      const belowRaceDistance =
        leaderLaps > 0 && entry.laps < leaderLaps * minimumLapsPercent;
      const isDnf = options.scorePoints && !disqualified && (retired || belowRaceDistance);
      const hasQualifyingLap = entry.bestLap > 0;
      const status = disqualified
        ? "dsq"
        : isDnf
          ? "dnf"
          : !options.scorePoints && !hasQualifyingLap && session.simsession_name?.toUpperCase() === "QUALIFY"
            ? "dnq"
            : "finished";
      const isFastestLap = fastestLap?.sourceIdentity === entry.sourceIdentity;

      let gap = "—";
      if (index > 0) {
        const interval = toNumber(entry.source.class_interval, -1);
        const overallInterval = toNumber(entry.source.interval, -1);
        const intervalTicks = interval >= 0 ? interval : overallInterval;
        if (intervalTicks > 0) {
          gap = timeToGap(intervalTicks);
        } else if (leaderLaps > entry.laps) {
          const lapDifference = leaderLaps - entry.laps;
          gap = `+${lapDifference} Vlt${lapDifference === 1 ? "" : "s"}`;
        } else if (entry.position > 1) {
          gap = "—";
        }
      }

      const points = options.scorePoints && !isDnf && !disqualified
        ? pointsForPosition(entry.position, options.isRace2 ?? false, isFastestLap, options.pointsTable)
        : 0;

      results.push({
        driverId: entry.driverId,
        teamId: drivers.find((driver) => driver.id === entry.driverId)?.teamId ?? "",
        classId: entry.classId,
        pos: entry.position > 0 ? entry.position : index + 1,
        gridPos: entry.gridPosition > 0 ? entry.gridPosition : entry.position > 0 ? entry.position : index + 1,
        bestLap: timeToLapString(entry.bestLap),
        gap,
        points,
        status,
      });
    }
  }

  const weather = session.weather_result;
  const temperature = toNumber(weather?.avg_temp, 0);
  const isFahrenheit = weather?.temp_units === 0;
  const airTemp = isFahrenheit ? (temperature - 32) * (5 / 9) : temperature;
  const isWet = (weather?.precip_time_pct ?? 0) > 0 || (weather?.precip_mm ?? 0) > 0;
  const isFoggy = (weather?.fog_time_pct ?? 0) > 0 || (weather?.max_fog ?? 0) > 0;

  return {
    results: results.sort((a, b) => a.classId.localeCompare(b.classId) || a.pos - b.pos),
    conditions: {
      airTemp: Math.round(airTemp),
      weather: isWet ? "Lluvia" : isFoggy ? "Niebla" : "Seco",
    },
    skippedDrivers: [...unmatchedDrivers.values()].map((driver) =>
      `${driver.displayName} (${driver.customerId ?? "no iRacing ID"})`,
    ),
    unmatchedDrivers: [...unmatchedDrivers.values()],
    unmappedClasses: [...unmappedClasses],
  };
}
