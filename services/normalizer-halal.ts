const POLA_SERTIFIKAT_HALAL = /^ID\d{14,17}$/;

export type HasilParseHalal = {
  nomorAsli: string;
  nomorBersih: string;
  isValid: boolean;
};

export function parseNomorHalal(input: string): HasilParseHalal {
  const nomorBersih = input.trim().toUpperCase().replace(/[\s\-\.]/g, "");
  const isValid = POLA_SERTIFIKAT_HALAL.test(nomorBersih);
  return { nomorAsli: input, nomorBersih, isValid };
}
