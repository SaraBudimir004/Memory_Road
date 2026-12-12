import type { Ikona as IkonaTip } from '../data/lokaliteti'

// Jednostavne SVG ilustracije građevina (placeholderi, kasnije zamijeniti pravim ilustracijama).
const crteži: Record<IkonaTip, string> = {
  most: `<path d="M4 40 Q32 6 60 40" fill="none" stroke="#7a5a3a" stroke-width="5"/>
         <path d="M2 40 H62" stroke="#7a5a3a" stroke-width="4"/>
         <rect x="2" y="30" width="8" height="14" fill="#a07a52"/><rect x="54" y="30" width="8" height="14" fill="#a07a52"/>
         <path d="M4 50 Q18 46 32 50 T60 50" fill="none" stroke="#3d8fc4" stroke-width="3"/>`,
  dzamija: `<rect x="14" y="28" width="30" height="20" fill="#e9e1cf" stroke="#7a5a3a" stroke-width="2"/>
            <path d="M14 28 Q29 8 44 28" fill="#3e8e7e" stroke="#7a5a3a" stroke-width="2"/>
            <rect x="48" y="10" width="6" height="38" fill="#e9e1cf" stroke="#7a5a3a" stroke-width="2"/>
            <path d="M48 10 L51 2 L54 10" fill="#3e8e7e"/><rect x="25" y="36" width="8" height="12" fill="#7a5a3a"/>`,
  kuca: `<rect x="12" y="26" width="40" height="22" fill="#f1e7d2" stroke="#7a5a3a" stroke-width="2"/>
         <path d="M8 27 L32 12 L56 27 Z" fill="#9a4a2e"/>
         <rect x="18" y="31" width="7" height="7" fill="#7a5a3a"/><rect x="39" y="31" width="7" height="7" fill="#7a5a3a"/>
         <rect x="28" y="36" width="8" height="12" fill="#7a5a3a"/>`,
  bazar: `<rect x="6" y="28" width="52" height="20" fill="#f1e7d2" stroke="#7a5a3a" stroke-width="2"/>
          <path d="M6 28 H58 L54 20 H10 Z" fill="#c7663c"/>
          <rect x="12" y="34" width="10" height="14" fill="#e8a33d"/><rect x="27" y="34" width="10" height="14" fill="#e8a33d"/><rect x="42" y="34" width="10" height="14" fill="#e8a33d"/>`,
  spomenik: `<path d="M10 48 L18 30 L26 48 Z" fill="#c9c3b6" stroke="#6e6a62" stroke-width="2"/>
             <path d="M26 48 L34 18 L42 48 Z" fill="#d9d3c6" stroke="#6e6a62" stroke-width="2"/>
             <path d="M42 48 L49 32 L56 48 Z" fill="#c9c3b6" stroke="#6e6a62" stroke-width="2"/>
             <path d="M4 50 H60" stroke="#6b8f4e" stroke-width="4"/>`,
  tekija: `<path d="M2 48 V10 Q20 4 30 16 V48 Z" fill="#a7a092"/>
           <rect x="30" y="28" width="26" height="20" fill="#f1e7d2" stroke="#7a5a3a" stroke-width="2"/>
           <path d="M28 29 L43 20 L58 29 Z" fill="#9a4a2e"/>
           <path d="M4 54 Q20 50 34 54 T62 54" fill="none" stroke="#3d8fc4" stroke-width="4"/>`,
  stecak: `<rect x="10" y="26" width="24" height="22" fill="#c9c3b6" stroke="#6e6a62" stroke-width="2"/>
           <path d="M38 48 V30 L48 22 L58 30 V48 Z" fill="#d9d3c6" stroke="#6e6a62" stroke-width="2"/>
           <circle cx="22" cy="34" r="3" fill="#6e6a62"/><path d="M22 37 V44 M18 40 H26" stroke="#6e6a62" stroke-width="2"/>
           <path d="M4 50 H60" stroke="#6b8f4e" stroke-width="4"/>`,
  tvrdava: `<path d="M8 48 L20 30 L36 34 L56 48 Z" fill="#8fae6a"/>
            <rect x="24" y="12" width="14" height="24" fill="#e9e1cf" stroke="#7a5a3a" stroke-width="2"/>
            <path d="M24 12 V8 H28 V12 M30 12 V8 H34 V12" stroke="#7a5a3a" stroke-width="2" fill="none"/>
            <rect x="42" y="26" width="8" height="16" fill="#e9e1cf" stroke="#7a5a3a" stroke-width="2"/>`,
  slap: `<path d="M4 20 H60 V26 H4 Z" fill="#8fae6a"/>
         <path d="M10 26 V48 M20 26 V50 M30 26 V48 M40 26 V50 M50 26 V48" stroke="#5fb3d9" stroke-width="5"/>
         <path d="M2 52 Q32 44 62 52 V58 H2 Z" fill="#3d8fc4"/>`,
  samostan: `<rect x="8" y="28" width="32" height="20" fill="#f1e7d2" stroke="#7a5a3a" stroke-width="2"/>
             <path d="M6 29 L24 18 L42 29 Z" fill="#9a4a2e"/>
             <rect x="44" y="12" width="12" height="36" fill="#f1e7d2" stroke="#7a5a3a" stroke-width="2"/>
             <path d="M43 13 L50 4 L57 13 Z" fill="#9a4a2e"/><path d="M50 18 V26 M46 22 H54" stroke="#7a5a3a" stroke-width="2"/>
             <rect x="20" y="36" width="8" height="12" fill="#7a5a3a"/>`,
  priroda: `<path d="M2 50 Q32 40 62 50 V58 H2 Z" fill="#3d8fc4"/>
            <path d="M10 46 V24 M14 46 V28 M50 46 V22 M54 46 V30" stroke="#6b8f4e" stroke-width="3"/>
            <path d="M28 30 Q34 24 40 30" fill="none" stroke="#1d2430" stroke-width="2"/>
            <path d="M34 20 Q38 16 42 20" fill="none" stroke="#1d2430" stroke-width="2"/>`,
  more: `<circle cx="46" cy="16" r="8" fill="#e8a33d"/>
         <path d="M2 34 Q12 28 22 34 T42 34 T62 34 V58 H2 Z" fill="#3d8fc4"/>
         <path d="M2 44 Q12 38 22 44 T42 44 T62 44" fill="none" stroke="#bfe3f2" stroke-width="3"/>`,
  bunker: `<path d="M2 48 Q32 6 62 48 Z" fill="#8fae6a"/>
           <path d="M22 48 V36 Q32 28 42 36 V48 Z" fill="#6e6a62" stroke="#3a3833" stroke-width="2"/>
           <path d="M32 36 V48" stroke="#3a3833" stroke-width="2"/>`,
  rimski: `<rect x="6" y="44" width="52" height="6" fill="#c9c3b6"/>
           <rect x="10" y="20" width="7" height="24" fill="#e9e1cf" stroke="#6e6a62" stroke-width="2"/>
           <rect x="28" y="26" width="7" height="18" fill="#e9e1cf" stroke="#6e6a62" stroke-width="2"/>
           <rect x="46" y="16" width="7" height="28" fill="#e9e1cf" stroke="#6e6a62" stroke-width="2"/>
           <rect x="8" y="16" width="11" height="4" fill="#c9c3b6"/><rect x="44" y="12" width="11" height="4" fill="#c9c3b6"/>`,
}

export function ikonaSvg(tip: IkonaTip, velicina = 44) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 60" width="${velicina}" height="${velicina}">${crteži[tip]}</svg>`
}

export function Ikona({ tip, velicina = 44 }: { tip: IkonaTip; velicina?: number }) {
  return <span className="ikona" dangerouslySetInnerHTML={{ __html: ikonaSvg(tip, velicina) }} />
}
