// Normalizer GTIN untuk endpoint barcode. Harus mirror dengan logika
// GtinValidator di sisi client (app HalalMUI) agar kedua sisi sepakat
// soal format yang diterima dan bentuk kanonik yang disimpan di DB.
//
// Format diterima: barcode produk EAN-8, UPC-A, dan EAN-13.
// UPC-A (12 digit) dikanonikkan menjadi EAN-13 dengan prefix "0"
// sehingga tabel mapping hanya menyimpan satu bentuk per produk.

const PANJANG_EAN_8 = 8;
const PANJANG_UPC_A = 12;
const PANJANG_EAN_13 = 13;

const BOBOT_AWAL_DARI_KANAN = 3;
const BOBOT_BERIKUTNYA = 1;
const MODULUS_CHECKSUM = 10;

export type HasilParseGtin = {
  inputAsli: string;
  gtinBersih: string;
  gtinKanonik: string;
  isValid: boolean;
};

/**
 * Hitung digit cek GS1 dari string digit TANPA digit cek.
 * Bobot bergantian 3,1,3,1,... dihitung dari digit data paling kanan
 * (berlaku seragam untuk EAN-8, UPC-A, dan EAN-13).
 */
export function hitungDigitCekGtin(digitData: string): number {
  let total = 0;
  let bobot = BOBOT_AWAL_DARI_KANAN;
  for (let i = digitData.length - 1; i >= 0; i--) {
    total += Number(digitData[i]) * bobot;
    bobot = bobot === BOBOT_AWAL_DARI_KANAN ? BOBOT_BERIKUTNYA : BOBOT_AWAL_DARI_KANAN;
  }
  return (MODULUS_CHECKSUM - (total % MODULUS_CHECKSUM)) % MODULUS_CHECKSUM;
}

function adalahChecksumValid(gtinPenuh: string): boolean {
  const digitData = gtinPenuh.slice(0, -1);
  const digitCek = Number(gtinPenuh[gtinPenuh.length - 1]);
  return hitungDigitCekGtin(digitData) === digitCek;
}

export function parseGtin(input: string): HasilParseGtin {
  // Strip spasi dan tanda hubung karena sering ikut terbaca/terketik,
  // tapi karakter lain (huruf) langsung dianggap tidak valid.
  const gtinBersih = input.trim().replace(/[\s\-]/g, "");

  const gagal: HasilParseGtin = {
    inputAsli: input,
    gtinBersih,
    gtinKanonik: "",
    isValid: false,
  };

  const panjang = gtinBersih.length;
  const panjangDiterima =
    panjang === PANJANG_EAN_8 ||
    panjang === PANJANG_UPC_A ||
    panjang === PANJANG_EAN_13;
  if (!panjangDiterima || !/^\d+$/.test(gtinBersih)) {
    return gagal;
  }
  if (!adalahChecksumValid(gtinBersih)) {
    return gagal;
  }

  const gtinKanonik =
    panjang === PANJANG_UPC_A ? `0${gtinBersih}` : gtinBersih;

  return { inputAsli: input, gtinBersih, gtinKanonik, isValid: true };
}
