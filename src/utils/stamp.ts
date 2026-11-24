/** Konstanta pembubuhan — HARUS sama dengan backend (stamping/repository.go & providers). */
export const SIGNATURE_ZONE = { x: 0.6, y: 0.7 }
/** Lebar tanda terhadap lebar halaman. */
export const STAMP_WIDTH = 0.22
/** Rasio lebar : tinggi tanda (backend menggambar 480×600). */
export const STAMP_ASPECT = 480 / 600
/** Harga satuan dan biaya layanan untuk estimasi tampilan; nilai final dihitung server. */
export const UNIT_PRICE = 10_000
export const SERVICE_FEE = 2_000

export function overlapsSignature(x: number, y: number, w: number, h: number): boolean {
  return x + w > SIGNATURE_ZONE.x && y + h > SIGNATURE_ZONE.y
}
