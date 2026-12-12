// Jednostavne linijske ikone (umjesto emotikona), boja = currentColor
type P = { velicina?: number }
const svg = (d: React.ReactNode, v = 22) => (
  <svg aria-hidden="true" width={v} height={v} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
)

export const IkKompas = ({ velicina }: P) => svg(<><circle cx="12" cy="12" r="9" /><path d="M15 9l-2 4-4 2 2-4z" /></>, velicina)
export const IkKarta = ({ velicina }: P) => svg(<><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" /></>, velicina)
export const IkAuto = ({ velicina }: P) => svg(<><path d="M5 17h14l-1.5-6h-11z" /><circle cx="8" cy="18" r="1.5" /><circle cx="16" cy="18" r="1.5" /></>, velicina)
export const IkPoklon = ({ velicina }: P) => svg(<><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1" /></>, velicina)
export const IkOsoba = ({ velicina }: P) => svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>, velicina)
export const IkPrilagodi = ({ velicina }: P) => svg(<><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>, velicina)
export const IkLokacija = ({ velicina }: P) => svg(<><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>, velicina)
export const IkSlusalice = ({ velicina }: P) => svg(<><path d="M4 14v-2a8 8 0 0116 0v2" /><rect x="3" y="14" width="4" height="6" rx="1.5" /><rect x="17" y="14" width="4" height="6" rx="1.5" /></>, velicina)
export const IkStrelica = ({ velicina }: P) => svg(<path d="M9 6l6 6-6 6" />, velicina)
export const IkNatrag = ({ velicina }: P) => svg(<path d="M15 6l-6 6 6 6" />, velicina)
export const IkDolje = ({ velicina }: P) => svg(<path d="M6 9l6 6 6-6" />, velicina)
export const IkZatvori = ({ velicina }: P) => svg(<path d="M6 6l12 12M18 6L6 18" />, velicina)
export const IkKamera = ({ velicina }: P) => svg(<><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>, velicina)
export const IkPlay = ({ velicina = 18 }: P) => (
  <svg aria-hidden="true" width={velicina} height={velicina} viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z" /></svg>
)
export const IkMost = ({ velicina }: P) => svg(<><path d="M3 17 Q12 4 21 17" /><path d="M2 17h20" /></>, velicina)
