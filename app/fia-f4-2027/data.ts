// Actualiza aquí los datos oficiales y sustituye los enlaces cuando estén disponibles.
export const registrationUrl: string | null = null;
export const regulationsUrl: string | null = null;
// Fechas propuestas: ocho domingos desde el 24 de enero de 2027.
export const rounds = [
  ["24 ENE", "2027-01-24", "Circuito de Navarra", "Speed Circuit"],
  ["31 ENE", "2027-01-31", "Lédenon", "Lédenon"],
  ["07 FEB", "2027-02-07", "Virginia International Raceway (VIR)", "Grand Course"],
  ["14 FEB", "2027-02-14", "Oschersleben", "Grand Prix"],
  ["21 FEB", "2027-02-21", "Rudskogen", "Rudskogen"],
  ["28 FEB", "2027-02-28", "Charlotte Motor Speedway", "Roval 2025"],
  ["07 MAR", "2027-03-07", "Oulton Park", "International"],
  ["14 MAR", "2027-03-14", "Okayama International Circuit", "Full Course"],
] as const;
export const raceDistances = [35, 70] as const;
export const points = [[25,38],[18,27],[15,23],[12,18],[10,15],[8,12],[6,9],[4,6],[2,3],[1,2]] as const;
export const prizes = [["01", "30"], ["02", "20"], ["03", "10"]] as const;
