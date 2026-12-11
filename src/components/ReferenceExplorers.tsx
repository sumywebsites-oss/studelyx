import { useEffect, useState } from 'react'
import { Clock3, ExternalLink, ImageOff, RefreshCw } from 'lucide-react'
import type { Language } from '../types'
import { sheetText, type SheetText } from '../data/cheatSheets'
import { currencyNotes, type CurrencyNote } from '../data/referenceExplorers'
import { atlasCapitalZones, atlasCities, formatAtlasTime, nextAtlasOffsetChange, signedHours } from '../data/atlasTimeZones'
import { convertReferenceNumber, numberBases, type NumberBase } from '../services/referenceNumbers'
import './ReferenceExplorers.css'

const t = (language: Language, uk: string, ru: string, en: string) => sheetText(language, { uk, ru, en })

export function NumberSystemsExplorer({ language }: { language: Language }) {
  const [base, setBase] = useState<NumberBase>(10)
  const [input, setInput] = useState('42')
  const result = convertReferenceNumber(input, base)
  const names = {
    2: t(language, 'Двійкова', 'Двоичная', 'Binary'), 8: t(language, 'Вісімкова', 'Восьмеричная', 'Octal'),
    10: t(language, 'Десяткова', 'Десятичная', 'Decimal'), 16: t(language, 'Шістнадцяткова', 'Шестнадцатеричная', 'Hexadecimal'),
  }
  const error = result.ok ? '' : result.error === 'empty' ? t(language, 'Введи ціле невід’ємне число.', 'Введи целое неотрицательное число.', 'Enter a non-negative whole number.')
    : result.error === 'length' ? t(language, 'Не більше 64 цифр.', 'Не более 64 цифр.', 'Use at most 64 digits.')
      : t(language, `У цій системі дозволено: ${base === 16 ? '0–9, A–F' : `0–${base - 1}`}. Без дробів і префіксів.`, `В этой системе разрешены: ${base === 16 ? '0–9, A–F' : `0–${base - 1}`}. Без дробей и префиксов.`, `Allowed digits: ${base === 16 ? '0–9, A–F' : `0–${base - 1}`}. No fractions or prefixes.`)
  return <section className="reference-explorer number-explorer">
    <div className="reference-panel number-inputs">
      <label>{t(language, 'Система вхідного числа', 'Система исходного числа', 'Input base')}<select value={base} onChange={event => setBase(Number(event.target.value) as NumberBase)}>{numberBases.map(radix => <option key={radix} value={radix}>{names[radix]} · {radix}</option>)}</select></label>
      <label>{t(language, 'Число', 'Число', 'Number')}<input value={input} onChange={event => setInput(event.target.value)} maxLength={256} autoComplete="off" spellCheck={false} autoCapitalize="characters" aria-invalid={!result.ok} aria-describedby="reference-number-help" /></label>
    </div>
    <p id="reference-number-help" className={'reference-note' + (!result.ok ? ' reference-error' : '')}>{error || t(language, 'Цілі невід’ємні числа, до 64 цифр. A–F означають значення 10–15.', 'Целые неотрицательные числа, до 64 цифр. A–F обозначают значения 10–15.', 'Non-negative integers, up to 64 digits. A–F represent values 10–15.')}</p>
    <div className="reference-switch" role="group" aria-label={t(language, 'Приклади', 'Примеры', 'Examples')}>{['10', '42', '255'].map(example => <button type="button" key={example} onClick={() => { setBase(10); setInput(example) }}>{example}<sub>10</sub></button>)}</div>
    {result.ok && <div className="number-results" aria-live="polite">
      {numberBases.map(radix => <article className="reference-panel" key={radix}><small className="reference-eyebrow">{names[radix]} · {radix}</small><output data-base={radix}>{result.values[radix]}</output></article>)}
      <details className="reference-panel number-explanation" open><summary>{t(language, 'Як це обчислюється', 'Как это вычисляется', 'How it is calculated')}</summary>
        <p>{t(language, 'Кожна цифра множиться на основу в степені своєї позиції. Справа позиція 0. Потім додаємо результати.', 'Каждая цифра умножается на основание в степени своей позиции. Справа позиция 0. Затем складываем результаты.', 'Multiply each digit by the base raised to its position. The rightmost position is 0. Add the results.')}</p>
        <div className="number-place-values" tabIndex={0} role="region" aria-label={t(language, 'Розряди числа', 'Разряды числа', 'Place values')}>
          {result.terms.map((term, index) => <span key={index}>{term.digit} × {base}<sup>{term.power}</sup> = {term.value}</span>)}
        </div><p className="number-total">Σ = {result.value.toString()}<sub>10</sub></p>
      </details>
    </div>}
    <p className="reference-note">{t(language, 'Приклад: 8 біт без знака дають 256 комбінацій, від 0 до 255. 11111111₂ = FF₁₆ = 255₁₀.', 'Пример: 8 бит без знака дают 256 комбинаций, от 0 до 255. 11111111₂ = FF₁₆ = 255₁₀.', 'Example: 8 unsigned bits give 256 combinations, from 0 to 255. 11111111₂ = FF₁₆ = 255₁₀.')}</p>
  </section>
}

