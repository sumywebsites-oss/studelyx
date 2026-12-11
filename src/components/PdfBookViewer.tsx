import HTMLFlipBook from "react-pageflip";
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Globe2,
  Maximize2,
  MonitorUp,
  RotateCcw,
  TextSelect,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
  Pencil,
  Highlighter,
} from "lucide-react";
import {PdfAnnotationLayer, PdfAnnotationToolbar, PdfAnnotationsContext, highlightPdfSelection, usePdfAnnotations} from './PdfAnnotations';
import type {PdfAnnotationTarget} from '../services/pdfAnnotationsModel';
import {PdfExportButton} from './PdfExportButton';
import {PdfPageNavigation} from './PdfPageNavigation';
import {
  GlobalWorkerOptions,
  TextLayer,
  getDocument,
  type PDFDocumentProxy,
  type PDFPageProxy,
} from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { pdfDocumentOptions } from '../services/pdfDocumentOptions';
import { useReaderZoom } from '../hooks/useReaderZoom';
import './PdfReaderZoom.css';
import './PdfReaderTheme.css';
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MutableRefObject,
} from "react";
import type { Language } from "../types";

GlobalWorkerOptions.workerSrc = pdfWorker;

type ReaderMode = "book" | "page" | "google";

interface FlipBookApi {
  pageFlip: () => {
    flip: (page: number, corner?: "top" | "bottom") => void;
    flipNext: (corner?: "top" | "bottom") => void;
    flipPrev: (corner?: "top" | "bottom") => void;
    update: () => void;
  } | undefined;
}

interface PdfBookViewerProps {
  requestContents?: boolean;
  onContentsOpened?: () => void;
  annotationTarget?: PdfAnnotationTarget;
  url: string;
  title: string;
  initialPage: number;
  pageCountHint: number;
  language: Language;
  googlePdfUrl?: string;
  reducedMotion?: boolean;
  isBookmarked?: boolean;
  onPageChange: (page: number) => void | Promise<void>;
  onDocumentReady?: (pageCount: number) => void | Promise<void>;
}

const RenderWindowContext = createContext({
  currentPage: 1,
  radius: 3,
  renderScale: 1,
});

