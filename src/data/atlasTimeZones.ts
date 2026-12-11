import type { SheetText } from './cheatSheets'

// Time at the stored capital, never a claim that a whole country has one zone.
// IANA identifiers use the browser/OS timezone database (including DST).
export const atlasCapitalZones: Record<string, string> = {
  UA: 'Europe/Kyiv', PL: 'Europe/Warsaw', DE: 'Europe/Berlin', FR: 'Europe/Paris', IT: 'Europe/Rome', ES: 'Europe/Madrid', PT: 'Europe/Lisbon', GB: 'Europe/London', IE: 'Europe/Dublin', NL: 'Europe/Amsterdam', BE: 'Europe/Brussels', CH: 'Europe/Zurich', AT: 'Europe/Vienna', CZ: 'Europe/Prague', SK: 'Europe/Bratislava', HU: 'Europe/Budapest', RO: 'Europe/Bucharest', MD: 'Europe/Chisinau', LT: 'Europe/Vilnius', LV: 'Europe/Riga', EE: 'Europe/Tallinn', FI: 'Europe/Helsinki', SE: 'Europe/Stockholm', NO: 'Europe/Oslo', DK: 'Europe/Copenhagen', IS: 'Atlantic/Reykjavik', GR: 'Europe/Athens', BG: 'Europe/Sofia', HR: 'Europe/Zagreb', RS: 'Europe/Belgrade',
  TR: 'Europe/Istanbul', GE: 'Asia/Tbilisi', AM: 'Asia/Yerevan', AZ: 'Asia/Baku', KZ: 'Asia/Almaty', CN: 'Asia/Shanghai', JP: 'Asia/Tokyo', KR: 'Asia/Seoul', IN: 'Asia/Kolkata', PK: 'Asia/Karachi', BD: 'Asia/Dhaka', MN: 'Asia/Ulaanbaatar', NP: 'Asia/Kathmandu', TH: 'Asia/Bangkok', VN: 'Asia/Ho_Chi_Minh', PH: 'Asia/Manila', SA: 'Asia/Riyadh', AE: 'Asia/Dubai',
  EG: 'Africa/Cairo', MA: 'Africa/Casablanca', DZ: 'Africa/Algiers', TN: 'Africa/Tunis', NG: 'Africa/Lagos', GH: 'Africa/Accra', KE: 'Africa/Nairobi', ET: 'Africa/Addis_Ababa', TZ: 'Africa/Dar_es_Salaam', UG: 'Africa/Kampala', SN: 'Africa/Dakar', MG: 'Indian/Antananarivo',
  CA: 'America/Toronto', US: 'America/New_York', MX: 'America/Mexico_City', CU: 'America/Havana', JM: 'America/Jamaica', PA: 'America/Panama', CR: 'America/Costa_Rica', GT: 'America/Guatemala', BR: 'America/Sao_Paulo', AR: 'America/Argentina/Buenos_Aires', CL: 'America/Santiago', PE: 'America/Lima', CO: 'America/Bogota', VE: 'America/Caracas', EC: 'America/Guayaquil', PY: 'America/Asuncion', UY: 'America/Montevideo', AU: 'Australia/Sydney', NZ: 'Pacific/Auckland', PG: 'Pacific/Port_Moresby', FJ: 'Pacific/Fiji', WS: 'Pacific/Apia',
}

interface AtlasCity { name: SheetText; zone: string }
const city = (zone: string, uk: string, ru: string, en: string): AtlasCity => ({ zone, name: { uk, ru, en } })

