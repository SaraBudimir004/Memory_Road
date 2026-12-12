import { useEffect, useRef, useState } from 'react'
import { odjavi, useRacun } from '../data/racun'
import { klasaOkvira } from '../data/trgovina'

// Gornja traka: naziv aplikacije lijevo, prijava / korisnik u desnom kutu
export function GornjaTraka({ onPrijava, onProfil }: { onPrijava: () => void; onProfil: () => void }) {
  const racun = useRacun()
  const [izbornik, setIzbornik] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!izbornik) return
    const klik = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setIzbornik(false)
    document.addEventListener('mousedown', klik)
    return () => document.removeEventListener('mousedown', klik)
  }, [izbornik])

  return (
    <header className="gornja-traka">
      <div className="gornja-traka-sadrzaj">
        <span className="traka-logo">
          <img src="/logo-znak.png" alt="" /> Memory Road
        </span>
        {racun ? (
          <div className="korisnik-izbornik" ref={ref}>
            <button className="traka-korisnik" onClick={() => setIzbornik((x) => !x)} aria-expanded={izbornik}>
              <span className={`avatar mali ${klasaOkvira(racun.opremljeno)}`}>{racun.avatar}</span>
              <span className="traka-ime">{racun.ime.split(' ')[0]}</span>
            </button>
            {izbornik && (
              <div className="padajuci">
                <p>
                  <strong>{racun.ime}</strong>
                  <small>@{racun.korisnickoIme}</small>
                </p>
                <button
                  onClick={() => {
                    setIzbornik(false)
                    onProfil()
                  }}
                >
                  👤 Moj profil
                </button>
                <button onClick={odjavi}>↩ Odjava</button>
              </div>
            )}
          </div>
        ) : (
          <div className="gost">
            <span className="gost-oznaka">Gost</span>
            <button className="gumb glavni mali" onClick={onPrijava}>Prijava</button>
          </div>
        )}
      </div>
    </header>
  )
}
