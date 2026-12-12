import { useEffect, useState } from 'react'
import { AVATARI } from '../data/drustveno'
import { brojPecataGosta, prijavi, registriraj } from '../data/racun'

type Kartica = 'prijava' | 'registracija'

// Poseban prozor za prijavu i registraciju novog korisnika
export function PrijavaProzor({ pocetna = 'prijava', onZatvori }: { pocetna?: Kartica; onZatvori: () => void }) {
  const [kartica, setKartica] = useState<Kartica>(pocetna)
  const [pecatiGosta, setPecatiGosta] = useState(0)

  useEffect(() => {
    brojPecataGosta().then(setPecatiGosta)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onZatvori()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onZatvori])

  return (
    <div className="prozor-pozadina" role="dialog" aria-modal="true" aria-label="Prijava" onClick={onZatvori}>
      <div className="prozor" onClick={(e) => e.stopPropagation()}>
        <button className="prozor-zatvori" onClick={onZatvori} aria-label="Zatvori">✕</button>
        <div className="prozor-logo">
          <img src="/logo-znak.png" alt="" className="prozor-logo-slika" />
          <strong>Memory Road</strong>
        </div>
        <div className="tabovi prozor-tabovi">
          <button className={kartica === 'prijava' ? 'aktivan' : ''} onClick={() => setKartica('prijava')}>Prijava</button>
          <button className={kartica === 'registracija' ? 'aktivan' : ''} onClick={() => setKartica('registracija')}>Novi korisnik</button>
        </div>
        {kartica === 'prijava' ? (
          <FormaPrijave pecatiGosta={pecatiGosta} onRegistracija={() => setKartica('registracija')} />
        ) : (
          <FormaRegistracije pecatiGosta={pecatiGosta} onGotovo={onZatvori} />
        )}
      </div>
    </div>
  )
}

function FormaPrijave({ pecatiGosta, onRegistracija }: { pecatiGosta: number; onRegistracija: () => void }) {
  const [korisnickoIme, setKorisnickoIme] = useState('')
  const [lozinka, setLozinka] = useState('')
  const [greska, setGreska] = useState<string | null>(null)
  const [radi, setRadi] = useState(false)

  async function posalji(e: React.FormEvent) {
    e.preventDefault()
    setRadi(true)
    setGreska(null)
    try {
      await prijavi(korisnickoIme, lozinka) // nakon uspjeha stranica se osvježi
    } catch (err) {
      const m = (err as Error).message
      setGreska(/password|invalid/i.test(m) ? 'Pogrešna lozinka' : m)
      setRadi(false)
    }
  }

  return (
    <form className="prozor-forma" onSubmit={posalji}>
      <h2>Dobro došli natrag</h2>
      <label className="polje">
        Korisničko ime
        <input value={korisnickoIme} onChange={(e) => setKorisnickoIme(e.target.value.toLowerCase())} autoComplete="username" required autoFocus />
      </label>
      <label className="polje">
        Lozinka
        <input type="password" value={lozinka} onChange={(e) => setLozinka(e.target.value)} autoComplete="current-password" required />
      </label>
      {pecatiGosta > 0 && (
        <p className="upozorenje">
          Kao gost imate {pecatiGosta} {pecatiGosta === 1 ? 'pečat' : 'pečata'}. Oni se ne prenose na postojeći račun. Da ih zadržite, napravite novi račun.
        </p>
      )}
      {greska && <p className="greska">{greska}</p>}
      <button className="gumb glavni" disabled={radi}>{radi ? 'Prijavljujem…' : 'Prijavi se'}</button>
      <p className="napomena centar">
        Nemate račun? <button type="button" className="poveznica" onClick={onRegistracija}>Registrirajte se</button>
      </p>
    </form>
  )
}

function FormaRegistracije({ pecatiGosta, onGotovo }: { pecatiGosta: number; onGotovo: () => void }) {
  const [ime, setIme] = useState('')
  const [korisnickoIme, setKorisnickoIme] = useState('')
  const [lozinka, setLozinka] = useState('')
  const [ponovi, setPonovi] = useState('')
  const [avatar, setAvatar] = useState(AVATARI[0])
  const [greska, setGreska] = useState<string | null>(null)
  const [radi, setRadi] = useState(false)

  async function posalji(e: React.FormEvent) {
    e.preventDefault()
    if (lozinka !== ponovi) return setGreska('Lozinke se ne podudaraju')
    if (lozinka.length < 6) return setGreska('Lozinka mora imati barem 6 znakova')
    setRadi(true)
    setGreska(null)
    try {
      await registriraj({ ime, korisnickoIme, avatar, lozinka })
      onGotovo()
    } catch (err) {
      setGreska((err as Error).message)
    } finally {
      setRadi(false)
    }
  }

  return (
    <form className="prozor-forma" onSubmit={posalji}>
      <h2>Novi korisnik</h2>
      <div className="avatari">
        {AVATARI.map((a) => (
          <button type="button" key={a} className={`avatar ${a === avatar ? 'odabran' : ''}`} onClick={() => setAvatar(a)} aria-label={`Avatar ${a}`}>
            {a}
          </button>
        ))}
      </div>
      <label className="polje">
        Ime
        <input value={ime} onChange={(e) => setIme(e.target.value)} placeholder="npr. Ana Kovač" maxLength={40} autoComplete="name" required />
      </label>
      <label className="polje">
        Korisničko ime
        <input
          value={korisnickoIme}
          onChange={(e) => setKorisnickoIme(e.target.value.toLowerCase())}
          placeholder="npr. ana.putuje"
          maxLength={20}
          autoComplete="username"
          required
        />
      </label>
      <label className="polje">
        Lozinka
        <input type="password" value={lozinka} onChange={(e) => setLozinka(e.target.value)} autoComplete="new-password" required />
      </label>
      <label className="polje">
        Ponovite lozinku
        <input type="password" value={ponovi} onChange={(e) => setPonovi(e.target.value)} autoComplete="new-password" required />
      </label>
      {pecatiGosta > 0 && (
        <p className="napomena">
          {pecatiGosta === 1 ? 'Vaš pečat iz gostujućeg načina prelazi' : `Vaši pečati iz gostujućeg načina (${pecatiGosta}) prelaze`} na novi račun.
        </p>
      )}
      {greska && <p className="greska">{greska}</p>}
      <button className="gumb glavni" disabled={radi}>{radi ? 'Stvaram račun…' : 'Registriraj se'}</button>
      <p className="napomena centar">Novčanik za pečate kreira se automatski i šifrira vašom lozinkom.</p>
    </form>
  )
}