// Selected places, including islands and overseas regions where applicable.
// Zone identifiers: https://data.iana.org/time-zones/tzdb/zone1970.tab
export const atlasCities: Partial<Record<string, AtlasCity[]>> = {
  US: [
    city('America/New_York', 'Нью-Йорк', 'Нью-Йорк', 'New York'),
    city('America/Chicago', 'Чикаго', 'Чикаго', 'Chicago'),
    city('America/Denver', 'Денвер', 'Денвер', 'Denver'),
    city('America/Phoenix', 'Фінікс', 'Финикс', 'Phoenix'),
    city('America/Los_Angeles', 'Лос-Анджелес', 'Лос-Анджелес', 'Los Angeles'),
    city('America/Anchorage', 'Анкоридж', 'Анкоридж', 'Anchorage'),
    city('Pacific/Honolulu', 'Гонолулу', 'Гонолулу', 'Honolulu'),
  ],
  CA: [
    city('America/St_Johns', 'Сент-Джонс', 'Сент-Джонс', 'St. John’s'),
    city('America/Halifax', 'Галіфакс', 'Галифакс', 'Halifax'),
    city('America/Winnipeg', 'Вінніпег', 'Виннипег', 'Winnipeg'),
    city('America/Regina', 'Реджайна', 'Реджайна', 'Regina'),
    city('America/Edmonton', 'Едмонтон', 'Эдмонтон', 'Edmonton'),
    city('America/Vancouver', 'Ванкувер', 'Ванкувер', 'Vancouver'),
  ],
  AU: [
    city('Australia/Sydney', 'Сідней', 'Сидней', 'Sydney'),
    city('Australia/Brisbane', 'Брисбен', 'Брисбен', 'Brisbane'),
    city('Australia/Adelaide', 'Аделаїда', 'Аделаида', 'Adelaide'),
    city('Australia/Darwin', 'Дарвін', 'Дарвин', 'Darwin'),
    city('Australia/Perth', 'Перт', 'Перт', 'Perth'),
  ],
  MX: [
    city('America/Cancun', 'Канкун', 'Канкун', 'Cancún'),
    city('America/Monterrey', 'Монтеррей', 'Монтеррей', 'Monterrey'),
    city('America/Hermosillo', 'Ермосійо', 'Эрмосильо', 'Hermosillo'),
    city('America/Tijuana', 'Тіхуана', 'Тихуана', 'Tijuana'),
  ],
  BR: [
    city('America/Noronha', 'Фернанду-ді-Норонья', 'Фернанду-ди-Норонья', 'Fernando de Noronha'),
    city('America/Manaus', 'Манаус', 'Манаус', 'Manaus'),
    city('America/Rio_Branco', 'Ріу-Бранку', 'Риу-Бранку', 'Rio Branco'),
  ],
  CL: [city('America/Punta_Arenas', 'Пунта-Аренас', 'Пунта-Аренас', 'Punta Arenas'), city('Pacific/Easter', 'Ханга-Роа', 'Ханга-Роа', 'Hanga Roa')],
  EC: [city('Pacific/Galapagos', 'Пуерто-Айора', 'Пуэрто-Айора', 'Puerto Ayora')],
  ES: [city('Atlantic/Canary', 'Лас-Пальмас', 'Лас-Пальмас', 'Las Palmas')],
  PT: [city('Atlantic/Azores', 'Понта-Делгада', 'Понта-Делгада', 'Ponta Delgada')],
  FR: [city('America/Cayenne', 'Каєнна', 'Кайенна', 'Cayenne'), city('Indian/Reunion', 'Сен-Дені (Реюньйон)', 'Сен-Дени (Реюньон)', 'Saint-Denis (Réunion)')],
  DK: [city('Atlantic/Faroe', 'Торсгавн', 'Торсхавн', 'Tórshavn'), city('America/Nuuk', 'Нуук', 'Нуук', 'Nuuk')],
  NL: [city('America/Kralendijk', 'Кралендейк', 'Кралендейк', 'Kralendijk')],
  MN: [city('Asia/Hovd', 'Ховд', 'Ховд', 'Khovd')],
  NZ: [city('Pacific/Chatham', 'Вайтангі (Чатем)', 'Вайтанги (Чатем)', 'Waitangi (Chatham Islands)')],
  PG: [city('Pacific/Bougainville', 'Арава', 'Арава', 'Arawa')],
}

const offsets = new Map<string, Intl.DateTimeFormat>()
function offsetAt(date: Date, zone: string) {
  let formatter = offsets.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'longOffset' })
    offsets.set(zone, formatter)
  }
  const label = formatter.formatToParts(date).find(part => part.type === 'timeZoneName')?.value
  if (label === 'GMT') return 0
  const match = /^GMT([+-])(\d\d):(\d\d)/.exec(label ?? '')
  if (!match) throw RangeError('Unknown UTC offset')
  return (Number(match[2]) * 60 + Number(match[3])) * (match[1] === '-' ? -1 : 1)
}

export function signedHours(minutes: number) {
  const absolute = Math.abs(minutes)
  return (minutes < 0 ? '−' : '+') + String(Math.floor(absolute / 60)).padStart(2, '0') + ':' + String(absolute % 60).padStart(2, '0')
}

const clocks = new Map<string, { time: Intl.DateTimeFormat; day: Intl.DateTimeFormat }>()
export function formatAtlasTime(date: Date, timeZone: string | undefined, locale: string) {
  if (!timeZone || !Number.isFinite(date.getTime())) return null
  try {
    const key = locale + '/' + timeZone
    let clock = clocks.get(key)
    if (!clock) {
      clock = {
        time: new Intl.DateTimeFormat(locale, { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
        day: new Intl.DateTimeFormat(locale, { timeZone, day: 'numeric', month: 'long', year: 'numeric' }),
      }
      clocks.set(key, clock)
    }
    const offset = offsetAt(date, timeZone)
    return { time: clock.time.format(date), day: clock.day.format(date), zone: 'UTC' + signedHours(offset), offset, difference: offset + date.getTimezoneOffset() }
  } catch { return null }
}

type OffsetChange = { at: Date; offset: number }
const changes = new Map<string, { from: number; until: number; next: OffsetChange | null }>()
export function nextAtlasOffsetChange(date: Date, zone: string, currentOffset: number): OffsetChange | null {
  const minute = 60_000
  const week = 7 * 24 * 60
  const start = Math.floor(date.getTime() / minute)
  const cached = changes.get(zone)
  if (cached && start >= cached.from && start < cached.until) return cached.next

  // Look ahead one year in the device's tzdb, then locate the change to the minute.
  let next: OffsetChange | null = null
  let left = start
  for (let i = 1; i <= 53; i++) {
    let right = start + i * week
    if (offsetAt(new Date(right * minute), zone) !== currentOffset) {
      while (right - left > 1) {
        const middle = Math.floor((right + left) / 2)
        if (offsetAt(new Date(middle * minute), zone) === currentOffset) left = middle
        else right = middle
      }
      const at = new Date(right * minute)
      next = { at, offset: offsetAt(at, zone) }
      break
    }
    left = right
  }
  changes.set(zone, { from: start, until: next ? next.at.getTime() / minute : start + week, next })
  return next
}