function BanknoteImage({ note, side, language }: { note: CurrencyNote; side: 'front' | 'back'; language: Language }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (status !== 'loading') return
    const timer = window.setTimeout(() => setStatus('error'), 12000)
    return () => window.clearTimeout(timer)
  }, [status, attempt])
  const sideName = t(language, side === 'front' ? 'Лицьова сторона' : 'Зворотна сторона', side === 'front' ? 'Лицевая сторона' : 'Обратная сторона', side === 'front' ? 'Front' : 'Back')
  return <figure className="banknote-figure" aria-busy={status === 'loading'}>
    {status !== 'error' && <img key={attempt} src={note.images[side]} alt={`${note.denomination} ${note.currency} · ${sideName} · ${sheetText(language, note[side])}`} referrerPolicy="no-referrer" draggable={false} onLoad={() => setStatus('ready')} onError={() => setStatus('error')} />}
    {status === 'loading' && <p role="status">{t(language, 'Завантаження з офіційного джерела…', 'Загрузка из официального источника…', 'Loading from the official source…')}</p>}
    {status === 'error' && <div className="banknote-unavailable" role="status"><ImageOff size={30} /><strong>{t(language, 'Зображення недоступне', 'Изображение недоступно', 'Image unavailable')}</strong><p>{t(language, 'Перевір інтернет або відкрий офіційне джерело нижче. Опис доступний і без зображення.', 'Проверь интернет или открой официальный источник ниже. Описание доступно и без изображения.', 'Check your connection or open the official source below. The description remains available.')}</p><button type="button" className="secondary-button" onClick={() => { setAttempt(value => value + 1); setStatus('loading') }}><RefreshCw size={15} />{t(language, 'Повторити', 'Повторить', 'Retry')}</button></div>}
    <figcaption>{sideName} · {t(language, 'Навчальний перегляд', 'Учебный просмотр', 'Educational view')}</figcaption>
  </figure>
}

export function CurrencyExplorer({ language }: { language: Language }) {
  const [currency, setCurrency] = useState<'UAH' | 'USD'>('UAH')
  const [selectedId, setSelectedId] = useState(currencyNotes[0].id)
  const [side, setSide] = useState<'front' | 'back'>('front')
  const notes = currencyNotes.filter(note => note.currency === currency)
  const selected = notes.find(note => note.id === selectedId) ?? notes[0]
  const frontLabel = t(language, 'Лицьова сторона', 'Лицевая сторона', 'Front')
  const backLabel = t(language, 'Зворотна сторона', 'Обратная сторона', 'Back')
  return <section className="reference-explorer currency-explorer">
    <div className="currency-toolbar">
      <label>{t(language, 'Валюта', 'Валюта', 'Currency')}<select value={currency} onChange={event => { setCurrency(event.target.value as 'UAH' | 'USD'); setSide('front') }}><option value="UAH">UAH · {sheetText(language, currencyNotes[0].currencyName)}</option><option value="USD">USD · {sheetText(language, currencyNotes[1].currencyName)}</option></select></label>
      <div className="reference-switch" role="group" aria-label={t(language, 'Номінал', 'Номинал', 'Denomination')}>{notes.map(note => <button key={note.id} type="button" aria-pressed={selected.id === note.id} onClick={() => { setSelectedId(note.id); setSide('front') }}>{note.denomination} {currency}</button>)}</div>
    </div>
    <div className="currency-heading"><div><small className="reference-eyebrow">{sheetText(language, selected.country)}</small><h3>{selected.denomination} {selected.currency}</h3><p>{sheetText(language, selected.design)}</p></div>
      <div className="reference-switch" role="group" aria-label={t(language, 'Сторона купюри', 'Сторона купюры', 'Banknote side')}><button type="button" aria-pressed={side === 'front'} onClick={() => setSide('front')}>{frontLabel}</button><button type="button" aria-pressed={side === 'back'} onClick={() => setSide('back')}>{backLabel}</button></div>
    </div>
    <BanknoteImage key={selected.id + side} note={selected} side={side} language={language} />
    <div className="currency-facts"><article className="reference-panel"><small className="reference-eyebrow">{frontLabel}</small><h4>{sheetText(language, selected.front)}</h4></article><article className="reference-panel"><small className="reference-eyebrow">{backLabel}</small><h4>{sheetText(language, selected.back)}</h4></article></div>
    <a className="reference-source" href={selected.source} target="_blank" rel="noopener noreferrer">{t(language, 'Джерело та докладний опис', 'Источник и подробное описание', 'Source & detailed description')} <ExternalLink size={14} /></a>
    <p className="reference-note">{t(language, 'Початковий каталог: 3 купюри. Зображення завантажуються із сайтів НБУ та U.S. Currency; потрібен інтернет. Дизайн і рік друку — різні речі. Це знайомство з валютами, не курс обміну й не перевірка справжності.', 'Начальный каталог: 3 купюры. Изображения загружаются с сайтов НБУ и U.S. Currency; нужен интернет. Дизайн и год печати — разные вещи. Это знакомство с валютами, не курс обмена и не проверка подлинности.', 'Starter collection: 3 banknotes. Images load from NBU and U.S. Currency; internet required. Design and printing year are different. This is a visual reference, not exchange rates or an authenticity check.')}</p>
  </section>
}

