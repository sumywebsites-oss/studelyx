import { Capacitor } from '@capacitor/core'
import { AlertCircle, ArrowLeft, ArrowRight, Download, ExternalLink, Home, Link2, LoaderCircle, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type FormEvent, type HTMLAttributes, type RefAttributes } from 'react'
import { catalogSourceForUrl, type BookCatalogSource } from '../data/bookCatalogSources'
import { apiUrl } from '../services/api'
import { HOSTED_WEB } from '../services/hostedWeb'
import { downloadFromUrl } from '../services/nativeDownloads'
import { openStudelyxBrowser } from '../services/nativeBrowser'
import type { Language } from '../types'

function openNativeCatalog(url: string, ru: boolean) {
  void ru
  return openStudelyxBrowser(url)
}

type DesktopWebViewElement = HTMLElement & {
  getURL(): string
  canGoBack(): boolean
  canGoForward(): boolean
  goBack(): void
  goForward(): void
  loadURL(url: string): Promise<void>
  reload(): void
}

type DesktopWebViewProps = HTMLAttributes<DesktopWebViewElement> & RefAttributes<DesktopWebViewElement> & {
  src: string
  partition: string
}

const DesktopWebView = 'webview' as unknown as ComponentType<DesktopWebViewProps>

export function CatalogBrowser({ source, language, onClose, onUseLink }: {
  source: BookCatalogSource
  language: Language
  onClose: () => void
  onUseLink: (url: string, allowOffline: boolean) => void
}) {
  const ru = language === 'ru'
  const frameRef = useRef<HTMLIFrameElement>(null)
  const desktopViewRef = useRef<DesktopWebViewElement>(null)
  const [entries, setEntries] = useState([source.url])
  const [index, setIndex] = useState(0)
  const [address, setAddress] = useState(source.url)
  const [reloadKey, setReloadKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadTimedOut, setLoadTimedOut] = useState(false)
  const [externalUrl, setExternalUrl] = useState('')
  const [nativeOpen, setNativeOpen] = useState(false)
  const [nativeError, setNativeError] = useState('')
  const [desktopCanGoBack, setDesktopCanGoBack] = useState(false)
  const [desktopCanGoForward, setDesktopCanGoForward] = useState(false)
  const [pdfDownloadState, setPdfDownloadState] = useState<'idle' | 'starting' | 'added'>('idle')
  const [pdfDownloadError, setPdfDownloadError] = useState('')
  const currentUrl = entries[index]
  const native = Capacitor.isNativePlatform()
  const desktop = Boolean(window.studyFlowDesktop?.isDesktop)

  const visit = (value: string) => {
    try {
      const normalized = new URL(value.startsWith('http') ? value : `https://${value}`).href
      if (desktop) {
        setAddress(normalized)
        setExternalUrl('')
        setLoading(true)
        void desktopViewRef.current?.loadURL(normalized)
        return
      }
      if (!catalogSourceForUrl(normalized)) { setExternalUrl(normalized); return }
      setEntries((items) => [...items.slice(0, index + 1), normalized])
      setIndex((value) => value + 1)
      setAddress(normalized)
      setExternalUrl('')
      setLoadTimedOut(false)
      setLoading(true)
    } catch { /* Keep the current page when the address is invalid. */ }
  }

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || !event.data || typeof event.data !== 'object') return
      const message = event.data as { type?: string; url?: string }
      if (message.type === 'study8:catalog-ready') { setLoading(false); setLoadTimedOut(false); if (message.url) setAddress(message.url) }
      if (message.type === 'study8:catalog-navigate' && message.url) visit(message.url)
      if (message.type === 'study8:catalog-external' && message.url) setExternalUrl(message.url)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  })

  useEffect(() => {
    if (!desktop) return
    const view = desktopViewRef.current
    if (!view) return
    const updateNavigation = (event?: Event) => {
      const eventUrl = (event as Event & { url?: string } | undefined)?.url
      const url = eventUrl || view.getURL()
      if (/^https?:\/\//i.test(url)) setAddress(url)
      setDesktopCanGoBack(view.canGoBack())
      setDesktopCanGoForward(view.canGoForward())
    }
    const started = () => setLoading(true)
    const stopped = (event: Event) => { setLoading(false); updateNavigation(event) }
    view.addEventListener('did-start-loading', started)
    view.addEventListener('did-stop-loading', stopped)
    view.addEventListener('did-navigate', updateNavigation)
    view.addEventListener('did-navigate-in-page', updateNavigation)
    view.addEventListener('dom-ready', updateNavigation)
    return () => {
      view.removeEventListener('did-start-loading', started)
      view.removeEventListener('did-stop-loading', stopped)
      view.removeEventListener('did-navigate', updateNavigation)
      view.removeEventListener('did-navigate-in-page', updateNavigation)
      view.removeEventListener('dom-ready', updateNavigation)
    }
  }, [desktop])

  useEffect(() => {
    if (!native) return
    let disposed = false
    const setup = async () => {
      try {
        await openNativeCatalog(source.url, ru)
        if (!disposed) setNativeOpen(true)
      } catch (reason) {
        if (!disposed) setNativeError(reason instanceof Error ? reason.message : (ru ? 'Не удалось открыть браузер' : 'Не вдалося відкрити браузер'))
      }
    }
    void setup()
    return () => { disposed = true }
  }, [native, ru, source.url])

  useEffect(() => {
    if (!loading || desktop || native) return
    const timer = window.setTimeout(() => { setLoading(false); setLoadTimedOut(true) }, 15_000)
    return () => window.clearTimeout(timer)
  }, [currentUrl, desktop, loading, native, reloadKey])

  const move = (next: number) => {
    if (next < 0 || next >= entries.length) return
    setIndex(next); setAddress(entries[next]); setExternalUrl(''); setLoadTimedOut(false); setLoading(true)
  }
  const submitAddress = (event: FormEvent) => { event.preventDefault(); visit(address) }
  const resolvedSource = catalogSourceForUrl(desktop ? address : currentUrl) ?? source
  const currentIsPdf = isPdfUrl(desktop ? address : currentUrl)
  const proxiedPdfUrl = !desktop && currentIsPdf ? apiUrl(`/api/catalog/file?url=${encodeURIComponent(currentUrl)}`) : ''
  const pdfDownloadUrl = proxiedPdfUrl ? `${proxiedPdfUrl}${proxiedPdfUrl.includes('?') ? '&' : '?'}download=1` : ''
  const pdfDownloadTarget = desktop ? (currentIsPdf ? address : '') : pdfDownloadUrl
  const startPdfDownload = async () => {
    if (!pdfDownloadTarget || pdfDownloadState === 'starting') return
    setPdfDownloadState('starting'); setPdfDownloadError('')
    try { await downloadFromUrl(pdfDownloadTarget); setPdfDownloadState('added') }
    catch (reason) { setPdfDownloadState('idle'); setPdfDownloadError(reason instanceof Error ? reason.message : String(reason)) }
  }

  if (HOSTED_WEB) return <section className="catalog-browser catalog-native-browser">
    <h3>{source.name}</h3>
    <p>{ru ? 'На сайте нет локального сервера для встроенного просмотра каталогов. Открой источник в новой вкладке, скачай разрешённый PDF и добавь его через «PDF с устройства».' : language === 'uk' ? 'На сайті немає локального сервера для вбудованого перегляду каталогів. Відкрий джерело в новій вкладці, завантаж дозволений PDF і додай його через «PDF із пристрою».' : 'This website has no local catalogue proxy. Open the source in a new tab, download a permitted PDF and import it from your device.'}</p>
    <a className="primary-button" href={source.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={17}/>{ru ? 'Открыть источник' : language === 'uk' ? 'Відкрити джерело' : 'Open source website'}</a>
    <button className="secondary-button" onClick={onClose}>{ru ? 'Назад' : language === 'uk' ? 'Назад' : 'Back'}</button>
  </section>
  if (native) return <section className="catalog-browser catalog-native-browser">
    <header className="catalog-browser-title"><div className="catalog-browser-brand" style={{ '--catalog-accent': source.accent } as CSSProperties}><span><ShieldCheck size={16} /></span><div><strong>{source.name}</strong><small>{ru ? 'Полный браузер внутри Studelyx' : 'Повний браузер усередині Studelyx'}</small></div></div><button className="icon-button" onClick={onClose} aria-label={ru ? 'Закрыть браузер' : 'Закрити браузер'}><X size={18} /></button></header>
    <div className="catalog-native-state"><ShieldCheck size={34} /><h3>{nativeOpen ? (ru ? 'Каталог открыт поверх Studelyx' : 'Каталог відкрито поверх Studelyx') : (ru ? 'Каталог готов к открытию' : 'Каталог готовий до відкриття')}</h3><p>{ru ? 'Это полноценная версия сайта со стилями, поиском и загрузками. Вернись в Studelyx после выбора книги — последняя открытая ссылка сохранится здесь.' : 'Це повна версія сайту зі стилями, пошуком і завантаженнями. Повернися до Studelyx після вибору книжки — останнє відкрите посилання збережеться тут.'}</p><code>{address}</code>{nativeError && <small className="form-error">{nativeError}</small>}<div><button className="secondary-button" onClick={() => { setNativeError(''); void openNativeCatalog(address || source.url, ru).then(() => setNativeOpen(true)).catch((reason) => setNativeError(reason instanceof Error ? reason.message : String(reason))) }}><ExternalLink size={15} />{ru ? 'Открыть браузер' : 'Відкрити браузер'}</button><button className="primary-button" onClick={() => onUseLink(address || source.url, (catalogSourceForUrl(address)?.allowOffline ?? source.allowOffline))}><Link2 size={15} />{ru ? 'Использовать эту ссылку' : 'Використати це посилання'}</button></div></div>
  </section>

  return <section className="catalog-browser">
    <header className="catalog-browser-title"><div className="catalog-browser-brand" style={{ '--catalog-accent': source.accent } as CSSProperties}><span><ShieldCheck size={16} /></span><div><strong>{source.name}</strong><small>{desktop ? (ru ? 'Полный сайт внутри Studelyx' : 'Повний сайт усередині Studelyx') : (ru ? 'Защищённый просмотр в Studelyx' : 'Захищений перегляд у Studelyx')}</small></div></div><button className="icon-button" onClick={onClose} aria-label={ru ? 'Закрыть браузер' : 'Закрити браузер'}><X size={18} /></button></header>
    <div className="catalog-browser-toolbar">
      <div className="catalog-browser-nav"><button disabled={desktop ? !desktopCanGoBack : index === 0} onClick={() => desktop ? desktopViewRef.current?.goBack() : move(index - 1)} aria-label={ru ? 'Назад' : 'Назад'}><ArrowLeft size={16} /></button><button disabled={desktop ? !desktopCanGoForward : index >= entries.length - 1} onClick={() => desktop ? desktopViewRef.current?.goForward() : move(index + 1)} aria-label={ru ? 'Вперёд' : 'Уперед'}><ArrowRight size={16} /></button><button onClick={() => visit(source.url)} aria-label={ru ? 'Главная источника' : 'Головна джерела'}><Home size={15} /></button><button onClick={() => { setLoadTimedOut(false); setLoading(true); if (desktop) desktopViewRef.current?.reload(); else setReloadKey((value) => value + 1) }} aria-label={ru ? 'Обновить' : 'Оновити'}><RefreshCw size={15} /></button></div>
      <form onSubmit={submitAddress}><ShieldCheck size={14} /><input value={address} onChange={(event) => setAddress(event.target.value)} aria-label={ru ? 'Адрес страницы' : 'Адреса сторінки'} /><button>{ru ? 'Перейти' : 'Перейти'}</button></form>
      <a href={desktop ? address : currentUrl} target="_blank" rel="noreferrer" aria-label={ru ? 'Открыть оригинал' : 'Відкрити оригінал'}><ExternalLink size={16} /></a>
    </div>
    <div className="catalog-browser-notice"><ShieldCheck size={15} /><span>{desktop ? (ru ? 'Это полноценная страница источника. Загруженные файлы появятся во вкладке «Загрузки». Содержимое принадлежит сайту-источнику.' : 'Це повна сторінка джерела. Завантажені файли з’являться у вкладці «Завантаження». Вміст належить сайту-джерелу.') : (ru ? 'Reader-mode отключает сторонние скрипты и всплывающие окна. Содержимое принадлежит сайту-источнику.' : 'Reader-mode вимикає сторонні скрипти й спливні вікна. Вміст належить сайту-джерелу.')}</span></div>
    {externalUrl && <div className="catalog-external-warning"><span>{ru ? 'Эта ссылка ведёт за пределы выбранных учебных каталогов.' : 'Це посилання веде за межі обраних навчальних каталогів.'}</span><a className="secondary-button" href={externalUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} />{ru ? 'Открыть отдельно' : 'Відкрити окремо'}</a></div>}
    <div className="catalog-browser-viewport">
      {loading && <div className="catalog-browser-loading"><LoaderCircle className="spin" size={24} /><span>{ru ? 'Загружаем чистую версию страницы…' : 'Завантажуємо чисту версію сторінки…'}</span></div>}
      {loadTimedOut && <div className="catalog-browser-loading catalog-browser-load-error"><AlertCircle size={25} /><strong>{ru ? 'Локальный API мастерской не отвечает' : 'Локальний API майстерні не відповідає'}</strong><span>{ru ? 'Запустите Studelyx командой npm run dev и попробуйте снова.' : 'Запустіть Studelyx командою npm run dev і спробуйте ще раз.'}</span><button className="secondary-button" onClick={() => { setLoadTimedOut(false); setLoading(true); setReloadKey((value) => value + 1) }}><RefreshCw size={15} />{ru ? 'Повторить' : 'Повторити'}</button></div>}
      {desktop ? <DesktopWebView ref={desktopViewRef} src={source.url} partition="persist:studyflow-catalog" /> : <iframe key={`${currentUrl}-${reloadKey}`} ref={frameRef} title={`${source.name} · Studelyx`} src={currentIsPdf ? proxiedPdfUrl : apiUrl(`/api/catalog/page?url=${encodeURIComponent(currentUrl)}`)} sandbox={currentIsPdf ? undefined : 'allow-scripts allow-forms allow-downloads'} referrerPolicy="no-referrer" onLoad={() => { setLoading(false); setLoadTimedOut(false) }} onError={() => { setLoading(false); setLoadTimedOut(true) }} />}
    </div>
    <footer><div><strong>{currentIsPdf ? (ru ? 'PDF готов к просмотру' : 'PDF готовий до перегляду') : (ru ? 'Нашли нужную книгу?' : 'Знайшли потрібну книжку?')}</strong><small>{pdfDownloadError || (currentIsPdf ? (pdfDownloadState === 'added' ? (ru ? 'PDF добавлен в раздел «Загрузки».' : 'PDF додано до розділу «Завантаження».') : (ru ? 'Скачайте файл или сразу добавьте его в библиотеку Studelyx.' : 'Завантажте файл або одразу додайте його до бібліотеки Studelyx.')) : resolvedSource.allowOffline ? (ru ? 'Откройте страницу книги или PDF и перенесите ссылку в форму добавления.' : 'Відкрийте сторінку книжки або PDF і перенесіть посилання до форми додавання.') : (ru ? 'Ссылка сохранится в библиотеке; возможность загрузки определяется условиями источника.' : 'Посилання збережеться в бібліотеці; можливість завантаження визначається умовами джерела.'))}</small></div><div className="catalog-browser-footer-actions">{pdfDownloadTarget && <button className="secondary-button" disabled={pdfDownloadState === 'starting'} onClick={() => void startPdfDownload()}>{pdfDownloadState === 'starting' ? <LoaderCircle className="spin" size={15} /> : <Download size={15} />}{pdfDownloadState === 'added' ? (ru ? 'В загрузках' : 'У завантаженнях') : (ru ? 'Скачать PDF' : 'Завантажити PDF')}</button>}<button className="primary-button" onClick={() => onUseLink(address || currentUrl, resolvedSource.allowOffline)}><Link2 size={15} />{resolvedSource.allowOffline ? (ru ? 'Добавить эту книгу' : 'Додати цю книжку') : (ru ? 'Сохранить ссылку' : 'Зберегти посилання')}</button></div></footer>
  </section>
}

function isPdfUrl(value: string) {
  try { return new URL(value).pathname.toLocaleLowerCase().endsWith('.pdf') }
  catch { return /\.pdf(?:$|[?#])/i.test(value) }
}
