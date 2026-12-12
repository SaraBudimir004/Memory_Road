import RUTE_JSON from './rute.json'

// Podaci o lokalitetima rute "Hercegovina".
// NAPOMENA: koordinate su približne i tekstove treba provjeriti prije demoa.

export type Ikona = 'most' | 'dzamija' | 'kuca' | 'bazar' | 'spomenik' | 'tekija' | 'stecak' | 'tvrdava' | 'slap' | 'samostan' | 'priroda' | 'more' | 'bunker' | 'rimski'

export interface Lokalitet {
  id: number
  naziv: string
  mjesto: string
  lat: number
  lng: number
  ikona: Ikona
  kratko: string
  povijest: string
  savjet: string
  // Usporedba "nekad i sad" (slike u public/nekad-sad/)
  nekadSad?: { nekad: string; sad: string; oznakaNekad: string; oznakaSad: string; opis: string; izvor?: string }
}

export interface Ruta {
  id: string
  naziv: string
  naslov: string
  nacin: 'pjesice' | 'autom'
  trajanje: string
  lokaliteti: number[] // ID-jevi u redoslijedu obilaska
  oznake: Record<number, [number, number]> // pomak kartice s nazivom od točke (px), kao na ilustriranim kartama
}

export const LOKALITETI: Lokalitet[] = [
  {
    id: 1,
    naziv: 'Muslibegovića kuća',
    mjesto: 'Mostar',
    lat: 43.3411,
    lng: 17.8166,
    ikona: 'kuca',
    kratko: 'Osmanska stambena kuća, danas muzej',
    povijest:
      'Kompleks osmanske stambene arhitekture iz kasnog 17. i ranog 18. stoljeća. Kuća je podijeljena na muški (selamluk) i ženski (haremluk) dio, s dvorištem, čardakom i originalnim namještajem. Proglašena je nacionalnim spomenikom, a danas je muzej i gostinjska kuća.',
    savjet: 'Pogledajte izrezbarene drvene stropove u gornjim sobama.',
  },
  {
    id: 2,
    naziv: 'Koski Mehmed-pašina džamija',
    mjesto: 'Mostar',
    lat: 43.3386,
    lng: 17.8153,
    ikona: 'dzamija',
    kratko: 'Džamija s najljepšim pogledom na Stari most',
    povijest:
      'Džamija na lijevoj obali Neretve izgrađena je početkom 17. stoljeća, a dao ju je podići Koski Mehmed-paša. Teško je oštećena u ratu 1992. – 1995. i obnovljena. Posjetitelji se mogu popeti na minaret, odakle se pruža jedan od najpoznatijih pogleda na Stari most.',
    savjet: 'Popnite se na minaret, a dvorište je najbolje mjesto za fotografiju mosta.',
  },
  {
    id: 3,
    naziv: 'Kujundžiluk',
    mjesto: 'Mostar',
    lat: 43.3378,
    lng: 17.8151,
    ikona: 'bazar',
    kratko: 'Stara čaršija zanatlija',
    povijest:
      'Najstarija mostarska čaršija, nazvana po kujundžijama, zlatarima i kovačima plemenitih metala. Kaldrmisana ulica s dućanima nastala je u osmanskom razdoblju i do danas čuva tradiciju bakrorezaca i drugih starih zanata.',
    savjet: 'Ovdje su partnerski obrtnici: pokažite pečat za popust.',
  },
  {
    id: 4,
    naziv: 'Stari most',
    mjesto: 'Mostar',
    lat: 43.3373,
    lng: 17.815,
    ikona: 'most',
    kratko: 'Simbol Mostara i UNESCO baština',
    povijest:
      'Most je 1566. izgradio osmanski graditelj Mimar Hajrudin, a stoljećima je bio jedan od najvećih kamenih lukova svoga doba. Srušen je 9. studenoga 1993., obnovljen od izvornog kamena iz Neretve i ponovno otvoren 2004. Područje Starog mosta upisano je 2005. na UNESCO-ov popis svjetske baštine.',
    savjet: 'Ljeti pričekajte skok s mosta: tradicija stara stoljećima.',
    nekadSad: {
      nekad: '/nekad-sad/4-nekad.jpg',
      sad: '/nekad-sad/4-sad.jpg',
      oznakaNekad: 'Rat, prije 1993.',
      oznakaSad: 'Danas',
      opis: 'Tijekom rata most je bio zaštićen gumama i drvenom konstrukcijom od granata. Srušen je 9. studenoga 1993., a obnovljen i ponovno otvoren 2004.',
      izvor: 'Fotografije: dostavio tim Memory Road (provjeriti i navesti autora prije javne objave)',
    },
  },
  {
    id: 5,
    naziv: 'Kriva ćuprija',
    mjesto: 'Mostar',
    lat: 43.3367,
    lng: 17.814,
    ikona: 'most',
    kratko: 'Mali most, preteča Starog mosta',
    povijest:
      'Kameni most preko potoka Radobolje iz 1558. godine, nekoliko godina stariji od Starog mosta. Smatra se njegovom preteča ili "probom". Odnijela ga je bujica 2000. godine, a obnovljen je 2001.',
    savjet: 'Mirniji kutak čaršije, idealan za predah uz kavu.',
  },
  {
    id: 6,
    naziv: 'Partizansko spomen-groblje',
    mjesto: 'Mostar',
    lat: 43.3398,
    lng: 17.8017,
    ikona: 'spomenik',
    kratko: 'Remek-djelo Bogdana Bogdanovića',
    povijest:
      'Spomen-groblje poginulim mostarskim partizanima u Drugom svjetskom ratu otvoreno je 1965. Projektirao ga je arhitekt Bogdan Bogdanović kao simbolični grad terasa, staza i kamenih cvjetova. Nacionalni je spomenik BiH.',
    savjet: 'Krenite stazom od donjeg ulaza do vrha zbog pogleda na grad.',
  },
  {
    id: 7,
    naziv: 'Blagaj – Tekija',
    mjesto: 'Blagaj',
    lat: 43.2565,
    lng: 17.9036,
    ikona: 'tekija',
    kratko: 'Derviška tekija na vrelu Bune',
    povijest:
      'Tekija iz osmanskog razdoblja smještena je pod liticom, uz vrelo rijeke Bune, jedno od najjačih krških vrela u Europi. Stoljećima je bila mjesto okupljanja derviša, a danas je jedan od najposjećenijih lokaliteta u Hercegovini.',
    savjet: 'Probajte pastrvu u restoranima uz Bunu.',
  },
  {
    id: 8,
    naziv: 'Radimlja – stećci',
    mjesto: 'Stolac',
    lat: 43.0926,
    lng: 17.9438,
    ikona: 'stecak',
    kratko: 'Nekropola srednjovjekovnih stećaka',
    povijest:
      'Jedna od najvažnijih nekropola stećaka, srednjovjekovnih nadgrobnih spomenika iz 15. i 16. stoljeća, s bogatim reljefima ljudi, životinja i ornamenata. Od 2016. dio je UNESCO-ove svjetske baštine "Stećci – srednjovjekovna nadgrobna obilježja".',
    savjet: 'Potražite stećak s likom čovjeka podignute ruke.',
  },
  {
    id: 9,
    naziv: 'Počitelj',
    mjesto: 'Počitelj',
    lat: 43.134,
    lng: 17.731,
    ikona: 'tvrdava',
    kratko: 'Utvrđeni grad na Neretvi',
    povijest:
      'Srednjovjekovni utvrđeni grad na strmoj padini iznad Neretve. Od 1471. pod osmanskom je vlašću, kada nastaju džamija, sahat-kula, hamam i kamene kuće. Grad je teško stradao u ratu i obnavlja se kao jedinstvena povijesna cjelina.',
    savjet: 'Popnite se do kule Gavrankapetanovice zbog pogleda na dolinu.',
  },
  {
    id: 10,
    naziv: 'Kravice',
    mjesto: 'Ljubuški',
    lat: 43.1567,
    lng: 17.6083,
    ikona: 'slap',
    kratko: 'Slapovi na rijeci Trebižat',
    povijest:
      'Prirodna baština Hercegovine: niz slapova na rijeci Trebižat visokih oko 25 metara, raspoređenih u širokom amfiteatru sedrenih stijena. Ljeti je popularno kupalište, a izvan sezone jedno od najljepših mirnih mjesta u regiji.',
    savjet: 'Dođite ujutro, prije autobusa s turistima.',
  },
  // ---- Lokaliteti uz glavne pravce (za planer putovanja) ----
  {
    id: 11,
    naziv: 'Stara ćuprija u Konjicu',
    mjesto: 'Konjic',
    lat: 43.6535,
    lng: 17.9617,
    ikona: 'most',
    kratko: 'Osmanski kameni most na Neretvi',
    povijest:
      'Kameni most sa šest lukova preko Neretve izgrađen je krajem 17. stoljeća. Srušen je u ožujku 1945., u povlačenju njemačke vojske, a obnovljen je u izvornom obliku i ponovno otvoren 2009. godine.',
    savjet: 'U Konjicu probajte domaće drvorezbarstvo, zanat po kojem je grad poznat.',
  },
  {
    id: 12,
    naziv: 'Titov bunker (ARK D-0)',
    mjesto: 'Konjic',
    lat: 43.646,
    lng: 17.993,
    ikona: 'bunker',
    kratko: 'Tajno atomsko sklonište iz Hladnog rata',
    povijest:
      'Atomsko sklonište za državni vrh Jugoslavije gradilo se u tajnosti od 1950-ih do kraja 1970-ih ispod brda kod Konjica. Danas je otvoreno za posjetitelje i služi kao prostor bijenala suvremene umjetnosti.',
    savjet: 'Obilazak je moguć samo uz najavu, pa termin rezervirajte unaprijed.',
  },
  {
    id: 13,
    naziv: 'Most na Neretvi, Jablanica',
    mjesto: 'Jablanica',
    lat: 43.6604,
    lng: 17.758,
    ikona: 'spomenik',
    kratko: 'Spomen na Bitku na Neretvi 1943.',
    povijest:
      'Srušeni željeznički most podsjeća na Bitku na Neretvi iz veljače i ožujka 1943., jednu od najpoznatijih bitaka Drugog svjetskog rata u Jugoslaviji. Uz most je Muzej bitke na Neretvi.',
    savjet: 'Jablanica je poznata po janjetini s ražnja uz magistralu.',
  },
  {
    id: 14,
    naziv: 'Mogorjelo',
    mjesto: 'Čapljina',
    lat: 43.1072,
    lng: 17.6837,
    ikona: 'rimski',
    kratko: 'Ostaci rimskog imanja',
    povijest:
      'Arheološki lokalitet s ostacima rimskog utvrđenog gospodarskog imanja iz kasne antike, s bedemima, kulama i prostorijama za proizvodnju ulja i vina. Jedan je od najvažnijih rimskih lokaliteta u BiH.',
    savjet: 'Spojite s posjetom Počitelju koji je udaljen svega nekoliko kilometara.',
  },
  {
    id: 15,
    naziv: 'Park prirode Hutovo blato',
    mjesto: 'Čapljina',
    lat: 43.05,
    lng: 17.78,
    ikona: 'priroda',
    kratko: 'Močvarno stanište ptica',
    povijest:
      'Park prirode u donjem toku Neretve s jezerima, močvarama i tršćacima. Važno je odmorište i zimovalište brojnih vrsta ptica selica i jedno od najvrjednijih močvarnih područja u regiji.',
    savjet: 'Vožnja čamcem kroz trstiku najbolja je u proljeće i jesen.',
  },
  {
    id: 16,
    naziv: 'Arslanagića most',
    mjesto: 'Trebinje',
    lat: 42.7258,
    lng: 18.3517,
    ikona: 'most',
    kratko: 'Osmanski most preseljen kamen po kamen',
    povijest:
      'Kameni most preko Trebišnjice podignut je 1574., a dao ga je izgraditi Mehmed-paša Sokolović. Zbog izgradnje hidroelektrane i akumulacije premješten je na današnje mjesto, kamen po kamen.',
    savjet: 'Najljepši je u sumrak kad je osvijetljen.',
  },
  {
    id: 17,
    naziv: 'Manastir Tvrdoš',
    mjesto: 'Trebinje',
    lat: 42.6969,
    lng: 18.3214,
    ikona: 'samostan',
    kratko: 'Pravoslavni manastir uz Trebišnjicu',
    povijest:
      'Manastir srednjovjekovnog podrijetla na obali Trebišnjice, više puta razaran i obnavljan. Poznat je i po manastirskom podrumu i vinogradarskoj tradiciji koju njeguje.',
    savjet: 'U manastirskom podrumu možete kušati lokalno vino.',
  },
  {
    id: 18,
    naziv: 'Franjevački samostan Široki Brijeg',
    mjesto: 'Široki Brijeg',
    lat: 43.3825,
    lng: 17.5948,
    ikona: 'samostan',
    kratko: 'Samostan i crkva iz 19. stoljeća',
    povijest:
      'Franjevački samostan osnovan sredinom 19. stoljeća bio je važno vjersko, kulturno i obrazovno središte zapadne Hercegovine, s jednom od prvih gimnazija u regiji.',
    savjet: 'Kombinirajte s posjetom Kravicama, udaljenim oko pola sata vožnje.',
  },
  {
    id: 19,
    naziv: 'Neum',
    mjesto: 'Neum',
    lat: 42.9233,
    lng: 17.6158,
    ikona: 'more',
    kratko: 'Jedini izlaz BiH na more',
    povijest:
      'Neum se nalazi na jedinom dijelu jadranske obale koji pripada Bosni i Hercegovini, dugom oko dvadesetak kilometara. Iz nekadašnjeg ribarskog mjesta razvio se u najveće bosanskohercegovačko ljetovalište.',
    savjet: 'Vidikovac iznad grada pruža pogled na Pelješac i otoke.',
  },
  {
    id: 20,
    naziv: 'Baščaršija',
    mjesto: 'Sarajevo',
    lat: 43.8597,
    lng: 18.4313,
    ikona: 'bazar',
    kratko: 'Stara sarajevska čaršija',
    povijest:
      'Stara čaršija nastala u 15. stoljeću, u vrijeme kada je Isa-beg Isaković utemeljio osmansko Sarajevo. Zanatske ulice, Sebilj i Gazi Husrev-begova džamija čine je srcem grada.',
    savjet: 'Ćevapi i bosanska kava su obavezni. Pogledajte ulicu kazandžija.',
  },
]

