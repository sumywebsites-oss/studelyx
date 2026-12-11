import type { SheetText } from './cheatSheets'

export type AtlasContinent = 'europe' | 'asia' | 'africa' | 'northAmerica' | 'southAmerica' | 'oceania'
export interface AtlasCountry { code: string; continent: AtlasContinent; capital: SheetText }
const t = (uk: string, ru: string, en: string): SheetText => ({ uk, ru, en })
const c = (code: string, continent: AtlasContinent, uk: string, ru: string, en: string): AtlasCountry =>
  ({ code, continent, capital: t(uk, ru, en) })

export const atlasContinents: Record<AtlasContinent, SheetText> = {
  europe: t('Європа', 'Европа', 'Europe'), asia: t('Азія', 'Азия', 'Asia'),
  africa: t('Африка', 'Африка', 'Africa'), northAmerica: t('Північна Америка', 'Северная Америка', 'North America'),
  southAmerica: t('Південна Америка', 'Южная Америка', 'South America'), oceania: t('Океанія', 'Океания', 'Oceania'),
}

// A deliberately compact first offline atlas. Country names are localized by
// Intl.DisplayNames from ISO codes; capitals are stored because Intl has no
// standard capital-name database.
export const atlasCountries: AtlasCountry[] = [
  c('UA', 'europe', 'Київ', 'Киев', 'Kyiv'), c('PL', 'europe', 'Варшава', 'Варшава', 'Warsaw'),
  c('DE', 'europe', 'Берлін', 'Берлин', 'Berlin'), c('FR', 'europe', 'Париж', 'Париж', 'Paris'),
  c('IT', 'europe', 'Рим', 'Рим', 'Rome'), c('ES', 'europe', 'Мадрид', 'Мадрид', 'Madrid'),
  c('PT', 'europe', 'Лісабон', 'Лиссабон', 'Lisbon'), c('GB', 'europe', 'Лондон', 'Лондон', 'London'),
  c('IE', 'europe', 'Дублін', 'Дублин', 'Dublin'), c('NL', 'europe', 'Амстердам', 'Амстердам', 'Amsterdam'),
  c('BE', 'europe', 'Брюссель', 'Брюссель', 'Brussels'), c('CH', 'europe', 'Берн', 'Берн', 'Bern'),
  c('AT', 'europe', 'Відень', 'Вена', 'Vienna'), c('CZ', 'europe', 'Прага', 'Прага', 'Prague'),
  c('SK', 'europe', 'Братислава', 'Братислава', 'Bratislava'), c('HU', 'europe', 'Будапешт', 'Будапешт', 'Budapest'),
  c('RO', 'europe', 'Бухарест', 'Бухарест', 'Bucharest'), c('MD', 'europe', 'Кишинів', 'Кишинёв', 'Chișinău'),
  c('LT', 'europe', 'Вільнюс', 'Вильнюс', 'Vilnius'), c('LV', 'europe', 'Рига', 'Рига', 'Riga'),
  c('EE', 'europe', 'Таллінн', 'Таллин', 'Tallinn'), c('FI', 'europe', 'Гельсінкі', 'Хельсинки', 'Helsinki'),
  c('SE', 'europe', 'Стокгольм', 'Стокгольм', 'Stockholm'), c('NO', 'europe', 'Осло', 'Осло', 'Oslo'),
  c('DK', 'europe', 'Копенгаген', 'Копенгаген', 'Copenhagen'), c('IS', 'europe', 'Рейк’явік', 'Рейкьявик', 'Reykjavík'),
  c('GR', 'europe', 'Афіни', 'Афины', 'Athens'), c('BG', 'europe', 'Софія', 'София', 'Sofia'),
  c('HR', 'europe', 'Загреб', 'Загреб', 'Zagreb'), c('RS', 'europe', 'Белград', 'Белград', 'Belgrade'),
  c('TR', 'asia', 'Анкара', 'Анкара', 'Ankara'), c('GE', 'asia', 'Тбілісі', 'Тбилиси', 'Tbilisi'),
  c('AM', 'asia', 'Єреван', 'Ереван', 'Yerevan'), c('AZ', 'asia', 'Баку', 'Баку', 'Baku'),
  c('KZ', 'asia', 'Астана', 'Астана', 'Astana'), c('CN', 'asia', 'Пекін', 'Пекин', 'Beijing'),
  c('JP', 'asia', 'Токіо', 'Токио', 'Tokyo'), c('KR', 'asia', 'Сеул', 'Сеул', 'Seoul'),
  c('IN', 'asia', 'Нью-Делі', 'Нью-Дели', 'New Delhi'), c('PK', 'asia', 'Ісламабад', 'Исламабад', 'Islamabad'),
  c('BD', 'asia', 'Дакка', 'Дакка', 'Dhaka'), c('MN', 'asia', 'Улан-Батор', 'Улан-Батор', 'Ulaanbaatar'),
  c('NP', 'asia', 'Катманду', 'Катманду', 'Kathmandu'), c('TH', 'asia', 'Бангкок', 'Бангкок', 'Bangkok'),
  c('VN', 'asia', 'Ханой', 'Ханой', 'Hanoi'), c('PH', 'asia', 'Маніла', 'Манила', 'Manila'),
  c('SA', 'asia', 'Ер-Ріяд', 'Эр-Рияд', 'Riyadh'), c('AE', 'asia', 'Абу-Дабі', 'Абу-Даби', 'Abu Dhabi'),
  c('EG', 'africa', 'Каїр', 'Каир', 'Cairo'), c('MA', 'africa', 'Рабат', 'Рабат', 'Rabat'),
  c('DZ', 'africa', 'Алжир', 'Алжир', 'Algiers'), c('TN', 'africa', 'Туніс', 'Тунис', 'Tunis'),
  c('NG', 'africa', 'Абуджа', 'Абуджа', 'Abuja'), c('GH', 'africa', 'Аккра', 'Аккра', 'Accra'),
  c('KE', 'africa', 'Найробі', 'Найроби', 'Nairobi'), c('ET', 'africa', 'Аддис-Абеба', 'Аддис-Абеба', 'Addis Ababa'),
  c('TZ', 'africa', 'Додома', 'Додома', 'Dodoma'), c('UG', 'africa', 'Кампала', 'Кампала', 'Kampala'),
  c('SN', 'africa', 'Дакар', 'Дакар', 'Dakar'), c('MG', 'africa', 'Антананаріву', 'Антананариву', 'Antananarivo'),
  c('CA', 'northAmerica', 'Оттава', 'Оттава', 'Ottawa'), c('US', 'northAmerica', 'Вашингтон', 'Вашингтон', 'Washington, D.C.'),
  c('MX', 'northAmerica', 'Мехіко', 'Мехико', 'Mexico City'), c('CU', 'northAmerica', 'Гавана', 'Гавана', 'Havana'),
  c('JM', 'northAmerica', 'Кінгстон', 'Кингстон', 'Kingston'), c('PA', 'northAmerica', 'Панама', 'Панама', 'Panama City'),
  c('CR', 'northAmerica', 'Сан-Хосе', 'Сан-Хосе', 'San José'), c('GT', 'northAmerica', 'Гватемала', 'Гватемала', 'Guatemala City'),
  c('BR', 'southAmerica', 'Бразиліа', 'Бразилиа', 'Brasília'), c('AR', 'southAmerica', 'Буенос-Айрес', 'Буэнос-Айрес', 'Buenos Aires'),
  c('CL', 'southAmerica', 'Сантьяго', 'Сантьяго', 'Santiago'), c('PE', 'southAmerica', 'Ліма', 'Лима', 'Lima'),
  c('CO', 'southAmerica', 'Богота', 'Богота', 'Bogotá'), c('VE', 'southAmerica', 'Каракас', 'Каракас', 'Caracas'),
  c('EC', 'southAmerica', 'Кіто', 'Кито', 'Quito'), c('PY', 'southAmerica', 'Асунсьйон', 'Асунсьон', 'Asunción'),
  c('UY', 'southAmerica', 'Монтевідео', 'Монтевидео', 'Montevideo'),
  c('AU', 'oceania', 'Канберра', 'Канберра', 'Canberra'), c('NZ', 'oceania', 'Веллінгтон', 'Веллингтон', 'Wellington'),
  c('PG', 'oceania', 'Порт-Морсбі', 'Порт-Морсби', 'Port Moresby'), c('FJ', 'oceania', 'Сува', 'Сува', 'Suva'),
  c('WS', 'oceania', 'Апіа', 'Апиа', 'Apia'),
]

export const atlasFlag = (code: string) => String.fromCodePoint(...code.toUpperCase().split('').map((letter) => 127397 + letter.charCodeAt(0)))
