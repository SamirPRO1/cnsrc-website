// Walk every championship JSON and re-ingest every session that has a
// `raceDataFile`, using the current ingestion rules (including the per-
// championship `minLapsPercent` threshold for DNF / scoring).
//
// Run: node scripts/reingest-all.js [--dry]
//
// Mirrors lib/admin/ingestRaceData.ts.
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");

const classMap = require(path.join(ROOT, "data/class-uuids.json"));
const driversFile = require(path.join(ROOT, "data/drivers.json"));

// Mirror lib/admin/raceFilesIo.ts::readGuidMap — seed with the legacy
// driver-guids.json file, then overlay per-driver `guids` arrays from
// drivers.json. Drivers added the modern way only appear in the second
// source — without the overlay the script silently dropped their results.
const guidMap = {};
try { Object.assign(guidMap, require(path.join(ROOT, "data/driver-guids.json"))); }
catch { /* legacy file missing — rely on drivers.json */ }
for (const d of driversFile.drivers) {
  for (const g of d.guids ?? []) guidMap[g] = d.id;
}

const SPECTATOR = "00000000-0000-0000-0000-000000000000";
const TYRE_MAP = {
  S: "S", M: "M", H: "H", I: "I", W: "W",
  Soft: "S", Medium: "M", Hard: "H", Inter: "I", Wet: "W",
};

const teamNameToId = {};
for (const t of driversFile.teams) teamNameToId[t.name.toLowerCase()] = t.id;
const driverIdToTeam = new Map();
for (const d of driversFile.drivers) driverIdToTeam.set(d.id, d.teamId);

function msToLapString(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "0.000";
  const mins = Math.floor(ms / 60000);
  const sec = (ms - mins * 60000) / 1000;
  if (mins === 0) return sec.toFixed(3);
  return mins + ":" + sec.toFixed(3).padStart(6, "0");
}

function formatGap(d) {
  if (d <= 0) return "—";
  if (d < 60000) return "+" + (d / 1000).toFixed(3);
  const m = Math.floor(d / 60000);
  const s = (d - m * 60000) / 1000;
  return "+" + m + ":" + s.toFixed(3).padStart(6, "0");
}

function resolveTeamId(car, driverId) {
  const n = (car.Driver.Team || "").trim().toLowerCase();
  if (n && teamNameToId[n]) return teamNameToId[n];
  return driverIdToTeam.get(driverId) || "";
}

function pickConditions(race) {
  const first = race.Laps.find((l) => l.Conditions);
  if (!first?.Conditions) return { airTemp: 0, trackTemp: 0, weather: "—" };
  const c = first.Conditions;
  const wet = (c.RainIntensity || 0) > 0.05;
  const out = {
    airTemp: Math.round(c.Ambient),
    trackTemp: Math.round(c.Road),
    weather: wet ? "Lluvia" : "Despejado",
  };
  if (typeof c.WindSpeed === "number") out.windKph = Math.round(c.WindSpeed);
  return out;
}

function ingestLaps(race) {
  const lapsByCar = new Map();
  for (const l of race.Laps) {
    if (l.ClassID === SPECTATOR) continue;
    if (!lapsByCar.has(l.CarId)) lapsByCar.set(l.CarId, []);
    lapsByCar.get(l.CarId).push(l);
  }
  for (const arr of lapsByCar.values()) arr.sort((a, b) => a.Timestamp - b.Timestamp);
  const out = [];
  for (const [carId, arr] of lapsByCar) {
    const car = race.Cars.find((c) => c.CarId === carId);
    if (!car) continue;
    const driverId = guidMap[car.Driver.Guid];
    if (!driverId) continue;
    arr.forEach((rl, idx) => {
      const sectors = rl.Sectors.length === 3 ? rl.Sectors : [0, 0, 0];
      out.push({
        driverId,
        lapNo: idx + 1,
        time: msToLapString(rl.LapTime),
        sectors: [
          msToLapString(sectors[0]),
          msToLapString(sectors[1]),
          msToLapString(sectors[2]),
        ],
        compound: TYRE_MAP[rl.Tyre] || "M",
        cut: rl.Cuts > 0,
        timestamp: rl.Timestamp,
      });
    });
  }
  return out;
}