// Rute su u rute.json jer ih koristi i backend (zajednički izazovi skupina)
export const RUTE = RUTE_JSON as unknown as Ruta[]

export interface Grad {
  id: string
  naziv: string
  lat: number
  lng: number
}

// Gradovi za planer putovanja (koordinate središta, približno)
export const GRADOVI: Grad[] = [
  { id: 'sarajevo', naziv: 'Sarajevo', lat: 43.8563, lng: 18.4131 },
  { id: 'konjic', naziv: 'Konjic', lat: 43.6514, lng: 17.9611 },
  { id: 'jablanica', naziv: 'Jablanica', lat: 43.6603, lng: 17.7586 },
  { id: 'mostar', naziv: 'Mostar', lat: 43.3438, lng: 17.8078 },
  { id: 'siroki', naziv: 'Široki Brijeg', lat: 43.3822, lng: 17.5939 },
  { id: 'ljubuski', naziv: 'Ljubuški', lat: 43.1969, lng: 17.545 },
  { id: 'capljina', naziv: 'Čapljina', lat: 43.1217, lng: 17.6844 },
  { id: 'stolac', naziv: 'Stolac', lat: 43.0844, lng: 17.9592 },
  { id: 'neum', naziv: 'Neum', lat: 42.9233, lng: 17.6158 },
  { id: 'trebinje', naziv: 'Trebinje', lat: 42.7115, lng: 18.3436 },
]

export const CILJ = 5 // koliko lokaliteta treba posjetiti za pečat regije

export const lokalitet = (id: number) => LOKALITETI.find((l) => l.id === id)!