export function PdfBookViewer({
  requestContents,
  onContentsOpened,
  annotationTarget,
  url,
  title,
  initialPage,
  pageCountHint,
  language,
  googlePdfUrl,
  reducedMotion = false,
  isBookmarked = false,
  onPageChange,
  onDocumentReady,
}: PdfBookViewerProps) {
  const [mode, setMode] = useState<ReaderMode>(() => {
    const preferred = readPreference<string>("study8-reader-mode", "book");
    return preferred === "page"
      ? "page"
      : preferred === "google"
        ? "google"
        : "book";
  });
  // The former Google Docs iframe could never read local IndexedDB/blob books.
  // Keep the familiar mode name for compatibility, but use Chromium's native
  // PDF surface. It works for both downloaded books and public remote files.
  const nativePdfMode = mode === "google";
  const nativePdfUrl = url || googlePdfUrl || "";
  const [soundOn, setSoundOn] = useState(() =>
    readPreference<boolean>("study8-reader-sound", true),
  );
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const annotations = usePdfAnnotations(annotationTarget, pdf?.fingerprints[0] ?? '', language);
  const [annotationsOpen, setAnnotationsOpen] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [currentPage, setCurrentPage] = useState(Math.max(1, initialPage));
  const [orientation, setOrientation] = useState<"portrait" | "landscape">(
    "landscape",
  );
  const [textSelectMode, setTextSelectMode] = useState(false);
  const [selectedText, setSelectedText] = useState("");
  const [selectionCopied, setSelectionCopied] = useState(false);
  const [panning, setPanning] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [pageRatio, setPageRatio] = useState(0.707);
  const [spreadDocument, setSpreadDocument] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const panRef = useRef({ active: false, x: 0, y: 0, left: 0, top: 0 });
  const { zoom, qualityZoom, surfaceRef, layerRef, setReaderZoom, changeZoom } = useReaderZoom(
    viewportRef, readPreference<number>('study8-reader-zoom', 1), `${url}:${mode}:${spreadDocument}`, Boolean(pdf) && !nativePdfMode, reducedMotion,
  );
  const flipBookRef = useRef<FlipBookApi | null>(null);
  const currentPageRef = useRef(currentPage);
  const requestedPageRef = useRef({url,page:initialPage});
  const onPageChangeRef = useRef(onPageChange);
  const onDocumentReadyRef = useRef(onDocumentReady);
  const soundOnRef = useRef(soundOn);
  const reducedMotionRef = useRef(reducedMotion);
  const audioContextRef = useRef<AudioContext | null>(null);
  const lastSoundAtRef = useRef(0);
  const pageCount = pdf?.numPages ?? Math.max(1, pageCountHint);
  useEffect(() => {
    const layer=layerRef.current;
    if (!pdf || mode!=='book' || spreadDocument || !layer) return;
    let frame=0,lastSize='';
    const resize=()=>{
      // Hidden textbook/notebook tabs must not reset PageFlip to a zero-size
      // layout. Coalesce measurements; retain the settled height as well.
      const width=layer.clientWidth,height=layer.clientHeight,size=`${width}:${height}`;
      if (!width || !height) {lastSize='';return;}
      if (size===lastSize) return;
      lastSize=size;cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>flipBookRef.current?.pageFlip()?.update());
    };
    const observer=new ResizeObserver(resize);observer.observe(layer);resize();
    return()=>{observer.disconnect();cancelAnimationFrame(frame)};
  }, [pdf,mode,spreadDocument,layerRef]);
  const copy =
    language === "ru"
      ? {
          book: "Книга",
          page: "Одна страница",
          google: "Google PDF",
          viewMode: "Режим просмотра",
          loading: "Подготавливаем интерактивную книгу",
          failed: "Не удалось открыть PDF",
          retry: "Попробовать снова",
          previous: "Предыдущая страница",
          next: "Следующая страница",
          soundOn: "Звук перелистывания включён",
          soundOff: "Звук перелистывания выключен",
          fullscreen: "На весь экран",
          selectText: "Выделение текста",
          selectHint: "Выделите текст на странице, чтобы скопировать его",
          pageWord: "Лист PDF",
        }
      : {
          book: "Книга",
          page: "Одна сторінка",
          google: "Google PDF",
          viewMode: "Режим перегляду",
          loading: "Готуємо інтерактивну книгу",
          failed: "Не вдалося відкрити PDF",
          retry: "Спробувати знову",
          previous: "Попередня сторінка",
          next: "Наступна сторінка",
          soundOn: "Звук перегортання ввімкнено",
          soundOff: "Звук перегортання вимкнено",
          fullscreen: "На весь екран",
          selectText: "Виділення тексту",
          selectHint: "Виділіть текст на сторінці, щоб скопіювати його",
          pageWord: "Аркуш PDF",
        };
  const zoomCopy =
    language === "ru"
      ? {
          zoom: "Масштаб",
          zoomIn: "Увеличить",
          zoomOut: "Уменьшить",
          reset: "Сбросить масштаб",
        }
      : {
          zoom: "Масштаб",
          zoomIn: "Збільшити",
          zoomOut: "Зменшити",
          reset: "Скинути масштаб",
        };

  useEffect(() => {
    onPageChangeRef.current = onPageChange;
  }, [onPageChange]);
  useEffect(() => {
    onDocumentReadyRef.current = onDocumentReady;
  }, [onDocumentReady]);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);
  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);
  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);
  useEffect(() => {
    let disposed = false;
    setPdf(null);
    setLoadError(false);
    setLoadProgress(0);
    const task = getDocument(pdfDocumentOptions(url));
    task.onProgress = ({
      loaded: bytesLoaded,
      total,
    }: {
      loaded: number;
      total: number;
    }) => {
      if (!disposed && total)
        setLoadProgress(Math.min(99, Math.round((bytesLoaded / total) * 100)));
    };
    void task.promise
      .then(async (document) => {
        if (disposed) {
          await task.destroy();
          return;
        }
        const firstPage = await document.getPage(1);
        if (disposed) return;
        const viewport = firstPage.getViewport({ scale: 1 });
        const ratio = viewport.width / viewport.height;
        setPageRatio(ratio);
        setSpreadDocument(ratio > 1.12);
        // Mount the book only after its real aspect ratio is known. PageFlip
        // captures these settings on mount; changing them later causes jumps.
        setPdf(document);
        setLoadProgress(100);
        await onDocumentReadyRef.current?.(document.numPages);
      })
      .catch(() => {
        if (!disposed) setLoadError(true);
      });
    return () => {
      disposed = true;
      void task.destroy();
    };
  }, [reloadToken, url]);

  useEffect(() => {
    const updateFullscreen = () =>
      setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  useEffect(
    () => () => {
      if (audioContextRef.current) void audioContextRef.current.close();
    },
    [],
  );

  useEffect(() => {
    if (!textSelectMode) {
      setSelectedText("");
      setSelectionCopied(false);
      return;
    }
    let frame = 0;
    const updateSelection = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const selection = window.getSelection();
        const range = selection?.rangeCount
          ? selection.getRangeAt(0)
          : undefined;
        const belongsToReader = Boolean(
          range && stageRef.current?.contains(range.commonAncestorContainer),
        );
        setSelectedText(
          belongsToReader && !selection?.isCollapsed
            ? (selection?.toString().trim() ?? "")
            : "",
        );
        setSelectionCopied(false);
      });
    };
    document.addEventListener("selectionchange", updateSelection);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", updateSelection);
    };
  }, [textSelectMode]);

  const commitPage = useCallback(
    (next: number) => {
      const safe = Math.max(1, Math.min(pageCount, next));
      if (safe === currentPageRef.current) return;
      currentPageRef.current = safe;
      setCurrentPage(safe);
      void onPageChangeRef.current(safe);
    },
    [pageCount],
  );

  const onFlip = useCallback(
    (event: { data: number }) => commitPage(Number(event.data) + 1),
    [commitPage],
  );
  const onFlipState = useCallback((event: { data: string }) => {
    if (
      event.data !== "flipping" ||
      reducedMotionRef.current ||
      !soundOnRef.current
    )
      return;
    const now = performance.now();
    if (now - lastSoundAtRef.current < 240) return;
    lastSoundAtRef.current = now;
    playPaperTurn(audioContextRef);
  }, []);

  const changeMode = (next: ReaderMode) => {
    if(next !== 'page') {annotations.setTool('read');setTextSelectMode(false);}
    setMode(next);
    localStorage.setItem("study8-reader-mode", next);
  };
  useEffect(()=>{if(requestContents)changeMode('page')},[requestContents]);
  const toggleTextSelection = () => {
    annotations.setTool('read');
    const next = !textSelectMode;
    if (next && mode === "book") changeMode("page");
    if (!next) window.getSelection()?.removeAllRanges();
    setSelectedText("");
    setSelectionCopied(false);
    setTextSelectMode(next);
  };
  const copySelectedText = async () => {
    if (!selectedText) return;
    try {
      await navigator.clipboard.writeText(selectedText);
      setSelectionCopied(true);
      window.setTimeout(() => setSelectionCopied(false), 1400);
    } catch {
      setSelectionCopied(false);
    }
  };
  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    localStorage.setItem("study8-reader-sound", String(next));
    if (next) playPaperTurn(audioContextRef);
  };
  const goToPage = useCallback(
    (next: number) => {
      const safe = Math.max(1, Math.min(pageCount, next));
      const flip = flipBookRef.current?.pageFlip();
      if (mode === "book" && !spreadDocument && flip)
        flip.flip(safe - 1, "top");
      else commitPage(safe);
    },
    [commitPage, mode, pageCount, spreadDocument],
  );

  useEffect(() => {
    if (requestedPageRef.current.url===url && requestedPageRef.current.page===initialPage) return;
    requestedPageRef.current={url,page:initialPage};
    if (initialPage !== currentPageRef.current && initialPage > 0) {
      goToPage(initialPage);
    }
  }, [initialPage, goToPage, url]);
  const previousPage = () => {
    const flip = flipBookRef.current?.pageFlip();
    if (mode === "book" && !spreadDocument && flip)
      flip.flipPrev("top");
    else goToPage(currentPage - 1);
  };
  const nextPage = () => {
    const flip = flipBookRef.current?.pageFlip();
    if (mode === "book" && !spreadDocument && flip)
      flip.flipNext("top");
    else goToPage(currentPage + 1);
  };

  useEffect(() => {
    const handleKeyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if(event.defaultPrevented || !stageRef.current?.getClientRects().length || document.querySelector('[role="dialog"]'))return;
      if (
        target?.matches("input, textarea, select") ||
        target?.isContentEditable
      )
        return;
      if (nativePdfMode) return;
      if(annotationTarget && annotations.ready && (event.ctrlKey||event.metaKey) && !event.altKey) {
        const undo=event.code==='KeyZ'&&!event.shiftKey;
        const redo=event.code==='KeyY'||(event.code==='KeyZ'&&event.shiftKey);
        if(undo||redo){
          event.preventDefault();
          if(!annotations.busy){if(undo&&annotations.canUndo)void annotations.undo();if(redo&&annotations.canRedo)void annotations.redo();}
          return;
        }
      }
      if(annotationTarget && annotationsOpen && !annotations.busy && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const toolByCode:Record<string,typeof annotations.tool>={KeyV:'read',KeyP:'pen',KeyH:'marker',KeyT:'text',KeyE:'eraser',Escape:'read'};
        const tool=toolByCode[event.code];
        if(tool){event.preventDefault();annotations.setTool(tool);if(tool==='marker')annotations.setColor('#facc15');if((tool==='pen'||tool==='text')&&annotations.color==='#facc15')annotations.setColor('#1d4ed8');setTextSelectMode(false);if(tool!=='read')changeMode('page');return;}
      }
      if ((event.ctrlKey || event.metaKey) && (event.key === "+" || event.key === "=")) {
        event.preventDefault();
        changeZoom(0.1);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "-") {
        event.preventDefault();
        changeZoom(-0.1);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "0") {
        event.preventDefault();
        setReaderZoom(1);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        previousPage();
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        nextPage();
      }
    };
    window.addEventListener("keydown", handleKeyboard);
    return () => window.removeEventListener("keydown", handleKeyboard);
  });

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const frame = requestAnimationFrame(() => {
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
    });
    return () => cancelAnimationFrame(frame);
  }, [mode]);

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await stageRef.current.requestFullscreen();
  };

  const bookHeight = Math.round(520 / Math.max(0.5, Math.min(1.1, pageRatio)));
  const pages = useMemo(
    () =>
      pdf
        ? Array.from({ length: pdf.numPages }, (_, index) => (
            <PdfBookPage
              key={index + 1}
              pdf={pdf}
              pageNumber={index + 1}
              pageCount={pdf.numPages}
              title={title}
            />
          ))
        : [],
    [pdf, title],
  );
  const showsBookSpread =
    mode === "book" &&
    !spreadDocument &&
    orientation === "landscape" &&
    currentPage > 1;
  const displayedPage = showsBookSpread ? currentPage - 1 : currentPage;
  const pageLabel = showsBookSpread
    ? `${displayedPage}–${currentPage}`
    : String(currentPage);
  const pageViewportStyle = {
    "--pdf-page-ratio": String(pageRatio),
  } as CSSProperties;

  return (
    <PdfAnnotationsContext.Provider value={annotationTarget ? annotations : undefined}><div
      className={`pdf-reader-shell reader-smooth-zoom mode-${mode} ${annotations.tool !== 'read' ? 'is-annotating' : ''} ${fullscreen ? "is-fullscreen" : ""} ${textSelectMode ? "text-selecting" : ""} ${zoom > 1 ? "is-zoomed" : ""} ${zoom < 1 ? "is-zoomed-out" : ""} ${panning ? "is-panning" : ""}`}
      ref={stageRef}
    >
      <div className="pdf-reader-topbar">
        <div
          className="reader-mode-switch"
          role="group"
          aria-label={copy.viewMode}
        >
          <button
            className={mode === "book" ? "active" : ""}
            onClick={() => changeMode("book")}
          >
            <BookOpen size={15} />
            {spreadDocument
              ? language === "ru"
                ? "Разворот"
                : "Розворот"
              : copy.book}
          </button>
          <button
            className={mode === "page" ? "active" : ""}
            onClick={() => changeMode("page")}
          >
            <MonitorUp size={15} />
            {copy.page}
          </button>
          <button
            className={mode === "google" ? "active" : ""}
            title={copy.google}
            onClick={() => changeMode("google")}
          >
            <Globe2 size={15} />
            {copy.google}
          </button>
        </div>
        <div className="reader-quick-actions">
          {annotationTarget && <button aria-label={language==='ru'?'Записи и рисунки':'Записи й малюнки'} title={language==='ru'?'Записи и рисунки':'Записи й малюнки'} aria-expanded={annotationsOpen} onClick={()=>{setAnnotationsOpen(value=>!value);if(!annotationsOpen)changeMode('page');else annotations.setTool('read')}}><Pencil size={17}/></button>}
          {!nativePdfMode && (
            <button
              className={textSelectMode ? "active" : ""}
              onClick={toggleTextSelection}
              title={copy.selectText}
              aria-label={copy.selectText}
            >
              <TextSelect size={17} />
            </button>
          )}
          {!nativePdfMode && (
            <button
              className={soundOn ? "active" : ""}
              onClick={toggleSound}
              title={soundOn ? copy.soundOn : copy.soundOff}
              aria-label={soundOn ? copy.soundOn : copy.soundOff}
            >
              {soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
          )}
          <button
            onClick={() => void toggleFullscreen()}
            title={copy.fullscreen}
            aria-label={copy.fullscreen}
          >
            <Maximize2 size={17} />
          </button>
        </div>
      </div>

      {pdf&&!nativePdfMode&&<PdfPageNavigation requestContents={requestContents} onContentsOpened={onContentsOpened} key={JSON.stringify(annotationTarget)+pdf.fingerprints[0]} pdf={pdf} target={annotationTarget} currentPage={displayedPage} language={language} onNavigate={next=>{changeMode('page');commitPage(next)}}/>}
      {annotationTarget && annotationsOpen && <><PdfAnnotationToolbar controller={annotations} onEdit={()=>{changeMode('page');setTextSelectMode(false);window.getSelection()?.removeAllRanges()}}/><PdfExportButton pdf={pdf} marks={annotations.marks} ready={annotations.ready&&!annotations.busy} title={title} ru={language==='ru'} identity={JSON.stringify(annotationTarget)}/></>}
      <div
        className="pdf-reader-viewport"
        ref={viewportRef}
        onMouseDownCapture={event=>{if(zoom!==1)event.stopPropagation()}}
        onMouseMoveCapture={event=>{if(zoom!==1)event.stopPropagation()}}
        onPointerDown={(event) => {
          if (
            nativePdfMode ||
            annotations.tool !== 'read' ||
            (event.currentTarget.scrollWidth <= event.currentTarget.clientWidth && event.currentTarget.scrollHeight <= event.currentTarget.clientHeight) ||
            textSelectMode ||
            event.pointerType !== "mouse" ||
            event.button !== 0 ||
            (event.target as HTMLElement).closest("button, input, select")
          )
            return;
          panRef.current = {
            active: true,
            x: event.clientX,
            y: event.clientY,
            left: event.currentTarget.scrollLeft,
            top: event.currentTarget.scrollTop,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          setPanning(true);
          event.preventDefault();
        }}
        onPointerMove={(event) => {
          const pan = panRef.current;
          if (!pan.active) return;
          event.currentTarget.scrollLeft = pan.left - (event.clientX - pan.x);
          event.currentTarget.scrollTop = pan.top - (event.clientY - pan.y);
        }}
        onPointerUp={(event) => {
          if (!panRef.current.active) return;
          panRef.current.active = false;
          if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId);
          setPanning(false);
        }}
        onPointerCancel={() => {
          panRef.current.active = false;
          setPanning(false);
        }}
        onDoubleClick={(event) => {
          if (
            !pdf ||
            annotations.tool !== 'read' ||
            textSelectMode ||
            (event.target as HTMLElement).closest("button, input, select")
          )
            return;
          setReaderZoom(zoom > 1 ? 1 : 1.5, {x:event.clientX,y:event.clientY}, true);
        }}
      >
        {isBookmarked && !nativePdfMode && (
          <div className="active-bookmark-ribbon">
            <Bookmark fill="currentColor" size={28} />
          </div>
        )}
        {!nativePdfMode && textSelectMode && (
          <div className="text-selection-hint">
            <TextSelect size={14} />
            {copy.selectHint}
          </div>
        )}
        {!nativePdfMode && textSelectMode && selectedText && (
          <div className="text-selection-actions" aria-live="polite">
            {annotationTarget && <button disabled={annotations.busy} onMouseDown={event=>event.preventDefault()} onClick={()=>{if(stageRef.current)highlightPdfSelection(stageRef.current,annotations)}}><Highlighter size={15}/>{language==='ru'?'Выделить маркером':'Виділити маркером'}</button>}
            <span>
              {selectedText.length} {language === "ru" ? "симв." : "симв."}
            </span>
            <button onClick={() => void copySelectedText()}>
              {selectionCopied ? <Check size={15} /> : <Copy size={15} />}
              {selectionCopied
                ? language === "ru"
                  ? "Скопировано"
                  : "Скопійовано"
                : language === "ru"
                  ? "Скопировать"
                  : "Скопіювати"}
            </button>
          </div>
        )}
        {nativePdfMode ? (
          <iframe
            className="google-pdf-viewer native-pdf-viewer"
            title={`${title} · PDF`}
            src={nativePdfUrl}
          />
        ) : loadError ? (
          <div className="interactive-reader-error">
            <BookOpen size={36} />
            <h3>{copy.failed}</h3>
            <button
              className="primary-button"
              onClick={() => setReloadToken((value) => value + 1)}
            >
              <RotateCcw size={16} />
              {copy.retry}
            </button>
          </div>
        ) : !pdf ? (
          <div className="reader-pdf-loading">
            <BookOpen size={32} />
            <strong>{copy.loading}</strong>
            <div className="boot-line">
              <span style={{ width: `${Math.max(8, loadProgress)}%` }} />
            </div>
            <small>{loadProgress || "…"}%</small>
          </div>
        ) : mode === "book" && !spreadDocument ? (
          <RenderWindowContext.Provider
            value={{
              currentPage,
              radius: qualityZoom >= 1.5 ? 1 : 2,
              renderScale: renderQualityScale(qualityZoom),
            }}
          >
            <div ref={surfaceRef} className="reader-zoom-surface"><div
              ref={layerRef}
              className="flipbook-viewport reader-zoom-layer"
            >
              <HTMLFlipBook
                ref={flipBookRef}
                className="study-flip-book"
                style={{}}
                startPage={Math.max(
                  0,
                  Math.min(pdf.numPages - 1, currentPage - 1),
                )}
                startZIndex={1}
                size="stretch"
                width={520}
                height={bookHeight}
                minWidth={260}
                maxWidth={700}
                minHeight={360}
                maxHeight={980}
                drawShadow={!reducedMotion}
                flippingTime={reducedMotion ? 180 : 720}
                usePortrait
                autoSize
                maxShadowOpacity={0.45}
                showCover
                mobileScrollSupport
                clickEventForward
                useMouseEvents
                swipeDistance={24}
                showPageCorners={!reducedMotion && zoom === 1}
                disableFlipByClick
                renderOnlyPageLengthChange
                onFlip={onFlip}
                onChangeState={onFlipState}
                onInit={(event) => {
                  flipBookRef.current?.pageFlip()?.update();
                  const modeValue = (
                    event.data as { mode?: "portrait" | "landscape" }
                  )?.mode;
                  if (modeValue) setOrientation(modeValue);
                }}
                onChangeOrientation={(event) =>
                  setOrientation(
                    event.data === "portrait" ? "portrait" : "landscape",
                  )
                }
              >
                {pages}
              </HTMLFlipBook>
            </div></div>
          </RenderWindowContext.Provider>
        ) : (
          <RenderWindowContext.Provider
            value={{ currentPage, radius: 0, renderScale: renderQualityScale(qualityZoom) }}
          >
            <div ref={surfaceRef} className="reader-zoom-surface"><div
              ref={layerRef}
              className={`single-page-viewport reader-zoom-layer${spreadDocument ? " spread-document" : ""}`}
              style={pageViewportStyle}
            >
              <PdfBookPage
                pdf={pdf}
                pageNumber={currentPage}
                pageCount={pdf.numPages}
                title={title}
              />
            </div></div>
          </RenderWindowContext.Provider>
        )}
        {!nativePdfMode && pdf && (
          <>
            <button
              className="flipbook-edge previous"
              onClick={previousPage}
              disabled={currentPage <= 1}
              aria-label={copy.previous}
            >
              <ChevronLeft size={28} />
            </button>
            <button
              className="flipbook-edge next"
              onClick={nextPage}
              disabled={currentPage >= pageCount}
              aria-label={copy.next}
            >
              <ChevronRight size={28} />
            </button>
          </>
        )}
      </div>

      {!nativePdfMode && (
        <div className="pdf-reader-toolbar">
          <button
            onClick={previousPage}
            disabled={currentPage <= 1}
            aria-label={copy.previous}
          >
            <ChevronLeft size={18} />
          </button>
          <label>
            <span>{copy.pageWord}</span>
            <input
              value={displayedPage}
              min="1"
              max={pageCount}
              type="number"
              onChange={(event) =>
                goToPage(Number(event.target.value) + (showsBookSpread ? 1 : 0))
              }
            />
            <small>
              {pageLabel !== String(displayedPage) &&
                `–${pageLabel.split("–")[1]} `}
              / {pageCount}
            </small>
          </label>
          <button
            onClick={nextPage}
            disabled={currentPage >= pageCount}
            aria-label={copy.next}
          >
            <ChevronRight size={18} />
          </button>
          <button
            onClick={() => changeZoom(-0.1)}
            disabled={!pdf || zoom <= 0.75}
            title={zoomCopy.zoomOut}
            aria-label={zoomCopy.zoomOut}
          >
            <ZoomOut size={17} />
          </button>
          <span
            className="reader-zoom-value"
            title={`${zoomCopy.zoom}: ${Math.round(zoom * 100)}%`}
          >
            {Math.round(zoom * 100)}%
          </span>
          <input
            className="reader-zoom-slider"
            type="range"
            min="75"
            max="300"
            step="1"
            value={Math.round(zoom * 100)}
            onChange={(event) => setReaderZoom(Number(event.target.value) / 100)}
            aria-label={zoomCopy.zoom}
          />
          <button
            onClick={() => changeZoom(0.1)}
            disabled={!pdf || zoom >= 3}
            title={zoomCopy.zoomIn}
            aria-label={zoomCopy.zoomIn}
          >
            <ZoomIn size={17} />
          </button>
          <button
            onClick={() => setReaderZoom(1)}
            disabled={!pdf || zoom === 1}
            title={zoomCopy.reset}
            aria-label={zoomCopy.reset}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      )}
    </div></PdfAnnotationsContext.Provider>
  );
}

