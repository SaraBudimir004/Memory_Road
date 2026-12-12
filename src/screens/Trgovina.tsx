import { useEffect, useState } from 'react'
import { useRacun, osvjeziRacun } from '../data/racun'
import { citajPutovnicu, novcanikTurista, skrati } from '../data/blockchain'
import { PREDMETI, citajMojuTrgovinu, kupiPredmet, opremiPredmet, type MojaTrgovina, type Predmet, type Vrsta } from '../data/trgovina'

const NASLOVI: Record<Vrsta, string> = { okvir: 'Okviri avatara', pozadina: 'Pozadine profila', titula: 'Titule' }

// Trgovina: bodovi vjernosti za vizualne dodatke na profilu
export function Trgovina({ onPrijava, onPromjenaBodova }: { onPrijava: () => void; onPromjenaBodova?: () => void }) {
  const racun = useRacun()
  const [moje, setMoje] = useState<MojaTrgovina>({ kupljeno: [], opremljeno: {} })
  const [bodovi, setBodovi] = useState<number | null>(null)
  const [radi, setRadi] = useState<string | null>(null)
  const [poruka, setPoruka] = useState<{ vrsta: 'ok' | 'greska'; tekst: string; tx?: string; explorer?: string | null } | null>(null)

  useEffect(() => {
    if (!racun) return
    citajMojuTrgovinu().then(setMoje).catch(() => {})
    citajPutovnicu(novcanikTurista()).then((p) => setBodovi(Number(p.bodovi))).catch(() => {})
  }, [racun])

  if (!racun) {
    return (
      <div className="kartica zakljucano">
        <p>🛍️ Trgovina je dostupna prijavljenim korisnicima. Bodove trošite na okvire, pozadine i titule za svoj profil.</p>
        <button className="gumb glavni" onClick={onPrijava}>Prijava</button>
      </div>
    )
  }

  async function kupi(p: Predmet) {
    setRadi(p.id)
    setPoruka(null)
    try {
      const r = await kupiPredmet(p)
      setMoje({ kupljeno: r.kupljeno, opremljeno: r.opremljeno })
      osvjeziRacun(r.korisnik)
      setBodovi((b) => (b === null ? b : b - p.cijena))
      onPromjenaBodova?.()
      setPoruka({ vrsta: 'ok', tekst: `Kupljeno i opremljeno: ${p.naziv}`, tx: r.tx, explorer: r.explorer })
    } catch (e) {
      setPoruka({ vrsta: 'greska', tekst: (e as Error).message })
    } finally {
      setRadi(null)
    }
  }

  async function opremi(p: Predmet, ukloni = false) {
    setRadi(p.id)
    try {
      const r = await opremiPredmet(p.vrsta, ukloni ? null : p.id)
      setMoje({ kupljeno: r.kupljeno, opremljeno: r.opremljeno })
      osvjeziRacun(r.korisnik)
    } catch (e) {
      setPoruka({ vrsta: 'greska', tekst: (e as Error).message })
    } finally {
      setRadi(null)
    }
  }

  return (
    <div className="trgovina">
      <p className="napomena">
        Imate <b className="zlatno">{bodovi ?? '–'} bodova</b>. Kupnja troši bodove na blockchainu, a predmeti se vide na vašem profilu i prijateljima.
      </p>
      {poruka && (
        <p className={poruka.vrsta === 'ok' ? 'uspjeh' : 'greska'}>
          {poruka.tekst}
          {poruka.tx && <span className="lanac"> · ⛓ {poruka.explorer ? <a href={poruka.explorer} target="_blank" rel="noreferrer">{skrati(poruka.tx)}</a> : skrati(poruka.tx)}</span>}
        </p>
      )}
      {(Object.keys(NASLOVI) as Vrsta[]).map((v) => (
        <section key={v}>
          <h2 className="naslov-sekcije">{NASLOVI[v]}</h2>
          <div className="predmeti">
            {PREDMETI.filter((p) => p.vrsta === v).map((p) => {
              const ima = moje.kupljeno.includes(p.id)
              const opremljen = moje.opremljeno[v] === p.id
              return (
                <div key={p.id} className={`predmet ${opremljen ? 'opremljen' : ''}`}>
                  <div className={`predmet-pregled ${v === 'pozadina' ? `ima-pozadinu ${p.id}` : ''}`}>
                    {v === 'okvir' && <span className={`avatar velik okvir ${p.id}`}>{racun.avatar}</span>}
                    {v === 'pozadina' && <span className="avatar">{racun.avatar}</span>}
                    {v === 'titula' && <span className="titula">{p.naziv}</span>}
                  </div>
                  <strong>{p.naziv}</strong>
                  <small>{p.opis}</small>
                  {opremljen ? (
                    <button className="gumb mali" disabled={radi === p.id} onClick={() => opremi(p, true)}>✓ Opremljeno · skini</button>
                  ) : ima ? (
                    <button className="gumb mali" disabled={radi === p.id} onClick={() => opremi(p)}>Opremi</button>
                  ) : (
                    <button
                      className="gumb glavni mali"
                      disabled={radi === p.id || (bodovi !== null && bodovi < p.cijena)}
                      onClick={() => kupi(p)}
                    >
                      {radi === p.id ? 'Kupujem…' : `${p.cijena} bodova`}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
