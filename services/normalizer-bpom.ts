const POLA_BPOM = /^(MD|ML|NA|NIE)(\d{2})(\d{2})(\d{2})(\d+)$/;
const POLA_BPOM_SINGKAT = /^(MD|ML|NA|NIE)(\d+)$/;

export type HasilParseBpom = {
  nomorAsli: string;
  nomorBersih: string;
  prefiks: "MD" | "ML" | "NA" | "NIE";
  isValid: boolean;
};

export function parseNomorBpom(input: string): HasilParseBpom {
  const nomorBersih = input.trim().toUpperCase().replace(/[\s\-\.]/g, "");

  const cocok = POLA_BPOM.exec(nomorBersih) ?? POLA_BPOM_SINGKAT.exec(nomorBersih);
  if (!cocok) {
    return { nomorAsli: input, nomorBersih, prefiks: "MD", isValid: false };
  }

  const prefiks = cocok[1] as "MD" | "ML" | "NA" | "NIE";
  return { nomorAsli: input, nomorBersih, prefiks, isValid: true };
}
