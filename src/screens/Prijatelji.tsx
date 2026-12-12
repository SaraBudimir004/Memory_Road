import { useEffect, useState } from 'react'
import {
  citajPrijatelje,
  dodajPrijatelja,
  prihvatiPrijatelja,
  traziKorisnike,
  type Korisnik,
  type PrijateljiOdgovor,
} from '../data/drustveno'
import { klasaOkvira, titula } from '../data/trgovina'

export function Prijatelji({ onOtvori }: { onOtvori: (adresa: string) => void }) {
  const [p, setP] = useState<PrijateljiOdgovor>({ prijatelji: [], dolazni: [], poslani: [] })
  const [upit, setUpit] = useState('')
  const [rezultati, setRezultati] = useState<Korisnik[]>([])
  const [greska, setGreska] = useState<string | null>(null)

  useEffect(() => {
    citajPrijatelje().then(setP).catch((e: Error) => setGreska(e.message))
  }, [])

  useEffect(() => {
    if (upit.trim().length < 2) return setRezultati([])
    const t = setTimeout(() => traziKorisnike(upit).then(setRezultati).catch(() => {}), 250)
    return () => clearTimeout(t)
  }, [upit])

  const status = (a: string) => {
    const x = a.toLowerCase()
    if (p.prijatelji.some((k) => k.adresa.toLowerCase() === x)) return 'prijatelj'
    if (p.poslani.some((k) => k.adresa.toLowerCase() === x)) return 'poslano'
    if (p.dolazni.some((k) => k.adresa.toLowerCase() === x)) return 'dolazni'
    return null
  }

  async function radnja(fn: () => Promise<PrijateljiOdgovor>) {
    setGreska(null)
    try {
      setP(await fn())
    } catch (e) {
      setGreska((e as Error).message)
    }
  }

  return (
    <div className="drustveno">
      <input className="trazi" placeholder="Traži po imenu ili @korisničkom imenu" value={upit} onChange={(e) => setUpit(e.target.value)} />
      {greska && <p className="greska">{greska}</p>}

      {rezultati.length > 0 && (
        <ul className="korisnici">
          {rezultati.map((k) => {
            const s = status(k.adresa)
            return (
              <li key={k.adresa}>
                <KorisnikRed k={k} onClick={() => onOtvori(k.adresa)} />
                {s === 'prijatelj' ? (
                  <span className="oznaka-status">Prijatelj</span>
                ) : s === 'poslano' ? (
                  <span className="oznaka-status">Poslano</span>
                ) : s === 'dolazni' ? (
                  <button className="gumb glavni mali" onClick={() => radnja(() => prihvatiPrijatelja(k.adresa))}>Prihvati</button>
                ) : (
                  <button className="gumb glavni mali" onClick={() => radnja(() => dodajPrijatelja(k.adresa))}>+ Dodaj</button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {p.dolazni.length > 0 && (
        <>
          <h2 className="naslov-sekcije">Zahtjevi za prijateljstvo</h2>
          <ul className="korisnici">
            {p.dolazni.map((k) => (
              <li key={k.adresa}>
                <KorisnikRed k={k} onClick={() => onOtvori(k.adresa)} />
                <button className="gumb glavni mali" onClick={() => radnja(() => prihvatiPrijatelja(k.adresa))}>Prihvati</button>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="naslov-sekcije">Prijatelji ({p.prijatelji.length})</h2>
      {p.prijatelji.length === 0 ? (
        <p className="napomena">Još nemate prijatelja. Potražite ih po korisničkom imenu.</p>
      ) : (
        <ul className="korisnici">
          {p.prijatelji.map((k) => (
            <li key={k.adresa}>
              <KorisnikRed k={k} onClick={() => onOtvori(k.adresa)} />
              <span className="stavka-status">›</span>
            </li>
          ))}
        </ul>
      )}
      {p.poslani.length > 0 && <p className="napomena">Poslani zahtjevi: {p.poslani.map((k) => '@' + k.korisnickoIme).join(', ')}</p>}
    </div>
  )
}

export function KorisnikRed({ k, onClick }: { k: Korisnik; onClick?: () => void }) {
  return (
    <button className="korisnik-red" onClick={onClick}>
      <span className={`avatar ${klasaOkvira(k.opremljeno)}`}>{k.avatar}</span>
      <span>
        <strong>{k.ime}</strong>
        <small>@{k.korisnickoIme}{titula(k.opremljeno) ? ` · ${titula(k.opremljeno)}` : ''}</small>
      </span>
    </button>
  )
}
