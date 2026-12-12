import { novcanikTurista, potpisiRadnju, zahtjev } from './blockchain'

export const AVATARI = ['🧭', '🏔️', '🌉', '🕌', '⛪', '🏛️', '🌊', '🍇', '☕', '📷', '🎒', '🚲']

export interface Opremljeno {
  okvir?: string | null
  pozadina?: string | null
  titula?: string | null
}

export interface Korisnik {
  adresa: string
  korisnickoIme: string
  ime: string
  avatar: string
  opremljeno?: Opremljeno
}

export interface Profil {
  korisnik: Korisnik
  pecati: { lokalitetId: number; vrijeme: number; tx: string }[]
  bodovi: string
  brojPrijatelja: number
  skupine: { id: string; naziv: string; rutaId: string }[]
}

export interface PrijateljiOdgovor {
  prijatelji: Korisnik[]
  dolazni: Korisnik[]
  poslani: Korisnik[]
}

export interface Izazov {
  id: string
  naslov: string
  opis: string
  lokalitetId?: number
  trenutno: number
  cilj: number
  gotovo: boolean
  nagradaBodova: number
  nagrada: { status: string; tx?: string; explorer?: string | null } | null
}

export interface SkupinaDetalji {
  id: string
  naziv: string
  rutaId: string
  kod: string
  kreator: Korisnik
  kreirana: number
  clanovi: (Korisnik & { pecati: number[]; ukupnoPecata: number })[]
  izazovi: Izazov[]
}

export const post = async <T>(url: string, radnja: string, podaci: object) =>
  zahtjev<T>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...podaci, auth: await potpisiRadnju(radnja) }),
  })

export const postRacun = (podaci: { korisnickoIme: string; ime: string; avatar: string; lozinka: string; keystore: string }) =>
  post<Korisnik>('/api/racun', 'racun', podaci)

export const prijaviSe = (korisnickoIme: string, lozinka: string) =>
  zahtjev<{ korisnik: Korisnik; keystore: string }>('/api/prijava', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ korisnickoIme, lozinka }),
  })

export const traziKorisnike = (q: string) =>
  zahtjev<Korisnik[]>(`/api/korisnici?q=${encodeURIComponent(q)}&ja=${novcanikTurista()}`)

export const citajPrijatelje = () => zahtjev<PrijateljiOdgovor>(`/api/prijatelji/${novcanikTurista()}`)
export const dodajPrijatelja = (za: string) => post<PrijateljiOdgovor>('/api/prijatelji/zahtjev', 'prijatelj', { za })
export const prihvatiPrijatelja = (od: string) => post<PrijateljiOdgovor>('/api/prijatelji/prihvati', 'prihvati', { od })

export const citajProfil = (adresa: string) => zahtjev<Profil>(`/api/profil/${adresa}`)

export const mojeSkupine = () =>
  zahtjev<{ id: string; naziv: string; rutaId: string; brojClanova: number }[]>(`/api/skupine?clan=${novcanikTurista()}`)
export const napraviSkupinu = (podaci: { naziv: string; rutaId: string; pozvani: string[] }) =>
  post<{ id: string }>('/api/skupine', 'skupina', podaci)
export const pridruziSkupini = (kod: string) => post<{ id: string }>('/api/skupine/pridruzi', 'pridruzi', { kod })
export const citajSkupinu = (id: string) => zahtjev<SkupinaDetalji>(`/api/skupine/${id}?ja=${novcanikTurista()}`)

// ---- Objave (slika + opis), spremljene na backendu i vidljive svima ----
export interface ObjavaServer {
  id: string
  lokalitetId: number
  opis: string
  slika: string | null
  vrijeme: number
  autor: Korisnik
}

export const objaviNaServer = (podaci: { lokalitetId: number; opis: string; slika?: string | null }) =>
  post<ObjavaServer>('/api/objave', 'objava', podaci)

export const citajObjave = (filter: { lokalitet?: number; autor?: string }) => {
  const q = new URLSearchParams()
  if (filter.lokalitet) q.set('lokalitet', String(filter.lokalitet))
  if (filter.autor) q.set('autor', filter.autor)
  return zahtjev<ObjavaServer[]>(`/api/objave?${q}`)
}

export const obrisiObjavu = (id: string) => post<{ ok: boolean }>('/api/objave/obrisi', 'obrisi-objavu', { id })
