import {
  BPOM_BASE_URL,
  BPOM_LIST_ENDPOINT,
  REQUEST_TIMEOUT_MS,
} from "../constants/index.ts";

export type ProdukBpom = {
  productId: string;
  kelasId: string;
  kategori: string | null;
  aplikasi: string;
  nomorRegistrasi: string;
  namaProduk: string;
  merek: string | null;
  kemasan: string | null;
  bentukSediaan: string | null;
  status: string;
  tanggalTerbit: string | null;
  tanggalKadaluarsa: string | null;
  namaProdusen: string | null;
  alamatProdusen: string | null;
  kabupatenProdusen: string | null;
  provinsiProdusen: string | null;
  negaraProdusen: string | null;
  namaPendaftar: string | null;
  alamatPendaftar: string | null;
  npwpPendaftar: string | null;
  urlMasyarakat: string | null;
  urlNakes: string | null;
  bahanAktif: string | null;
};

type ResponDataBpom = {
  recordsTotal: number;
  recordsFiltered: number;
  data: Record<string, unknown>[];
};

type HasilScrapeBpom =
  | { status: "found"; data: ProdukBpom }
  | { status: "not_found" }
  | { status: "error"; message: string };

async function ambilCsrfToken(): Promise<{
  token: string;
  cookies: string;
}> {
  const respon = await fetch(BPOM_BASE_URL, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!respon.ok) {
    throw new Error(`Gagal mengambil halaman BPOM: ${respon.status}`);
  }

  const html = await respon.text();
  const cocok = html.match(/csrf-token"\s+content="([^"]+)"/);
  if (!cocok) {
    throw new Error("CSRF token tidak ditemukan di halaman BPOM");
  }

  const setCookie = respon.headers.getSetCookie();
  const cookies = setCookie.map((c) => c.split(";")[0]).join("; ");

  return { token: cocok[1], cookies };
}

export async function cariProdukBpom(
  nomorRegistrasi: string
): Promise<HasilScrapeBpom> {
  try {
    const { token, cookies } = await ambilCsrfToken();

    const body = new URLSearchParams({
      draw: "1",
      start: "0",
      length: "1",
      "columns[0][data]": "PRODUCT_ID",
      "columns[0][name]": "",
      "columns[0][searchable]": "false",
      "columns[0][orderable]": "false",
      "columns[0][search][value]": "",
      "columns[0][search][regex]": "false",
      "columns[1][data]": "PRODUCT_REGISTER",
      "columns[1][name]": "",
      "columns[1][searchable]": "false",
      "columns[1][orderable]": "false",
      "columns[1][search][value]": "",
      "columns[1][search][regex]": "false",
      "columns[2][data]": "PRODUCT_NAME",
      "columns[2][name]": "",
      "columns[2][searchable]": "false",
      "columns[2][orderable]": "false",
      "columns[2][search][value]": "",
      "columns[2][search][regex]": "false",
      "columns[3][data]": "MANUFACTURER_NAME",
      "columns[3][name]": "",
      "columns[3][searchable]": "false",
      "columns[3][orderable]": "false",
      "columns[3][search][value]": "",
      "columns[3][search][regex]": "false",
      "order[0][column]": "0",
      "order[0][dir]": "asc",
      "search[value]": "",
      "search[regex]": "false",
      product_register: nomorRegistrasi,
      product_name: "",
      product_brand: "",
      product_package: "",
      product_form: "",
      ingredients: "",
      submit_date_start: "",
      submit_date_end: "",
      product_date_start: "",
      product_date_end: "",
      expire_date_start: "",
      expire_date_end: "",
      manufacturer_name: "",
      status: "",
      release_date: "",
      query: "",
      manufacturer: "",
      registrar: "",
    });

    const respon = await fetch(BPOM_LIST_ENDPOINT, {
      method: "POST",
      headers: {
        "X-CSRF-TOKEN": token,
        "X-Requested-With": "XMLHttpRequest",
        "Content-Type": "application/x-www-form-urlencoded",
        Referer: `${BPOM_BASE_URL}/all-produk`,
        Cookie: cookies,
      },
      body: body.toString(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!respon.ok) {
      throw new Error(`BPOM API mengembalikan status ${respon.status}`);
    }

    const json: ResponDataBpom = await respon.json() as ResponDataBpom;

    if (json.data.length === 0) {
      return { status: "not_found" };
    }

    const item = json.data[0];
    const data: ProdukBpom = {
      productId: item.PRODUCT_ID as string,
      kelasId: item.CLASS_ID as string,
      kategori: item.CATEGORY as string | null,
      aplikasi: item.APPLICATION as string,
      nomorRegistrasi: item.PRODUCT_REGISTER as string,
      namaProduk: item.PRODUCT_NAME as string,
      merek: item.PRODUCT_BRANDS as string | null,
      kemasan: item.PRODUCT_PACKAGE as string | null,
      bentukSediaan: item.PRODUCT_FORM as string | null,
      status: item.STATUS as string,
      tanggalTerbit: item.PRODUCT_DATE as string | null,
      tanggalKadaluarsa: item.PRODUCT_EXPIRED as string | null,
      namaProdusen: item.MANUFACTURER_NAME as string | null,
      alamatProdusen: item.MANUFACTURER_ADDRESS as string | null,
      kabupatenProdusen: item.MANUFACTURER_DISTRICT_DETAIL as string | null,
      provinsiProdusen: item.MANUFACTURER_PROVINCE_DETAIL as string | null,
      negaraProdusen: item.MANUFACTURER_COUNTRY_DETAIL as string | null,
      namaPendaftar: item.REGISTRAR as string | null,
      alamatPendaftar: item.REGISTRAR_ADD as string | null,
      npwpPendaftar: item.REGISTRAR_NPWP as string | null,
      urlMasyarakat: item.URL_MASYARAKAT as string | null,
      urlNakes: item.URL_NAKES as string | null,
      bahanAktif: item.INGREDIENTS as string | null,
    };

    return { status: "found", data };
  } catch (error) {
    const pesan =
      error instanceof Error ? error.message : "Kesalahan tidak diketahui";
    return { status: "error", message: pesan };
  }
}