function ingestResults(race, opts) {
  const { pointsTable, isRace2 = false, minLapsPercent = 0.75, penalties = [], classOverrides = {} } = opts;
  const minLapsFrac = Math.min(1, Math.max(0, minLapsPercent));
  const isQual = race.Type === "QUALIFY";

  const penaltyMsByDriver = new Map();
  for (const p of penalties) {
    if (!p.driverId || !(p.seconds > 0)) continue;
    penaltyMsByDriver.set(
      p.driverId,
      (penaltyMsByDriver.get(p.driverId) ?? 0) + p.seconds * 1000,
    );
  }

  const byClass = new Map();
  for (const r of race.Result) {
    if (r.ClassID === SPECTATOR) continue;
    const car = race.Cars.find((c) => c.CarId === r.CarId);
    if (!car) continue;
    const driverId = guidMap[car.Driver.Guid];
    if (!driverId) continue;
    const normClass = classMap[r.ClassID] || r.ClassID;
    const finalClass = classOverrides[driverId] ?? normClass;
    const teamId = resolveTeamId(car, driverId);
    const penaltyMs = penaltyMsByDriver.get(driverId) ?? 0;
    const enriched = {
      ...r,
      driverId,
      teamId,
      TotalTime: r.TotalTime > 0 ? r.TotalTime + penaltyMs : r.TotalTime,
    };
    if (!byClass.has(finalClass)) byClass.set(finalClass, []);
    byClass.get(finalClass).push(enriched);
  }

  const out = [];
  for (const [classId, entries] of byClass) {
    if (isQual) {
      entries.sort((a, b) => {
        if (a.BestLap <= 0) return 1;
        if (b.BestLap <= 0) return -1;
        return a.BestLap - b.BestLap;
      });
      entries.forEach((e, i) => {
        const pos = i + 1;
        const gap =
          i === 0
            ? "—"
            : e.BestLap > 0 && entries[0].BestLap > 0
            ? formatGap(e.BestLap - entries[0].BestLap)
            : "--";
        out.push({
          driverId: e.driverId, teamId: e.teamId, classId,
          pos, gridPos: pos,
          bestLap: msToLapString(e.BestLap),
          gap, points: 0, status: "finished",
        });
      });
      continue;
    }

    entries.sort((a, b) =>
      b.NumLaps !== a.NumLaps
        ? b.NumLaps - a.NumLaps
        : (a.TotalTime || Infinity) - (b.TotalTime || Infinity),
    );
    const winnerLaps = entries[0]?.NumLaps ?? 0;
    const winnerTime = entries[0]?.TotalTime ?? 0;
    const fastest = [...entries]
      .filter((e) => e.BestLap > 0)
      .sort((a, b) => a.BestLap - b.BestLap)[0];

    entries.forEach((e, i) => {
      const pos = i + 1;
      const isDnf =
        e.Disqualified || (winnerLaps > 1 && e.NumLaps < winnerLaps * minLapsFrac);
      const isFl = !!fastest && e.driverId === fastest.driverId;

      let gap;
      if (i === 0) gap = "—";
      else if (e.NumLaps < winnerLaps) {
        const ld = winnerLaps - e.NumLaps;
        gap = "+" + ld + " Vlt" + (ld !== 1 ? "s" : "");
      } else gap = formatGap(e.TotalTime - winnerTime);

      let points = 0;
      if (pointsTable && !isDnf) {
        const arr = isRace2 ? pointsTable.r2 : pointsTable.r1;
        const base = arr[pos - 1] || 0;
        const flBonus = isFl
          ? (isRace2 ? pointsTable.fastestLapR2 : pointsTable.fastestLapR1)
          : 0;
        points = base + flBonus;
      }

      out.push({
        driverId: e.driverId, teamId: e.teamId, classId,
        pos, gridPos: e.GridPosition || pos,
        bestLap: msToLapString(e.BestLap),
        gap, points,
        status: e.Disqualified ? "dsq" : isDnf ? "dnf" : "finished",
      });
    });
  }
  return out;
}

