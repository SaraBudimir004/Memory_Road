import KATALOG from './trgovina.json'
import { novcanikTurista, potpisiBon, zahtjev } from './blockchain'
import { post, type Korisnik, type Opremljeno } from './drustveno'

export type Vrsta = 'okvir' | 'pozadina' | 'titula'
export type Predmet = { id: string; vrsta: Vrsta; naziv: string; opis: string; cijena: number }
export const PREDMETI = KATALOG.predmeti as Predmet[]
export const predmet = (id?: string | null) => PREDMETI.find((p) => p.id === id)

export interface MojaTrgovina {
  kupljeno: string[]
  opremljeno: Opremljeno
}

export const citajMojuTrgovinu = () => zahtjev<MojaTrgovina>(`/api/trgovina/${novcanikTurista()}`)

// Kupnja: potpisani bon spaljuje bodove na blockchainu (kao kod partnera), backend plaća gas
export async function kupiPredmet(p: Predmet) {
  const b = await potpisiBon(KATALOG.adresa, p.cijena, `Trgovina: ${p.naziv}`)
  return post<MojaTrgovina & { korisnik: Korisnik; tx: string; explorer: string | null }>('/api/trgovina/kupi', 'kupi', {
    predmetId: p.id,
    ...b,
  })
}

export const opremiPredmet = (vrsta: Vrsta, predmetId: string | null) =>
  post<MojaTrgovina & { korisnik: Korisnik }>('/api/trgovina/opremi', 'opremi', { vrsta, predmetId })

// CSS klase za prikaz opremljenih predmeta
export const klasaOkvira = (o?: Opremljeno) => (o?.okvir ? `okvir ${o.okvir}` : '')
export const klasaPozadine = (o?: Opremljeno) => (o?.pozadina ? `ima-pozadinu ${o.pozadina}` : '')
export const titula = (o?: Opremljeno) => predmet(o?.titula)?.naziv ?? null
