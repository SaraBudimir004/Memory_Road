import { useEffect, useState } from 'react'
import { RUTE } from '../data/lokaliteti'
import { citajPrijatelje, mojeSkupine, napraviSkupinu, pridruziSkupini, type Korisnik } from '../data/drustveno'

export function Skupine({ onOtvori }: { onOtvori: (id: string) => void }) {
  const [skupine, setSkupine] = useState<{ id: string; naziv: string; rutaId: string; brojClanova: number }[]>([])
  const [prijatelji, setPrijatelji] = useState<Korisnik[]>([])
  const [naziv, setNaziv] = useState('')
  const [rutaId, setRutaId] = useState(RUTE[0].id)
  const [pozvani, setPozvani] = useState<string[]>([])
  const [kod, setKod] = useState('')
  const [greska, setGreska] = useState<string | null>(null)
  const [nova, setNova] = useState(false)

  useEffect(() => {
    mojeSkupine().then(setSkupine).catch((e: Error) => setGreska(e.message))
    citajPrijatelje().then((p) => setPrijatelji(p.prijatelji)).catch(() => {})
  }, [])

  async function radnja(fn: () => Promise<{ id: string }>) {
    setGreska(null)
    try {
      onOtvori((await fn()).id)
    } catch (e) {
      setGreska((e as Error).message)
    }
  }

  return (
    <div className="drustveno">
      {greska && <p className="greska">{greska}</p>}

      <h2 className="naslov-sekcije">Moje skupine</h2>
      {skupine.length === 0 && <p className="napomena">Još niste ni u jednoj skupini. Napravite je ili se pridružite kodom.</p>}
      <ul className="korisnici">
        {skupine.map((s) => (
          <li key={s.id}>
            <button className="korisnik-red" onClick={() => onOtvori(s.id)}>
              <span className="avatar">👥</span>
              <span>
                <strong>{s.naziv}</strong>
                <small>{RUTE.find((r) => r.id === s.rutaId)?.naziv} · {s.brojClanova} članova</small>
              </span>
            </button>
            <span className="stavka-status">›</span>
          </li>
        ))}
      </ul>

      {nova ? (
        <form
          className="kartica forma-skupine"
          onSubmit={(e) => {
            e.preventDefault()
            radnja(() => napraviSkupinu({ naziv, rutaId, pozvani }))
          }}
        >
          <h2>Nova skupina</h2>
          <input placeholder="Naziv (npr. Ekipa za Mostar)" value={naziv} onChange={(e) => setNaziv(e.target.value)} maxLength={40} required />
          <label className="polje">
            Ruta
            <select value={rutaId} onChange={(e) => setRutaId(e.target.value)}>
              {RUTE.map((r) => <option key={r.id} value={r.id}>{r.naziv}</option>)}
            </select>
          </label>
          {prijatelji.length > 0 ? (
            <fieldset className="pozovi">
              <legend>Dodaj prijatelje</legend>
              {prijatelji.map((p) => (
                <label key={p.adresa} className="prekidac">
                  <input
                    type="checkbox"
                    checked={pozvani.includes(p.adresa)}
                    onChange={(e) => setPozvani((x) => (e.target.checked ? [...x, p.adresa] : x.filter((a) => a !== p.adresa)))}
                  />
                  {p.avatar} {p.ime}
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="napomena">Nakon stvaranja podijelite kod skupine s prijateljima.</p>
          )}
          <button className="gumb glavni">Napravi skupinu</button>
          <button type="button" className="gumb" onClick={() => setNova(false)}>Odustani</button>
        </form>
      ) : (
        <button className="gumb glavni puna-sirina" onClick={() => setNova(true)}>+ Nova skupina</button>
      )}

      <form
        className="kartica pridruzi"
        onSubmit={(e) => {
          e.preventDefault()
          radnja(() => pridruziSkupini(kod))
        }}
      >
        <h2>Pridruži se kodom</h2>
        <div className="red">
          <input placeholder="npr. A1B2C3" value={kod} onChange={(e) => setKod(e.target.value.toUpperCase())} maxLength={6} />
          <button className="gumb glavni" disabled={kod.length < 6}>Pridruži se</button>
        </div>
      </form>
    </div>
  )
}
