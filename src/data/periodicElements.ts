// Atomic numbers, symbols and abridged weights: CIAAW, Abridged Standard
// Atomic Weights 2024, https://ciaaw.org/abridged-atomic-weights.htm.
// Central values are for school reference, not high-precision calculations.
// A missing weight means no standard atomic weight is assigned (not zero).
export interface PeriodicElement {
  number: number
  symbol: string
  uk: string
  ru: string
  en: string
  weight?: string
  period: number
  group?: number
  row: number
  column: number
  series: 'main' | 'transition' | 'lanthanides' | 'actinides'
}

const rows: [string, string, string, string, string?][] = [
  ['H', 'Гідроген', 'Водород', 'Hydrogen', '1.0080'],
  ['He', 'Гелій', 'Гелий', 'Helium', '4.0026'],
  ['Li', 'Літій', 'Литий', 'Lithium', '6.94'],
  ['Be', 'Берилій', 'Бериллий', 'Beryllium', '9.0122'],
  ['B', 'Бор', 'Бор', 'Boron', '10.81'],
  ['C', 'Карбон', 'Углерод', 'Carbon', '12.011'],
  ['N', 'Нітроген', 'Азот', 'Nitrogen', '14.007'],
  ['O', 'Оксиген', 'Кислород', 'Oxygen', '15.999'],
  ['F', 'Флуор', 'Фтор', 'Fluorine', '18.998'],
  ['Ne', 'Неон', 'Неон', 'Neon', '20.180'],
  ['Na', 'Натрій', 'Натрий', 'Sodium', '22.990'],
  ['Mg', 'Магній', 'Магний', 'Magnesium', '24.305'],
  ['Al', 'Алюміній', 'Алюминий', 'Aluminium', '26.982'],
  ['Si', 'Силіцій', 'Кремний', 'Silicon', '28.085'],
  ['P', 'Фосфор', 'Фосфор', 'Phosphorus', '30.974'],
  ['S', 'Сульфур', 'Сера', 'Sulfur', '32.06'],
  ['Cl', 'Хлор', 'Хлор', 'Chlorine', '35.45'],
  ['Ar', 'Аргон', 'Аргон', 'Argon', '39.95'],
  ['K', 'Калій', 'Калий', 'Potassium', '39.098'],
  ['Ca', 'Кальцій', 'Кальций', 'Calcium', '40.078'],
  ['Sc', 'Скандій', 'Скандий', 'Scandium', '44.956'],
  ['Ti', 'Титан', 'Титан', 'Titanium', '47.867'],
  ['V', 'Ванадій', 'Ванадий', 'Vanadium', '50.942'],
  ['Cr', 'Хром', 'Хром', 'Chromium', '51.996'],
  ['Mn', 'Манган', 'Марганец', 'Manganese', '54.938'],
  ['Fe', 'Ферум', 'Железо', 'Iron', '55.845'],
  ['Co', 'Кобальт', 'Кобальт', 'Cobalt', '58.933'],
  ['Ni', 'Нікель', 'Никель', 'Nickel', '58.693'],
  ['Cu', 'Купрум', 'Медь', 'Copper', '63.546'],
  ['Zn', 'Цинк', 'Цинк', 'Zinc', '65.38'],
  ['Ga', 'Галій', 'Галлий', 'Gallium', '69.723'],
  ['Ge', 'Германій', 'Германий', 'Germanium', '72.630'],
  ['As', 'Арсен', 'Мышьяк', 'Arsenic', '74.922'],
  ['Se', 'Селен', 'Селен', 'Selenium', '78.971'],
  ['Br', 'Бром', 'Бром', 'Bromine', '79.904'],
  ['Kr', 'Криптон', 'Криптон', 'Krypton', '83.798'],
  ['Rb', 'Рубідій', 'Рубидий', 'Rubidium', '85.468'],
  ['Sr', 'Стронцій', 'Стронций', 'Strontium', '87.62'],
  ['Y', 'Ітрій', 'Иттрий', 'Yttrium', '88.906'],
  ['Zr', 'Цирконій', 'Цирконий', 'Zirconium', '91.222'],
  ['Nb', 'Ніобій', 'Ниобий', 'Niobium', '92.906'],
  ['Mo', 'Молібден', 'Молибден', 'Molybdenum', '95.95'],
  ['Tc', 'Технецій', 'Технеций', 'Technetium'],
  ['Ru', 'Рутеній', 'Рутений', 'Ruthenium', '101.07'],
  ['Rh', 'Родій', 'Родий', 'Rhodium', '102.91'],
  ['Pd', 'Паладій', 'Палладий', 'Palladium', '106.42'],
  ['Ag', 'Аргентум', 'Серебро', 'Silver', '107.87'],
  ['Cd', 'Кадмій', 'Кадмий', 'Cadmium', '112.41'],
  ['In', 'Індій', 'Индий', 'Indium', '114.82'],
  ['Sn', 'Станум', 'Олово', 'Tin', '118.71'],
  ['Sb', 'Стибій', 'Сурьма', 'Antimony', '121.76'],
  ['Te', 'Телур', 'Теллур', 'Tellurium', '127.60'],
  ['I', 'Йод', 'Йод', 'Iodine', '126.90'],
  ['Xe', 'Ксенон', 'Ксенон', 'Xenon', '131.29'],
  ['Cs', 'Цезій', 'Цезий', 'Caesium', '132.91'],
  ['Ba', 'Барій', 'Барий', 'Barium', '137.33'],
  ['La', 'Лантан', 'Лантан', 'Lanthanum', '138.91'],
  ['Ce', 'Церій', 'Церий', 'Cerium', '140.12'],
  ['Pr', 'Празеодим', 'Празеодим', 'Praseodymium', '140.91'],
  ['Nd', 'Неодим', 'Неодим', 'Neodymium', '144.24'],
  ['Pm', 'Прометій', 'Прометий', 'Promethium'],
  ['Sm', 'Самарій', 'Самарий', 'Samarium', '150.36'],
  ['Eu', 'Європій', 'Европий', 'Europium', '151.96'],
  ['Gd', 'Гадоліній', 'Гадолиний', 'Gadolinium', '157.25'],
  ['Tb', 'Тербій', 'Тербий', 'Terbium', '158.93'],
  ['Dy', 'Диспрозій', 'Диспрозий', 'Dysprosium', '162.50'],
  ['Ho', 'Гольмій', 'Гольмий', 'Holmium', '164.93'],
  ['Er', 'Ербій', 'Эрбий', 'Erbium', '167.26'],
  ['Tm', 'Тулій', 'Тулий', 'Thulium', '168.93'],
  ['Yb', 'Ітербій', 'Иттербий', 'Ytterbium', '173.05'],
  ['Lu', 'Лютецій', 'Лютеций', 'Lutetium', '174.97'],
  ['Hf', 'Гафній', 'Гафний', 'Hafnium', '178.49'],
  ['Ta', 'Тантал', 'Тантал', 'Tantalum', '180.95'],
  ['W', 'Вольфрам', 'Вольфрам', 'Tungsten', '183.84'],
  ['Re', 'Реній', 'Рений', 'Rhenium', '186.21'],
  ['Os', 'Осмій', 'Осмий', 'Osmium', '190.23'],
  ['Ir', 'Іридій', 'Иридий', 'Iridium', '192.22'],
  ['Pt', 'Платина', 'Платина', 'Platinum', '195.08'],
  ['Au', 'Аурум', 'Золото', 'Gold', '196.97'],
  ['Hg', 'Меркурій', 'Ртуть', 'Mercury', '200.59'],
  ['Tl', 'Талій', 'Таллий', 'Thallium', '204.38'],
  ['Pb', 'Плюмбум', 'Свинец', 'Lead', '207.2'],
  ['Bi', 'Бісмут', 'Висмут', 'Bismuth', '208.98'],
  ['Po', 'Полоній', 'Полоний', 'Polonium'],
  ['At', 'Астат', 'Астат', 'Astatine'],
  ['Rn', 'Радон', 'Радон', 'Radon'],
  ['Fr', 'Францій', 'Франций', 'Francium'],
  ['Ra', 'Радій', 'Радий', 'Radium'],
  ['Ac', 'Актиній', 'Актиний', 'Actinium'],
  ['Th', 'Торій', 'Торий', 'Thorium', '232.04'],
  ['Pa', 'Протактиній', 'Протактиний', 'Protactinium', '231.04'],
  ['U', 'Уран', 'Уран', 'Uranium', '238.03'],
  ['Np', 'Нептуній', 'Нептуний', 'Neptunium'],
  ['Pu', 'Плутоній', 'Плутоний', 'Plutonium'],
  ['Am', 'Америцій', 'Америций', 'Americium'],
  ['Cm', 'Кюрій', 'Кюрий', 'Curium'],
  ['Bk', 'Берклій', 'Берклий', 'Berkelium'],
  ['Cf', 'Каліфорній', 'Калифорний', 'Californium'],
  ['Es', 'Ейнштейній', 'Эйнштейний', 'Einsteinium'],
  ['Fm', 'Фермій', 'Фермий', 'Fermium'],
  ['Md', 'Менделевій', 'Менделевий', 'Mendelevium'],
  ['No', 'Нобелій', 'Нобелий', 'Nobelium'],
  ['Lr', 'Лоуренсій', 'Лоуренсий', 'Lawrencium'],
  ['Rf', 'Резерфордій', 'Резерфордий', 'Rutherfordium'],
  ['Db', 'Дубній', 'Дубний', 'Dubnium'],
  ['Sg', 'Сиборгій', 'Сиборгий', 'Seaborgium'],
  ['Bh', 'Борій', 'Борий', 'Bohrium'],
  ['Hs', 'Гасій', 'Хассий', 'Hassium'],
  ['Mt', 'Майтнерій', 'Мейтнерий', 'Meitnerium'],
  ['Ds', 'Дармштадтій', 'Дармштадтий', 'Darmstadtium'],
  ['Rg', 'Рентгеній', 'Рентгений', 'Roentgenium'],
  ['Cn', 'Коперницій', 'Коперниций', 'Copernicium'],
  ['Nh', 'Ніхоній', 'Нихоний', 'Nihonium'],
  ['Fl', 'Флеровій', 'Флеровий', 'Flerovium'],
  ['Mc', 'Московій', 'Московий', 'Moscovium'],
  ['Lv', 'Ліверморій', 'Ливерморий', 'Livermorium'],
  ['Ts', 'Теннессин', 'Теннессин', 'Tennessine'],
  ['Og', 'Оганесон', 'Оганесон', 'Oganesson'],
]

