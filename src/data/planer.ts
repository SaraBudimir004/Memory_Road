import { LOKALITETI, type Grad, type Lokalitet } from './lokaliteti'

export type LatLng = [number, number]

export interface PlanRute {
  linija: LatLng[]
  km: number
  minuta: number | null
  priblizno: boolean // true = ravna linija (routing servis nije dostupan)
}

export interface MjestoUzPut {
  lokalitet: Lokalitet
  odPolaskaKm: number // koliko je km od polaska (uz rutu)
  odCesteKm: number // koliko je udaljeno od same ceste
}

// Cestovna ruta preko javnog OSRM servisa (OpenStreetMap). Za produkciju: vlastiti OSRM ili OpenRouteService.
export async function izracunajRutu(od: Grad, d: Grad): Promise<PlanRute> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${od.lng},${od.lat};${d.lng},${d.lat}?overview=full&geometries=geojson`
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    const r = await fetch(url, { signal: ctrl.signal })
    clearTimeout(t)
    const j = await r.json()
    const route = j.routes?.[0]
    if (!route) throw new Error('Nema rute')
    return {
      linija: route.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng] as LatLng),
      km: route.distance / 1000,
      minuta: Math.round(route.duration / 60),
      priblizno: false,
    }
  } catch {
    const linija: LatLng[] = [
      [od.lat, od.lng],
      [d.lat, d.lng],
    ]
    return { linija, km: duzina(linija) * 1.3, minuta: null, priblizno: true }
  }
}

// Lokalna projekcija u kilometre (dovoljno točno za udaljenosti unutar regije)
function uKm([lat, lng]: LatLng, lat0: number) {
  return { x: lng * 111.32 * Math.cos((lat0 * Math.PI) / 180), y: lat * 110.57 }
}

function duzina(linija: LatLng[]) {
  let km = 0
  const lat0 = linija[0][0]
  for (let i = 1; i < linija.length; i++) {
    const a = uKm(linija[i - 1], lat0)
    const b = uKm(linija[i], lat0)
    km += Math.hypot(b.x - a.x, b.y - a.y)
  }
  return km
}

// Lokaliteti udaljeni najviše `maxKm` od ceste, poredani redom kako nailaze na putu.
export function mjestaUzPut(linija: LatLng[], maxKm: number): MjestoUzPut[] {
  const lat0 = linija[0][0]
  const t = linija.map((p) => uKm(p, lat0))
  const kumulativno = [0]
  for (let i = 1; i < t.length; i++) kumulativno.push(kumulativno[i - 1] + Math.hypot(t[i].x - t[i - 1].x, t[i].y - t[i - 1].y))

  const rezultat: MjestoUzPut[] = []
  for (const l of LOKALITETI) {
    const p = uKm([l.lat, l.lng], lat0)
    let najbliza = Infinity
    let odPolaska = 0
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1]
      const b = t[i]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len2 = dx * dx + dy * dy
      const u = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0
      const d = Math.hypot(p.x - (a.x + u * dx), p.y - (a.y + u * dy))
      if (d < najbliza) {
        najbliza = d
        odPolaska = kumulativno[i - 1] + u * Math.sqrt(len2)
      }
    }
    if (najbliza <= maxKm) rezultat.push({ lokalitet: l, odPolaskaKm: odPolaska, odCesteKm: najbliza })
  }
  return rezultat.sort((a, b) => a.odPolaskaKm - b.odPolaskaKm)
}

export const formatTrajanje = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`)