interface PdfBookPageProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  pageCount: number;
  title: string;
}

const PdfBookPage = forwardRef<HTMLDivElement, PdfBookPageProps>(
  function PdfBookPage({ pdf, pageNumber, pageCount, title }, forwardedRef) {
    const { currentPage, radius, renderScale } =
      useContext(RenderWindowContext);
    const shellRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const textLayerRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const renderQueueRef = useRef<Promise<void>>(Promise.resolve());
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [ready, setReady] = useState(false);
    const shouldRender = Math.abs(pageNumber - currentPage) <= radius;

    // A different page must never show the preceding page's pixels. Quality-only
    // updates keep the current image visible until the sharper render is ready.
    useLayoutEffect(() => {
      setReady(false);
      if (canvasRef.current) { canvasRef.current.width = 1; canvasRef.current.height = 1; }
      textLayerRef.current?.replaceChildren();
    }, [pdf, pageNumber]);

    const attachRef = useCallback(
      (node: HTMLDivElement | null) => {
        shellRef.current = node;
        if (typeof forwardedRef === "function") forwardedRef(node);
        else if (forwardedRef)
          (forwardedRef as MutableRefObject<HTMLDivElement | null>).current =
            node;
      },
      [forwardedRef],
    );

    useEffect(() => {
      if (!shouldRender || !shellRef.current) return;
      const updateSize = () => {
        const node = shellRef.current;
        const rect = node ? {width:node.clientWidth,height:node.clientHeight} : null;
        if (rect?.width && rect.height)
          setSize((previous) =>
            Math.abs(previous.width - rect.width) > 2 ||
            Math.abs(previous.height - rect.height) > 2
              ? { width: rect.width, height: rect.height }
              : previous,
          );
      };
      updateSize();
      const observer = new ResizeObserver(updateSize);
      observer.observe(shellRef.current);
      return () => observer.disconnect();
    }, [shouldRender]);

    useEffect(() => {
      if (!shouldRender || !size.width || !size.height) {
        setReady(false);
        if (!shouldRender && canvasRef.current) { canvasRef.current.width=1; canvasRef.current.height=1; textLayerRef.current?.replaceChildren(); }
        return;
      }
      let cancelled = false;
      let renderTask: ReturnType<PDFPageProxy["render"]> | undefined;
      let textLayer: TextLayer | undefined;
      const canvas = canvasRef.current;
      const textContainer = textLayerRef.current;
      const content = contentRef.current;
      if (!canvas || !textContainer || !content) return;
      const previousRender = renderQueueRef.current;
      const work = (async () => {
        // PDF.js rejects when the same canvas is reused while cancellation of
        // an earlier render is still settling. FlipBook resizes pages more than
        // once during layout, so serialize renders for each page canvas.
        await previousRender.catch(() => undefined);
        if (cancelled) return;
        const pdfPage = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const baseViewport = pdfPage.getViewport({ scale: 1 });
        const scale = Math.min(
          size.width / baseViewport.width,
          size.height / baseViewport.height,
        );
        const viewport = pdfPage.getViewport({ scale });
        const outputScale = Math.min(
          (window.devicePixelRatio || 1) * Math.max(1, renderScale),
          2.4,
          Math.sqrt(14_000_000 / (viewport.width * viewport.height)),
        );
        const buffer = document.createElement('canvas');
        buffer.width = Math.max(1, Math.floor(viewport.width * outputScale));
        buffer.height = Math.max(1, Math.floor(viewport.height * outputScale));
        const context = buffer.getContext("2d", { alpha: false });
        if (!context) return;
        renderTask = pdfPage.render({
          canvas: buffer,
          canvasContext: context,
          viewport,
          transform:
            outputScale === 1
              ? undefined
              : [outputScale, 0, 0, outputScale, 0, 0],
          background: "#ffffff",
        });
        await renderTask.promise;
        if (cancelled) return;
        canvas.width=buffer.width; canvas.height=buffer.height;
        canvas.getContext('2d', {alpha:false})?.drawImage(buffer,0,0);
        buffer.width=1; buffer.height=1;
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        content.style.width = `${viewport.width}px`;
        content.style.height = `${viewport.height}px`;

        // The visible PDF page is ready as soon as the canvas finishes. Text
        // extraction is optional and must never leave a rendered page hidden
        // behind the loading placeholder when a particular PDF has a broken or
        // unusually complex text layer.
        setReady(true);
        try {
          const textContent = await pdfPage.getTextContent();
          if (cancelled) return;
          textContainer.replaceChildren();
          textContainer.style.setProperty(
            "--total-scale-factor",
            String(viewport.scale),
          );
          textLayer = new TextLayer({
            textContentSource: textContent,
            container: textContainer,
            viewport,
          });
          await textLayer.render();
        } catch {
          textContainer.replaceChildren();
        }
      })();
      renderQueueRef.current = work.then(
        () => undefined,
        () => undefined,
      );
      void work.catch(() => {
        if (!cancelled) setReady(false);
      });
      return () => {
        cancelled = true;
        renderTask?.cancel();
        textLayer?.cancel();
      };
    }, [pageNumber, pdf, renderScale, shouldRender, size.height, size.width]);

    return (
      <div
        ref={attachRef}
        className={`pdf-book-page ${pageNumber === 1 || pageNumber === pageCount ? "hard-page" : ""}`}
        data-density={
          pageNumber === 1 || pageNumber === pageCount ? "hard" : "soft"
        }
        aria-label={`${title}, ${pageNumber}`}
      >
        <div ref={contentRef} className="pdf-page-content">
          <canvas ref={canvasRef} />
          {ready && <PdfAnnotationLayer page={pageNumber}/>}
          <div
            ref={textLayerRef}
            className="pdf-text-layer"
            onPointerDown={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
            onTouchStart={(event) => event.stopPropagation()}
          />
          {!ready && shouldRender && (
            <div className="pdf-page-placeholder">
              <BookOpen size={23} />
              <span>{pageNumber}</span>
            </div>
          )}
        </div>
        <span className="pdf-page-folio">{pageNumber}</span>
      </div>
    );
  },
);

function readPreference<T extends string | number | boolean>(
  key: string,
  fallback: T,
): T {
  const stored = localStorage.getItem(key);
  if (stored === null) return fallback;
  if (typeof fallback === "boolean") return (stored === "true") as T;
  if (typeof fallback === "number") return (Number(stored) || fallback) as T;
  return stored as T;
}

function renderQualityScale(zoom: number) {
  return Math.max(1, Math.ceil(zoom * 2) / 2);
}

function playPaperTurn(contextRef: MutableRefObject<AudioContext | null>) {
  try {
    const context = contextRef.current ?? new AudioContext();
    contextRef.current = context;
    if (context.state === "suspended") void context.resume();
    const duration = 0.24;
    const buffer = context.createBuffer(
      1,
      Math.floor(context.sampleRate * duration),
      context.sampleRate,
    );
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < channel.length; index += 1) {
      const time = index / channel.length;
      const envelope = Math.sin(Math.PI * time) * (1 - time * 0.65);
      channel[index] = (Math.random() * 2 - 1) * envelope;
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = 1900;
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.035);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      context.currentTime + duration,
    );
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
  } catch {
    /* Audio remains optional when a browser blocks Web Audio. */
  }
}