export const periodicElements: PeriodicElement[] = rows.map(([symbol, uk, ru, en, weight], index) => {
  const number = index + 1
  const period = [2, 10, 18, 36, 54, 86, 118].findIndex((end) => number <= end) + 1
  const lanthanide = number >= 57 && number <= 71
  const actinide = number >= 89 && number <= 103
  let group: number | undefined
  if (lanthanide || actinide) group = undefined
  else if (period === 1) group = number === 1 ? 1 : 18
  else {
    const position = number - [0, 2, 10, 18, 36, 54, 86][period - 1]
    group = period <= 3 ? (position <= 2 ? position : position + 10)
      : period >= 6 && position > 2 ? position - 14 : position
  }
  return {
    number, symbol, uk, ru, en, weight, period, group,
    row: lanthanide ? 9 : actinide ? 10 : period,
    column: lanthanide ? number - 53 : actinide ? number - 85 : group!,
    series: lanthanide ? 'lanthanides' : actinide ? 'actinides'
      : group! >= 3 && group! <= 12 ? 'transition' : 'main',
  }
})

const commonNames: Record<string, string> = {
  H: 'водень', C: 'вуглець', N: 'азот', O: 'кисень', F: 'фтор',
  Si: 'кремній', S: 'сірка', Mn: 'марганець', Fe: 'залізо', Cu: 'мідь',
  As: 'миш’як мишяк', Ag: 'срібло', Sn: 'олово', Sb: 'сурма',
  Au: 'золото', Hg: 'ртуть', Pb: 'свинець',
}
export function findElements(query: string) {
  const q = query.trim().toLocaleLowerCase()
  if (!q) return periodicElements
  if (/^\d+$/.test(q)) return periodicElements.filter((element) => element.number === Number(q))
  const symbolMatch = periodicElements.find((element) => element.symbol.toLocaleLowerCase() === q)
  if (symbolMatch) return [symbolMatch]
  return periodicElements.filter((element) =>
    [element.symbol, element.uk, element.ru, element.en, commonNames[element.symbol] ?? '']
      .some((value) => value.toLocaleLowerCase().includes(q)))
}
