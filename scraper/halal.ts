import {
  HALAL_SEARCH_ENDPOINT,
  REQUEST_TIMEOUT_MS,
} from "../constants/index.ts";

export type ProdukHalal = {
  id: string;
  namaProduk: string;
  foto: string | null;
  namaPelakuUsaha: string | null;
  nib: string | null;
  jenisLayanan: string | null;
  jenisProduk: string | null;
  nomorSertifikat: string;
  tanggalTerbitSertifikat: string | null;
};

type DataRscItem = {
  foto: string;
  id: string;
  nama_produk: string;
  pelaku_usaha: { nama_pelaku_usaha: string; nib: string };
  pengajuan: { jenis_layanan: string; jenis_produk: string };
  sertifikat: { no_sertifikat: string; tgl_terbit_sertifikat: string };
};

type HasilScrapeHalal =
  | { status: "found"; data: ProdukHalal[]; totalItems: number }
  | { status: "not_found" }
  | { status: "error"; message: string };

const PUSH_PREFIX = 'self.__next_f.push([1,"';
const PUSH_SUFFIX = '\\n"])';

function ekstrakDataDariRsc(html: string): {
  items: DataRscItem[];
  totalItems: number;
} | null {
  const indeksNama = html.indexOf("nama_produk");
  if (indeksNama === -1) return null;

  const pushMulai = html.lastIndexOf(PUSH_PREFIX, indeksNama);
  if (pushMulai === -1) return null;

  const pushAkhir = html.indexOf(PUSH_SUFFIX, pushMulai);
  if (pushAkhir === -1) return null;

  const isiRaw = html.substring(
    pushMulai + PUSH_PREFIX.length,
    pushAkhir
  );

  const isiTidakEscape = isiRaw.replace(/\\"/g, '"').replace(/\\\\/g, "\\");

  const indeksData = isiTidakEscape.indexOf('"data":[');
  if (indeksData === -1) return null;

  const mulaiArray = indeksData + '"data":['.length;
  let kedalaman = 0;
  let indeksAkhirArray = -1;

  for (let i = mulaiArray; i < isiTidakEscape.length; i++) {
    if (isiTidakEscape[i] === "[") kedalaman++;
    else if (isiTidakEscape[i] === "]") {
      if (kedalaman === 0) {
        indeksAkhirArray = i;
        break;
      }
      kedalaman--;
    }
  }

  if (indeksAkhirArray === -1) return null;

  const dataMentah = isiTidakEscape.substring(mulaiArray, indeksAkhirArray);
  const totalMatch = isiTidakEscape.match(/"totalItems":(\d+)/);
  const totalItems = totalMatch ? parseInt(totalMatch[1], 10) : 0;

  try {
    const items: DataRscItem[] = JSON.parse(`[${dataMentah}]`);
    return { items, totalItems };
  } catch {
    return null;
  }
}

function konversiItemKeProdukHalal(
  items: DataRscItem[],
  fallbackNomor: string
): ProdukHalal[] {
  return items.map((item) => ({
    id: item.id,
    namaProduk: item.nama_produk,
    foto: item.foto ?? null,
    namaPelakuUsaha: item.pelaku_usaha?.nama_pelaku_usaha ?? null,
    nib: item.pelaku_usaha?.nib ?? null,
    jenisLayanan: item.pengajuan?.jenis_layanan ?? null,
    jenisProduk: item.pengajuan?.jenis_produk ?? null,
    nomorSertifikat: item.sertifikat?.no_sertifikat ?? fallbackNomor,
    tanggalTerbitSertifikat:
      item.sertifikat?.tgl_terbit_sertifikat ?? null,
  }));
}

export async function cariProdukHalal(
  nomorSertifikat: string
): Promise<HasilScrapeHalal> {
  try {
    const url = `${HALAL_SEARCH_ENDPOINT}?no_regis=${encodeURIComponent(nomorSertifikat)}`;
    const respon = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!respon.ok) {
      throw new Error(`BPJPH mengembalikan status ${respon.status}`);
    }

    const html = await respon.text();
    const hasil = ekstrakDataDariRsc(html);

    if (!hasil || hasil.items.length === 0) {
      return { status: "not_found" };
    }

    const data = konversiItemKeProdukHalal(hasil.items, nomorSertifikat);
    return { status: "found", data, totalItems: hasil.totalItems };
  } catch (error) {
    const pesan =
      error instanceof Error ? error.message : "Kesalahan tidak diketahui";
    return { status: "error", message: pesan };
  }
}

export async function cariProdukHalalLive(
  namaProduk: string
): Promise<HasilScrapeHalal> {
  try {
    const url = `${HALAL_SEARCH_ENDPOINT}?produk=${encodeURIComponent(namaProduk)}`;
    const respon = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!respon.ok) {
      throw new Error(`BPJPH mengembalikan status ${respon.status}`);
    }

    const html = await respon.text();
    const hasil = ekstrakDataDariRsc(html);

    if (!hasil || hasil.items.length === 0) {
      return { status: "not_found" };
    }

    const data = konversiItemKeProdukHalal(hasil.items, "");
    return { status: "found", data, totalItems: hasil.totalItems };
  } catch (error) {
    const pesan =
      error instanceof Error ? error.message : "Kesalahan tidak diketahui";
    return { status: "error", message: pesan };
  }
}
