import { useState } from 'react'
import PARTNERI from '../data/partneri.json'
import { iskoristiBon, skrati, type IskoristenjeOdgovor, type PotpisaniBon } from '../data/blockchain'

// Ekran koji partner vidi kad skenira QR bona kamerom mobitela (?bon=...)
export function PartnerPotvrda({ bon, onZatvori }: { bon: PotpisaniBon; onZatvori: () => void }) {
  const [radi, setRadi] = useState(false)
  const [rezultat, setRezultat] = useState<IskoristenjeOdgovor | null>(null)
  const [greska, setGreska] = useState<string | null>(null)
  const partner = PARTNERI.find((p) => p.adresa.toLowerCase() === bon.bon.partner.toLowerCase())
  const istekao = bon.bon.rok * 1000 < Date.now()

  async function potvrdi() {
    setRadi(true)
    setGreska(null)
    try {
      setRezultat(await iskoristiBon(bon))
    } catch (e) {
      setGreska((e as Error).message)
    } finally {
      setRadi(false)
    }
  }

  return (
    <div className="ekran">
      <header className="partner-ekran">
        <p>Memory Road · za partnere</p>
        <h1>{partner?.naziv ?? 'Nepoznat partner'}</h1>
      </header>
      <section className="kartica">
        {rezultat ? (
          <>
            <div className="potvrda-ikona">✓</div>
            <h2>Bon prihvaćen</h2>
            <p>Odobrite gostu: <strong>{rezultat.pogodnost}</strong></p>
            <p className="lanac">⛓ Transakcija {rezultat.explorer ? <a href={rezultat.explorer} target="_blank" rel="noreferrer">{skrati(rezultat.tx)}</a> : <code>{skrati(rezultat.tx)}</code>}</p>
          </>
        ) : (
          <>
            <h2>Bon za pogodnost</h2>
            <p><strong>{bon.bon.pogodnost}</strong></p>
            <p>{bon.bon.iznos} bodova · turist {skrati(bon.bon.turist)}</p>
            <p className="napomena">Vrijedi do {new Date(bon.bon.rok * 1000).toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' })}</p>
            {istekao ? (
              <p className="greska">Bon je istekao.</p>
            ) : (
              <button className="gumb glavni" disabled={radi || !partner} onClick={potvrdi}>
                {radi ? 'Provjeravam na blockchainu…' : 'Potvrdi i iskoristi bodove'}
              </button>
            )}
            {greska && <p className="greska">{greska}</p>}
          </>
        )}
      </section>
      <button className="gumb" onClick={onZatvori}>Otvori aplikaciju</button>
    </div>
  )
}
