import { CILJ, LOKALITETI } from '../data/lokaliteti'
import type { Stanje } from '../data/stanje'

const REGIJE = [
  { id: 'hercegovina', naziv: 'Hercegovina', opis: 'Mostar, Blagaj, Stolac, Počitelj, Kravice', aktivna: true },
  { id: 'sarajevo', naziv: 'Sarajevo', opis: 'Uskoro', aktivna: false },
  { id: 'trebinje', naziv: 'Trebinje', opis: 'Uskoro', aktivna: false },
]

export function Pocetna({ stanje, onOtvori }: { stanje: Stanje; onOtvori: () => void }) {
  const broj = stanje.pecati.length
  return (
    <div className="ekran">
      <header className="hero">
        <p className="hero-mali">Digitalna putovnica baštine</p>
        <h1>Memory Road</h1>
        <p>Obiđi lokalitete, skupljaj pečate i otključaj priče i pogodnosti kod lokalnih obrtnika.</p>
      </header>

      <h2 className="naslov-sekcije">Odaberi regiju</h2>
      <div className="regije">
        {REGIJE.map((r) => (
          <button
            key={r.id}
            className={`regija ${r.aktivna ? '' : 'neaktivna'}`}
            disabled={!r.aktivna}
            onClick={r.aktivna ? onOtvori : undefined}
          >
            <div>
              <strong>{r.naziv}</strong>
              <span>{r.opis}</span>
            </div>
            {r.aktivna && (
              <div className="regija-napredak">
                <b>{Math.min(broj, CILJ)}/{CILJ}</b>
                <small>od {LOKALITETI.length} lokaliteta</small>
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
