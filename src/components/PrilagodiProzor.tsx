import { useEffect, type ReactNode } from 'react'
import { INTERESI, type Interes } from '../data/interesi'
import { BUDZETI, trajanjeTekst, type Budzet, type Raspored } from '../data/vrijeme'
import { IkZatvori } from './Ikone'

export type NacinPocetka = 'ruta' | 'lokacija' | 'demo'

interface Props {
  interesi: Interes[]
  setInteresi: (i: Interes[]) => void
  okolica: boolean
  setOkolica: (v: boolean) => void
  pjesice: boolean
  budzet: Budzet
  setBudzet: (b: Budzet) => void
  pocetak?: NacinPocetka
  setPocetak?: (p: NacinPocetka) => void
  trazi?: boolean
  greskaLokacije?: string | null
  naslov?: string
  dodatak?: ReactNode
  napomena?: string
  raspored: Raspored
  ukupno: number
  onPonisti: () => void
  onZatvori: () => void
}

// Svi filteri rute na jednom mjestu (prema dizajnu "Prilagodi rutu")
export function PrilagodiProzor(p: Props) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && p.onZatvori()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [p])

  const prebaci = (id: Interes) => p.setInteresi(p.interesi.includes(id) ? p.interesi.filter((x) => x !== id) : [...p.interesi, id])
  const stizete = p.budzet.minuta === null ? p.ukupno : p.raspored.stavke.length

  return (
    <div className="ploca-pozadina" onClick={p.onZatvori}>
      <section className="prilagodi" role="dialog" aria-modal="true" aria-label={p.naslov ?? 'Prilagodi rutu'} onClick={(e) => e.stopPropagation()}>
        <div className="rucka" aria-hidden="true" />
        <div className="prilagodi-vrh">
          <h2>{p.naslov ?? 'Prilagodi rutu'}</h2>
          <button className="okrugli" onClick={p.onZatvori} aria-label="Zatvori"><IkZatvori velicina={18} /></button>
        </div>

        <div className="prilagodi-dio">
          <h3>Što vas zanima</h3>
          <div className="pilule">
            {INTERESI.map((i) => (
              <button key={i.id} className={p.interesi.includes(i.id) ? 'aktivan' : ''} aria-pressed={p.interesi.includes(i.id)} onClick={() => prebaci(i.id)}>
                {i.naziv}
              </button>
            ))}
          </div>
          {p.pjesice && p.interesi.length > 0 && (
            <label className="preklopnik">
              Uključi i okolicu grada (do 40 km)
              <input type="checkbox" checked={p.okolica} onChange={(e) => p.setOkolica(e.target.checked)} />
              <span aria-hidden="true" />
            </label>
          )}
        </div>

        {p.dodatak}

        <div className="prilagodi-dio">
          <h3>Koliko vremena imate</h3>
          <div className="mreza-vremena">
            {BUDZETI.map((b) => (
              <button key={b.id} className={b.id === p.budzet.id ? 'aktivan' : ''} aria-pressed={b.id === p.budzet.id} onClick={() => p.setBudzet(b)}>
                {b.naziv}
              </button>
            ))}
          </div>
          {p.napomena && <p className="prilagodi-napomena">{p.napomena}</p>}
        </div>

        {p.setPocetak && (
        <div className="prilagodi-dio">
          <h3>Odakle krećete</h3>
          {(
            [
              ['ruta', 'Od početka rute', null],
              ['lokacija', p.trazi ? 'Tražim vašu lokaciju…' : 'Od moje lokacije', 'Najkraći redoslijed od mjesta gdje stojite'],
              ['demo', 'Demo lokacija', 'Za prezentaciju, kad GPS nije dostupan'],
            ] as const
          ).map(([id, naziv, opis]) => (
            <label key={id} className={`izbor ${p.pocetak === id ? 'odabran' : ''}`}>
              <input type="radio" name="pocetak" checked={p.pocetak === id} onChange={() => p.setPocetak!(id)} />
              <span>
                {naziv}
                {opis && <small>{opis}</small>}
              </span>
            </label>
          ))}
          {p.greskaLokacije && <p className="greska">{p.greskaLokacije}</p>}
        </div>
        )}

        <div className="prilagodi-dno">
          <p>
            Stižete <b>{stizete} od {p.ukupno}</b> lokaliteta
            {p.budzet.minuta !== null && p.raspored.ukupnoMin > 0 && <> · oko <b>{trajanjeTekst(p.raspored.ukupnoMin)}</b></>}
          </p>
          <div className="gumbi-red">
            <button className="gumb siroki" onClick={p.onPonisti}>Poništi</button>
            <button className="gumb glavni siroki dvostruki" onClick={p.onZatvori}>Prikaži rutu</button>
          </div>
        </div>
      </section>
    </div>
  )
}