export function AtlasCapitalTime({ code, capital, language }: { code: string; capital: SheetText; language: Language }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer = 0
    const update = () => {
      window.clearTimeout(timer)
      if (document.hidden) return
      const current = new Date()
      setNow(current)
      timer = window.setTimeout(update, 60000 - current.getTime() % 60000)
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', update) }
  }, [])
  const zone = atlasCapitalZones[code]
  const value = formatAtlasTime(now, zone, language)
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const device = formatAtlasTime(now, deviceZone, language)
  const change = value && nextAtlasOffsetChange(now, zone, value.offset)
  const afterChange = change && formatAtlasTime(change.at, zone, language)
  const cities = atlasCities[code]
  const unavailable = t(language, 'Часовий пояс недоступний', 'Часовой пояс недоступен', 'Time zone unavailable')
  const comparison = (minutes: number) => minutes === 0
    ? t(language, 'Той самий час, що й у тебе', 'Такое же время, как у тебя', 'Same time as you')
    : signedHours(minutes) + ' ' + t(language, 'до твого часу', 'к твоему времени', 'from your time')
  const others = t(language, 'Час в інших містах', 'Время в других городах', 'Time in other cities')
  return <div className="reference-explorer atlas-capital-time">
    <div className="atlas-clock-pair">
      <section aria-label={t(language, 'Місцевий час у столиці', 'Местное время в столице', 'Local time in the capital')}>
        <div className="atlas-clock-title"><Clock3 size={16} />{t(language, 'Столиця', 'Столица', 'Capital')} · {sheetText(language, capital)}</div>
        <strong>{value?.time ?? '—'}</strong>
        {value && <><span>{value.day}</span><span>{zone} · {value.zone}</span><span className="atlas-clock-difference">{comparison(value.difference)}</span></>}
        {!value && <span>{unavailable}</span>}
      </section>
      {device && <div className="atlas-device-clock">
        <small>{t(language, 'У тебе', 'У тебя', 'Your time')}</small><time>{device.time}</time>
        <span>{device.day}</span><span>{deviceZone} · {device.zone}</span>
      </div>}
    </div>
    {afterChange && change && <p className="atlas-clock-change">{t(language, 'Наступне переведення годинника у столиці', 'Следующий перевод часов в столице', 'Next clock change in the capital')} · <time dateTime={change.at.toISOString()}>{afterChange.day}</time> · {value?.zone} → {afterChange.zone}</p>}
    {cities && <div className="atlas-cities">
      <p>{others}</p>
      <ul aria-label={others}>{cities.map(city => {
        const clock = formatAtlasTime(now, city.zone, language)
        return <li key={city.zone} data-zone={city.zone}>
          <div><b>{sheetText(language, city.name)}</b><span>{city.zone}</span>{clock && <span>{clock.day}</span>}</div>
          {clock ? <div className="atlas-city-clock"><time>{clock.time}</time><span>{clock.zone}</span><span>{comparison(clock.difference)}</span></div> : <span>{unavailable}</span>}
        </li>
      })}</ul>
    </div>}
    <p>{t(language, 'Час за даними пристрою', 'Время по данным устройства', 'Time from your device')} · <a href="https://www.iana.org/time-zones" target="_blank" rel="noopener noreferrer">IANA <ExternalLink size={11} /></a></p>
  </div>
}