function ingestIncidents(race) {
  if (!race.Events?.length) return [];
  const lapsByCar = new Map();
  for (const l of race.Laps) {
    if (l.ClassID === SPECTATOR) continue;
    if (!lapsByCar.has(l.CarId)) lapsByCar.set(l.CarId, []);
    lapsByCar.get(l.CarId).push(l);
  }
  for (const arr of lapsByCar.values()) arr.sort((a, b) => a.Timestamp - b.Timestamp);

  function lapNumberAt(carId, ts) {
    const arr = lapsByCar.get(carId);
    if (!arr || !arr.length) return 1;
    let c = 0;
    for (const l of arr) {
      if (l.Timestamp <= ts) c++;
      else break;
    }
    return Math.max(1, c + 1);
  }

  const seen = new Set();
  const out = [];
  for (const ev of race.Events) {
    if (ev.AfterSessionEnd) continue;
    if (ev.Type !== "COLLISION_WITH_CAR" && ev.Type !== "COLLISION_WITH_ENV") continue;
    const guidA = ev.Driver?.Guid;
    const guidB = ev.OtherDriver?.Guid;
    const key = [guidA, guidB || "wall", Math.floor(ev.Timestamp / 5)].sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    const dA = guidA ? guidMap[guidA] : undefined;
    if (!dA) continue;
    const driverIds = [dA];
    if (guidB && guidMap[guidB]) driverIds.push(guidMap[guidB]);
    const lap = lapNumberAt(ev.CarId, ev.Timestamp);
    const summary =
      ev.Type === "COLLISION_WITH_ENV"
        ? (ev.Driver?.Name || "?") + " contra barrera"
        : "Contacto entre " + (ev.Driver?.Name || "?") + " y " + (ev.OtherDriver?.Name || "?");
    out.push({ lap, kind: "collision", driverIds, summary });
  }
  return out.sort((a, b) => a.lap - b.lap);
}

/* ── Walk all championships ──────────────────────────────────── */

const champFiles = fs
  .readdirSync(path.join(ROOT, "data"))
  .filter((f) => f.startsWith("cnsrc-") && f.endsWith(".json"))
  .map((f) => path.join(ROOT, "data", f));

let totalSessions = 0;
let totalIngested = 0;
let totalSkippedMissing = 0;

for (const champPath of champFiles) {
  const champ = JSON.parse(fs.readFileSync(champPath, "utf8"));
  const minLapsPercent = typeof champ.minLapsPercent === "number" ? champ.minLapsPercent : 0.75;
  console.log(
    `\n=== ${champ.id}  (minLapsPercent=${minLapsPercent}) ===`,
  );

  let touched = 0;
  for (const round of champ.rounds) {
    for (const session of round.sessions) {
      if (!session.raceDataFile) continue;
      totalSessions++;

      const racePath = path.join(ROOT, "data/races", session.raceDataFile);
      if (!fs.existsSync(racePath)) {
        console.log(`  [skip] ${session.id}  →  missing file: ${session.raceDataFile}`);
        totalSkippedMissing++;
        continue;
      }

      const race = JSON.parse(fs.readFileSync(racePath, "utf8"));
      const isRace2 = (session.subLabel || "").toLowerCase().includes("r2");

      const results = ingestResults(race, {
        pointsTable: champ.pointsTable,
        isRace2,
        minLapsPercent,
        penalties: session.penalties ?? [],
        classOverrides: champ.classOverrides ?? {},
      });

      session.results = results;
      if (race.Type !== "QUALIFY") {
        session.laps = ingestLaps(race);
        session.incidents = ingestIncidents(race);
        session.conditions = pickConditions(race);
      }
      if (round.status === "upcoming") round.status = "done";
      if (session.status === "upcoming") session.status = "done";

      const dnfCount = results.filter((r) => r.status === "dnf").length;
      console.log(
        `  ${session.id}  ${race.Type.padEnd(8)}  results=${results.length}  dnf=${dnfCount}` +
          (race.Type !== "QUALIFY" ? `  laps=${session.laps.length}  inc=${session.incidents.length}` : ""),
      );
      touched++;
      totalIngested++;
    }
  }

  if (touched > 0 && !DRY) {
    fs.writeFileSync(champPath, JSON.stringify(champ, null, 2));
    console.log(`  → wrote ${path.basename(champPath)}  (${touched} sessions)`);
  } else if (DRY) {
    console.log(`  → DRY run, ${touched} sessions would be written`);
  }
}

console.log(
  `\nDone. sessions=${totalSessions}  ingested=${totalIngested}  skipped(missing)=${totalSkippedMissing}` +
    (DRY ? "  [DRY]" : ""),
);
