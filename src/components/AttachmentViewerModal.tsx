import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { NoteAttachment } from '../types/nexus';
import { formatBytes } from '../engine/dbUtils';
import { useI18n } from '../i18n';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export function isPdfAttachment(att: Pick<NoteAttachment, 'name' | 'mimeType'>): boolean {
  return (
    att.mimeType?.toLowerCase() === 'application/pdf' ||
    /\.pdf$/i.test(att.name)
  );
}

export function isImageAttachment(att: Pick<NoteAttachment, 'name' | 'mimeType' | 'kind'>): boolean {
  if (att.kind === 'image') return true;
  if (att.mimeType?.toLowerCase().startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(att.name);
}

export function isTextAttachment(att: Pick<NoteAttachment, 'name' | 'mimeType'>): boolean {
  const mime = (att.mimeType ?? '').toLowerCase();
  if (mime.startsWith('text/')) return true;
  if (mime === 'application/json' || mime === 'application/xml') return true;
  return /\.(txt|md|markdown|csv|tsv|json|log|yaml|yml|xml|ini|rst)$/i.test(att.name);
}

export function isPreviewableAttachment(att: NoteAttachment): boolean {
  return isPdfAttachment(att) || isImageAttachment(att) || isTextAttachment(att);
}

interface AttachmentViewerModalProps {
  items: NoteAttachment[];
  initialIndex: number;
  onClose: () => void;
}

export function AttachmentViewerModal({
  items,
  initialIndex,
  onClose,
}: AttachmentViewerModalProps) {
  const { tr } = useI18n();
  const safeInitial = Math.max(0, Math.min(items.length - 1, initialIndex));
  const [activeIndex, setActiveIndex] = useState(safeInitial);
  const [zoom, setZoom] = useState<number>(1);
  const [fitMode, setFitMode] = useState<boolean>(true);
  const [rotation, setRotation] = useState<number>(0);

  // Estado específico do leitor de PDF
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>('1');
  const [loadingPdf, setLoadingPdf] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState<boolean>(false);
  const [textError, setTextError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportAreaRef = useRef<HTMLDivElement | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const current = items[activeIndex];
  const isPdf = current ? isPdfAttachment(current) : false;
  const isText = current && !isPdf && !isImageAttachment(current) ? isTextAttachment(current) : false;

  // Reseta zoom/rotação/página ao trocar de anexo
  useEffect(() => {
    setZoom(1);
    setFitMode(true);
    setRotation(0);
    setPageNumber(1);
    setPageInput('1');
    setPdfError(null);
  }, [activeIndex, current?.id]);

  // Sincroniza campo de texto com número da página atual
  useEffect(() => {
    setPageInput(String(pageNumber));
  }, [pageNumber]);

  // Carrega conteúdo de arquivos de texto (.txt, .md, .csv, .json)
  useEffect(() => {
    if (!current || !isText) {
      setTextContent(null);
      setLoadingText(false);
      setTextError(null);
      return;
    }
    let cancelled = false;
    setLoadingText(true);
    setTextError(null);
    (async () => {
      try {
        const res = await fetch(current.dataUrl);
        if (!res.ok) throw new Error(tr('Não foi possível ler este arquivo.', 'Could not read this file.'));
        const content = await res.text();
        if (!cancelled) setTextContent(content);
      } catch (err) {
        if (!cancelled) {
          setTextError(
            err instanceof Error && err.message
              ? err.message
              : tr('Erro ao abrir o texto.', 'Failed to open text file.')
          );
        }
      } finally {
        if (!cancelled) setLoadingText(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [current?.id, current?.dataUrl, isText]);

  // Carrega o documento PDF em memória a partir da URL local (blob: ou data:)
  useEffect(() => {
    if (!current || !isPdf) {
      setPdfDoc(null);
      setNumPages(0);
      setLoadingPdf(false);
      setPdfError(null);
      return;
    }

    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    setLoadingPdf(true);
    setPdfError(null);
    setPdfDoc(null);
    setNumPages(0);

    (async () => {
      try {
        const response = await fetch(current.dataUrl);
        if (!response.ok) {
          throw new Error(
            tr(
              'Não foi possível acessar o arquivo salvo localmente.',
              'Could not access the locally saved file.'
            )
          );
        }
        const buffer = await response.arrayBuffer();
        loadingTask = pdfjsLib.getDocument({ data: buffer });
        const loadedDoc = await loadingTask.promise;

        if (cancelled) {
          await loadingTask.destroy();
          return;
        }
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
        setPageNumber(1);
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : tr(
                'Não foi possível abrir este PDF no leitor interno.',
                'Could not open this PDF in the built-in reader.'
              );
        setPdfError(message);
      } finally {
        if (!cancelled) setLoadingPdf(false);
      }
    })();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [current?.id, current?.dataUrl, isPdf]);

  // Renderiza a página atual do PDF no canvas com nitidez HiDPI
  useEffect(() => {
    if (!isPdf || !pdfDoc || !canvasRef.current) return;

    let cancelled = false;

    const renderPage = async () => {
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }
        setRenderingPage(true);

        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;

        const baseViewport = page.getViewport({ scale: 1, rotation });
        const container = viewportAreaRef.current;
        let effectiveScale = zoom;

        if (fitMode && container) {
          const availW = Math.max(260, container.clientWidth - 48);
          const availH = Math.max(260, container.clientHeight - 48);
          const scaleW = availW / baseViewport.width;
          const scaleH = availH / baseViewport.height;
          effectiveScale = Math.max(0.35, Math.min(2.6, Math.min(scaleW, scaleH)));
        } else {
          effectiveScale = Math.max(0.4, Math.min(3.2, zoom));
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: effectiveScale, rotation });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, viewport.width, viewport.height);

        const task = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
        });
        renderTaskRef.current = task;
        await task.promise;
        if (!cancelled) {
          renderTaskRef.current = null;
        }
      } catch (err) {
        // Ignora cancelamentos quando o usuário muda de página/zoom rapidamente
        if (
          err &&
          typeof err === 'object' &&
          'name' in err &&
          (err as { name?: string }).name === 'RenderingCancelledException'
        ) {
          return;
        }
        if (!cancelled) {
          setPdfError(
            tr('Falha ao renderizar esta página do PDF.', 'Failed to render this PDF page.')
          );
        }
      } finally {
        if (!cancelled) setRenderingPage(false);
      }
    };

    void renderPage();

    const onResize = () => {
      if (fitMode) void renderPage();
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
    };
  }, [isPdf, pdfDoc, pageNumber, zoom, fitMode, rotation]);

  const handleZoomOut = useCallback(() => {
    setFitMode(false);
    setZoom((prev) => Math.max(0.4, Math.round((prev - 0.2) * 100) / 100));
  }, []);

  const handleZoomIn = useCallback(() => {
    setFitMode(false);
    setZoom((prev) => Math.min(3, Math.round((prev + 0.2) * 100) / 100));
  }, []);

  const handleResetFit = useCallback(() => {
    setFitMode(true);
    setZoom(1);
  }, []);

  const handleRotate = useCallback(() => {
    setRotation((prev) => (prev + 90) % 360);
  }, []);

  const handlePrevItem = useCallback(() => {
    setActiveIndex((prev) => (prev > 0 ? prev - 1 : items.length - 1));
  }, [items.length]);

  const handleNextItem = useCallback(() => {
    setActiveIndex((prev) => (prev < items.length - 1 ? prev + 1 : 0));
  }, [items.length]);

  const handleCommitPageInput = () => {
    const parsed = Number.parseInt(pageInput, 10);
    if (Number.isFinite(parsed) && numPages > 0) {
      setPageNumber(Math.max(1, Math.min(numPages, parsed)));
    } else {
      setPageInput(String(pageNumber));
    }
  };

  // Atalhos de teclado: Esc fecha, setas navegam páginas ou anexos, +/- dão zoom
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (isTyping) return;

      if (e.key === 'ArrowLeft') {
        if (isPdf && numPages > 1) {
          e.preventDefault();
          setPageNumber((p) => Math.max(1, p - 1));
        } else if (items.length > 1) {
          e.preventDefault();
          handlePrevItem();
        }
      } else if (e.key === 'ArrowRight') {
        if (isPdf && numPages > 1) {
          e.preventDefault();
          setPageNumber((p) => Math.min(numPages, p + 1));
        } else if (items.length > 1) {
          e.preventDefault();
          handleNextItem();
        }
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-') {
        e.preventDefault();
        handleZoomOut();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPdf, numPages, items.length, onClose, handlePrevItem, handleNextItem, handleZoomIn, handleZoomOut]);

  if (!current) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr(`Leitor: ${current.name}`, `Reader: ${current.name}`)}
      className="animate-modal-backdrop fixed inset-0 z-[90] flex flex-col bg-[#05070B]/94 backdrop-blur-md"
    >
      {/* Barra superior do leitor */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--nexus-border)] bg-[var(--nexus-panel)]/95 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {isPdf ? (
            <FileText className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          ) : (
            <ImageIcon className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[#E6EDF7]">{current.name}</h2>
            <p className="text-[11px] text-[#94A3B8] tabular-nums">
              {isPdf ? 'PDF' : isText ? tr('Texto', 'Text') : tr('Imagem', 'Image')}
              {current.sizeBytes > 0 ? ` · ${formatBytes(current.sizeBytes)}` : ''}
              {isPdf && numPages > 0
                ? ` · ${numPages} ${
                    numPages === 1 ? tr('página', 'page') : tr('páginas', 'pages')
                  }`
                : ''}
            </p>
          </div>
        </div>

        {/* Controles centrais e ações */}
        <div className="flex shrink-0 items-center gap-1.5">
          {items.length > 1 && (
            <div className="mr-1 hidden items-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] sm:inline-flex">
              <button
                type="button"
                onClick={handlePrevItem}
                aria-label={tr('Material anterior', 'Previous file')}
                title={tr('Material anterior', 'Previous file')}
                className="flex h-8 w-8 items-center justify-center rounded-l-lg text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-mono text-[11px] text-[#94A3B8] tabular-nums whitespace-nowrap">
                {activeIndex + 1} / {items.length}
              </span>
              <button
                type="button"
                onClick={handleNextItem}
                aria-label={tr('Próximo material', 'Next file')}
                title={tr('Próximo material', 'Next file')}
                className="flex h-8 w-8 items-center justify-center rounded-r-lg text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="hidden items-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] md:inline-flex">
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label={tr('Reduzir zoom', 'Zoom out')}
              title={tr('Reduzir zoom (-)', 'Zoom out (-)')}
              className="flex h-8 w-8 items-center justify-center rounded-l-lg text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetFit}
              title={tr('Ajustar à janela', 'Fit to window')}
              className="h-8 min-w-[56px] px-2 font-mono text-[11px] text-[#CBD5E1] tabular-nums hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
            >
              {fitMode ? tr('Ajustar', 'Fit') : `${Math.round(zoom * 100)}%`}
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label={tr('Aumentar zoom', 'Zoom in')}
              title={tr('Aumentar zoom (+)', 'Zoom in (+)')}
              className="flex h-8 w-8 items-center justify-center rounded-r-lg text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetFit}
            aria-label={tr('Ajustar à tela', 'Fit to screen')}
            title={tr('Ajustar à tela', 'Fit to screen')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] md:hidden"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleRotate}
            aria-label={tr('Girar 90 graus', 'Rotate 90 degrees')}
            title={tr('Girar 90°', 'Rotate 90°')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          <a
            href={current.dataUrl}
            download={current.name}
            aria-label={tr('Baixar arquivo', 'Download file')}
            title={tr('Baixar cópia', 'Download copy')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            <Download className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Fechar leitor', 'Close reader')}
            title={tr('Fechar (Esc)', 'Close (Esc)')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-elevated)] text-[#E6EDF7] hover:bg-[#253249]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Área principal de leitura */}
      <div
        ref={viewportAreaRef}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="relative flex flex-1 items-center justify-center overflow-auto p-6"
      >
        {isPdf ? (
          loadingPdf ? (
            <div className="flex flex-col items-center gap-3 text-sm text-[#94A3B8]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--nexus-accent)]" />
              <span>{tr('Abrindo PDF...', 'Opening PDF...')}</span>
            </div>
          ) : pdfError ? (
            <div className="animate-modal-in max-w-md rounded-xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] p-6 text-center">
              <FileText className="mx-auto mb-3 h-7 w-7 text-amber-300" />
              <p className="text-sm font-semibold text-[#E6EDF7]">
                {tr('Não foi possível exibir o PDF aqui', 'Unable to preview PDF here')}
              </p>
              <p className="mt-1.5 text-xs text-[#94A3B8]">{pdfError}</p>
              <a
                href={current.dataUrl}
                download={current.name}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]"
              >
                <Download className="h-3.5 w-3.5" />
                {tr('Baixar PDF', 'Download PDF')}
              </a>
            </div>
          ) : (
            <div className="animate-modal-in relative my-auto">
              <canvas
                ref={canvasRef}
                className="block rounded bg-white shadow-2xl"
                aria-label={tr(
                  `Página ${pageNumber} de ${current.name}`,
                  `Page ${pageNumber} of ${current.name}`
                )}
              />
              {renderingPage && (
                <div className="pointer-events-none absolute top-3 right-3 rounded-md bg-black/65 p-1.5 text-white">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                </div>
              )}
            </div>
          )
        ) : isText ? (
          loadingText ? (
            <div className="flex flex-col items-center gap-3 text-sm text-[#94A3B8]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--nexus-accent)]" />
              <span>{tr('Abrindo texto...', 'Opening text...')}</span>
            </div>
          ) : textError ? (
            <div className="animate-modal-in max-w-md rounded-xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] p-6 text-center">
              <FileText className="mx-auto mb-3 h-7 w-7 text-amber-300" />
              <p className="text-sm font-semibold text-[#E6EDF7]">{textError}</p>
            </div>
          ) : (
            <div className="animate-modal-in my-auto w-full max-w-4xl rounded-xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] shadow-2xl">
              <pre
                className="max-h-[calc(100vh-140px)] overflow-auto whitespace-pre-wrap break-words p-6 font-mono text-[#E6EDF7] leading-relaxed"
                style={{ fontSize: `${Math.round(13 * (fitMode ? 1 : zoom))}px` }}
              >
                {textContent || tr('(Arquivo vazio)', '(Empty file)')}
              </pre>
            </div>
          )
        ) : (
          <img
            src={current.dataUrl}
            alt={current.name}
            draggable={false}
            className="animate-modal-in rounded-lg shadow-2xl transition-transform duration-150"
            style={{
              maxHeight: fitMode ? 'calc(100vh - 120px)' : 'none',
              maxWidth: fitMode ? 'calc(100vw - 64px)' : 'none',
              width: fitMode ? 'auto' : `${Math.round(zoom * 100)}%`,
              objectFit: 'contain',
              transform: rotation ? `rotate(${rotation}deg)` : undefined,
            }}
          />
        )}
      </div>

      {/* Barra inferior de paginação do PDF */}
      {isPdf && numPages > 0 && (
        <div className="flex h-12 shrink-0 items-center justify-center gap-3 border-t border-[var(--nexus-border)] bg-[var(--nexus-panel)]/95 px-4 text-xs">
          <button
            type="button"
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2.5 text-[#CBD5E1] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {tr('Anterior', 'Previous')}
          </button>

          <div className="flex items-center gap-2 text-[#94A3B8] tabular-nums">
            <span>{tr('Página', 'Page')}</span>
            <input
              type="text"
              inputMode="numeric"
              aria-label={tr('Número da página', 'Page number')}
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={handleCommitPageInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCommitPageInput();
              }}
              className="h-7 w-12 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] text-center font-mono text-xs text-[#E6EDF7] tabular-nums"
            />
            <span>{tr(`de ${numPages}`, `of ${numPages}`)}</span>
          </div>

          <button
            type="button"
            disabled={pageNumber >= numPages}
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2.5 text-[#CBD5E1] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {tr('Próxima', 'Next')}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>,
    document.body
  );
}
