import { z } from "zod";

export const ConditionsSchema = z.object({
  airTemp: z.number(),
  trackTemp: z.number().optional(),
  weather: z.string(),
  windKph: z.number().optional(),
});

export const ClassDefSchema = z.object({
  id: z.string(),
  label: z.string(),
  car: z.string(),
  /** iRacing car_class_id used to map multiclass event results. */
  iracingClassId: z.string().optional(),
});

export const ResultSchema = z.object({
  pos: z.number(),
  gridPos: z.number(),
  driverId: z.string(),
  teamId: z.string(),
  classId: z.string(),
  bestLap: z.string(),
  gap: z.string(),
  points: z.number(),
  status: z.enum(["finished", "dnf", "dsq", "dnq"]),
});

export const LapSchema = z.object({
  driverId: z.string(),
  lapNo: z.number(),
  time: z.string(),
  sectors: z.tuple([z.string(), z.string(), z.string()]),
  compound: z.enum(["S", "M", "H", "I", "W"]),
  cut: z.boolean(),
  weatherTag: z.string().optional(),
  // Absolute line-crossing time from the source race file. Used to rank per-lap
  // positions accurately when drivers don't all start the race at the same instant.
  timestamp: z.number().optional(),
});

export const IncidentSchema = z.object({
  lap: z.number(),
  kind: z.enum(["collision", "offtrack", "drivethrough"]),
  driverIds: z.array(z.string()),
  summary: z.string(),
});

export const PenaltySchema = z.object({
  driverId: z.string(),
  seconds: z.number(),
  reason: z.string().optional(),
});

export const SessionSchema = z.object({
  id: z.string(),
  type: z.enum(["practice", "qualifying", "race"]),
  subLabel: z.string().optional(),
  conditions: ConditionsSchema,
  results: z.array(ResultSchema),
  laps: z.array(LapSchema),
  incidents: z.array(IncidentSchema),
  status: z.enum(["upcoming", "live", "done"]).optional().default("done"),
  raceDataFile: z.string().optional(),
  /** Time penalties (in seconds) added to a driver's TotalTime during ingest.
   *  Persisted so they survive re-ingestion of the underlying race file. */
  penalties: z.array(PenaltySchema).optional().default([]),
});

export const TrackRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  short: z.string(),
  country: z.string(),
  layout: z.string(),
  lengthKm: z.number(),
  turns: z.number(),
});

export const RoundSchema = z.object({
  id: z.string(),
  index: z.number(),
  track: TrackRefSchema,
  date: z.string(),
  sessions: z.array(SessionSchema),
  status: z.enum(["upcoming", "live", "done"]),
  youtubeUrl: z.string().optional(),
  /** Single whole-event results file used by the iRacing importer. */
  eventResultFile: z.string().optional(),
});

export const PointsTableSchema = z.object({
  r1: z.array(z.number()),
  r2: z.array(z.number()),
  fastestLapR1: z.number(),
  fastestLapR2: z.number(),
});

export const ChampionshipSchema = z.object({
  id: z.string(),
  season: z.string(),
  year: z.number(),
  name: z.string(),
  classes: z.array(ClassDefSchema),
  rounds: z.array(RoundSchema),
  status: z.enum(["upcoming", "live", "complete"]),
  simulator: z.enum(["assetto-corsa", "iracing"]).default("assetto-corsa"),
  pointsTable: PointsTableSchema.optional(),
  teamPoints: z.boolean().optional().default(false),
  /** Minimum fraction of winner's laps a driver must complete to score points
   *  (and avoid DNF classification). 0.75 = 75% of winner's laps. */
  minLapsPercent: z.number().min(0).max(1).optional().default(0.75),
  /** Per-driver class overrides. driverId → class id. Applied at ingest, before
   *  results are grouped/sorted. Use when an admin decides a driver competes in
   *  a different class than the AC race file declares (e.g. PRO → AM). */
  classOverrides: z.record(z.string(), z.string()).optional().default({}),
  /** Number of worst per-round point totals to drop from each driver's
   *  championship total. A "round" is the sum of all race sessions in that
   *  round. 0 disables the feature. Only points are affected — wins, podiums,
   *  poles, fastest laps and DNFs are still counted from every race. */
  dropRaces: z.number().int().min(0).optional().default(0),
});

export const DriverSchema = z.object({
  id: z.string(),
  name: z.string(),
  number: z.string(),
  country: z.string(),
  teamId: z.string(),
  license: z.enum(["A", "B", "C"]),
  joined: z.string(),
  picture: z.string().optional(),
  description: z.string().optional(),
  guids: z.array(z.string()).optional().default([]),
  iracingCustomerIds: z.array(z.string()).optional().default([]),
  /** Legacy single-ID field retained for existing driver data during migration. */
  iracingCustomerId: z.string().optional(),
});

export const TeamSchema = z.object({
  id: z.string(),
  name: z.string(),
  colors: z.tuple([z.string(), z.string()]).optional(),
});

export const BlogPostSchema = z.object({
  id: z.string().min(1).regex(/^[a-z0-9-]+$/, "Solo minúsculas, números y guiones"),
  title: z.string().min(1),
  excerpt: z.string().default(""),
  body: z.string().default(""),
  author: z.string().default(""),
  coverImage: z.string().optional(),
  tags: z.array(z.string()).optional().default([]),
  publishedAt: z.string(),   // ISO datetime
  draft: z.boolean().default(false),
});

// ── Derived view types ────────────────────────────────────────────
export const StandingsRowSchema = z.object({
  pos: z.number(),
  driverId: z.string(),
  name: z.string(),
  teamId: z.string(),
  teamName: z.string(),
  classId: z.string(),
  pts: z.number(),
  wins: z.number(),
  podiums: z.number(),
  poles: z.number(),
  fastestLaps: z.number(),
  dnfs: z.number(),
});

export interface TeamStandingsRow {
  pos: number;
  teamId: string;
  teamName: string;
  pts: number;
  wins: number;
  podiums: number;
  drivers: number;
}

export type Conditions     = z.infer<typeof ConditionsSchema>;
export type ClassDef       = z.infer<typeof ClassDefSchema>;
export type Result         = z.infer<typeof ResultSchema>;
export type Lap            = z.infer<typeof LapSchema>;
export type Incident       = z.infer<typeof IncidentSchema>;
export type Penalty        = z.infer<typeof PenaltySchema>;
export type Session        = z.infer<typeof SessionSchema>;
export type TrackRef       = z.infer<typeof TrackRefSchema>;
export type Round          = z.infer<typeof RoundSchema>;
export type Championship   = z.infer<typeof ChampionshipSchema>;
export type PointsTable    = z.infer<typeof PointsTableSchema>;
export type Driver         = z.infer<typeof DriverSchema>;
export type Team           = z.infer<typeof TeamSchema>;
export type BlogPost       = z.infer<typeof BlogPostSchema>;
export type StandingsRow   = z.infer<typeof StandingsRowSchema>;

export function getIRacingCustomerIds(
  driver: Pick<Driver, "iracingCustomerIds" | "iracingCustomerId">,
): string[] {
  return [...new Set([
    ...(driver.iracingCustomerIds ?? []),
    ...(driver.iracingCustomerId ? [driver.iracingCustomerId] : []),
  ].map((id) => id.trim()).filter(Boolean))];
}

export interface DriverSeasonStats {
  driverId: string;
  name: string;
  teamName: string;
  classId: string;
  pts: number;
  wins: number;
  podiums: number;
  poles: number;
  fastestLaps: number;
  dnfs: number;
  avgFinish: number;
  starts: number;
}

export interface TrackRecord {
  trackId: string;
  classId: string;
  carName: string;
  time: string;
  driverName: string;
  teamName: string;
  sessionId: string;
  date: string;
}

export interface TrackDetail extends TrackRef {
  records: TrackRecord[];
  sessions: { id: string; label: string; date: string; podium: { name: string; classId: string }[] }[];
}

export interface StatEntry {
  driverName: string;
  value: number;
}

export interface StatLeader {
  label: string;
  eyebrow: string;
  top: StatEntry[];
}

export interface GlobalRecords {
  totalRaces: number;
  totalLaps: number;
  totalDrivers: number;
  totalChampionships: number;
  proStats: StatLeader[];
  amStats: StatLeader[];
}

export interface DriverProfileRaceResult {
  sessionId: string;
  roundIndex: number;
  trackName: string;
  trackShort: string;
  label: string;
  pos: number | null;
  pts: number;
  status: string;
}

export interface DriverProfile extends Driver {
  seasons: {
    championshipId: string;
    season: string;
    classId: string;
    pos: number;
    pts: number;
    wins: number;
    podiums: number;
    races: DriverProfileRaceResult[];
  }[];
  trackBests: { trackName: string; time: string; classId: string }[];
  formStrip: {
    roundIndex: number;
    trackShort: string;
    r1Pos: number | null;
    r2Pos: number | null;
    hasFl: boolean;
    status: "done" | "upcoming" | "live";
  }[];
  currentStats?: DriverSeasonStats;
}
