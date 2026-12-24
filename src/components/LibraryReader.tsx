import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PageFlip } from 'page-flip';
import {
  GlobalWorkerOptions,
  getDocument,
  type PDFDocumentProxy,
} from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  BookmarkCheck,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Hand,
  Moon,
  Plus,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { BookCoverStyle, LibraryBook } from '../types';
import { BookCoverArt, GothicWMonogram } from './GothicCrest';
import {
  buildWaveLordBackCoverElement,
  buildWaveLordBook,
  buildWaveLordFrontCoverElement,
  buildWaveLordIntroElement,
  buildWaveLordPoemPageElement,
  buildWaveLordTocPageElement,
} from '../data/waveLordPoetry';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const PDF_WINDOW_SIZE = 10;

interface LibraryReaderProps {
  open: boolean;
  books: LibraryBook[];
  initialBookId?: string | null;
  isAdmin?: boolean;
  onClose: () => void;
  onUploadBook: (book: LibraryBook) => void;
  onDeleteUploadedBook: (id: string) => void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Re-paginate manuscript text cleanly for the chosen font size so text never clips
 * or requires inner scrollbars (which would hijack finger drags during slow page peeling).
 */
function paginateBookForFontSize(pages: string[], fontSize: number): string[] {
  const charBudget = Math.max(240, Math.round(780 * Math.pow(15 / Math.max(12, fontSize), 1.65)));
  const combined = pages.join('\n\n').trim();
  if (!combined) return ['(Empty folio)'];

  const paragraphs = combined.split(/\n{2,}/);
  const out: string[] = [];
  let current = '';

  const pushCurrent = () => {
    const trimmed = current.trim();
    if (trimmed) out.push(trimmed);
    current = '';
  };

  for (const para of paragraphs) {
    const cleanPara = para.trim();
    if (!cleanPara) continue;

    if (current.length + cleanPara.length + 2 <= charBudget) {
      current = current ? `${current}\n\n${cleanPara}` : cleanPara;
    } else if (cleanPara.length <= charBudget) {
      pushCurrent();
      current = cleanPara;
    } else {
      // Split long paragraph by words to fit cleanly
      const words = cleanPara.split(/\s+/);
      for (const word of words) {
        if (current.length + word.length + 1 > charBudget) {
          pushCurrent();
        }
        current = current ? `${current} ${word}` : word;
      }
    }
  }
  pushCurrent();
  return out.length > 0 ? out : ['(Empty folio)'];
}

const W_MONOGRAM_SVG = `<svg width="46" height="46" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M19 23 L26 17 L32 23 L32 67 L41 77 L34 83 L22 70 L22 28 Z" fill="#D4AF37"/><path d="M44 21 L50 14 L56 21 L56 64 L50 75 L44 64 Z" fill="#D4AF37"/><path d="M68 23 L74 17 L81 23 L81 70 L66 83 L59 77 L68 67 Z" fill="#D4AF37"/><path d="M32 65 L47 78 L50 73 L35 60 Z M68 65 L53 78 L50 73 L65 60 Z" fill="#D4AF37"/><path d="M35 39 H65" stroke="#D4AF37" stroke-width="2.4" stroke-linecap="round"/></svg>`;
const TINY_CASTLE_SVG = `<svg width="88" height="32" viewBox="0 0 120 44" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 40 H108 M22 40 V24 L27 14 L32 24 V40 M42 40 V18 L48 6 L54 18 V40 M66 40 V18 L72 6 L78 18 V40 M88 40 V24 L93 14 L98 24 V40 M56 40 V31 C56 28.5 64 28.5 64 31 V40" stroke="#D4AF37" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function buildCoverElement(book: LibraryBook, isBack = false): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.setAttribute('data-density', 'hard');

  const bg =
    book.cover.leatherType === 'blood-red-leather'
      ? 'radial-gradient(circle at 30% 20%, #4E121B 0%, #2B080D 55%, #160407 100%)'
      : book.cover.leatherType === 'dark-wood-leather'
      ? 'radial-gradient(circle at 30% 20%, #312015 0%, #1A100B 60%, #0D0805 100%)'
      : 'radial-gradient(circle at 30% 20%, #24211D 0%, #12100E 60%, #070606 100%)';

  const sheet = document.createElement('div');
  sheet.style.cssText = [
    'position:relative',
    'width:100%',
    'height:100%',
    `background:${bg}`,
    'color:#EBD078',
    'padding:24px',
    'box-sizing:border-box',
    'border:3px solid rgba(212,175,55,0.72)',
    'outline:1px solid rgba(212,175,55,0.28)',
    'outline-offset:-8px',
    'display:flex',
    'flex-direction:column',
    'justify-content:space-between',
    'align-items:center',
    'text-align:center',
    'font-family:Georgia,serif',
    'box-shadow:inset 16px 0 28px rgba(0,0,0,0.78), inset 0 0 36px rgba(0,0,0,0.65)',
    'overflow:hidden',
    'user-select:none',
    'touch-action:none',
    'opacity:1',
  ].join(';');

  if (isBack) {
    sheet.innerHTML = `
      <div style="margin-top:16px;">${W_MONOGRAM_SVG}</div>
      <div style="font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#D4AF37;opacity:0.9;">End of Folio</div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">${TINY_CASTLE_SVG}<span style="font-size:9px;letter-spacing:0.15em;text-transform:uppercase;color:#D4AF37;">Velumiratio's Castle Library</span></div>
    `;
  } else {
    sheet.innerHTML = `
      <div style="margin-top:6px;">${W_MONOGRAM_SVG}</div>
      <div style="padding:0 10px;">
        <div style="font-size:21px;font-weight:700;line-height:1.25;color:#F3DFA0;text-shadow:0 2px 6px rgba(0,0,0,0.8);">${escapeHtml(book.title)}</div>
        <div style="width:46px;height:1px;background:rgba(212,175,55,0.7);margin:12px auto;"></div>
        <div style="font-size:13px;font-style:italic;color:#E2D6C3;">${escapeHtml(book.author)}</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">${TINY_CASTLE_SVG}<span style="font-size:9px;letter-spacing:0.15em;text-transform:uppercase;color:#D4AF37;">Velumiratio's Castle Library</span></div>
    `;
  }

  wrapper.appendChild(sheet);
  return wrapper;
}

function getOpaquePaperStyle(darkPaper: boolean): string {
  const baseBg = darkPaper
    ? 'linear-gradient(90deg, #0D0A08 0%, #191511 7%, #1F1A14 52%, #181410 94%, #0E0B09 100%)'
    : 'linear-gradient(90deg, #D5BE90 0%, #EFE2C6 7%, #F7EFE0 50%, #EFE1C2 94%, #D2B98A 100%)';
  const grainOverlay = darkPaper
    ? 'repeating-linear-gradient(0deg, rgba(212,175,55,0.03) 0px, rgba(212,175,55,0.03) 1px, transparent 1px, transparent 26px)'
    : 'repeating-linear-gradient(0deg, rgba(108,74,28,0.04) 0px, rgba(108,74,28,0.04) 1px, transparent 1px, transparent 26px)';
  const fg = darkPaper ? '#ECE2D0' : '#1E150D';
  const border = darkPaper ? 'rgba(212,175,55,0.42)' : 'rgba(145,108,34,0.55)';
  const insetShadow = darkPaper
    ? 'inset 16px 0 24px -10px rgba(0,0,0,0.88), inset -10px 0 18px -10px rgba(0,0,0,0.65)'
    : 'inset 16px 0 24px -10px rgba(62,38,10,0.42), inset -10px 0 18px -10px rgba(85,55,20,0.24)';

  return [
    'position:relative',
    'width:100%',
    'height:100%',
    `background:${grainOverlay}, ${baseBg}`,
    `background-color:${darkPaper ? '#191511' : '#F4EAD2'}`,
    `color:${fg}`,
    'padding:22px 24px',
    'box-sizing:border-box',
    `border:1px solid ${border}`,
    `box-shadow:${insetShadow}`,
    'font-family:Georgia,serif',
    'opacity:1',
    'overflow:hidden',
    'user-select:none',
    'touch-action:none',
  ].join(';');
}

function buildTitlePageElement(book: LibraryBook, darkPaper: boolean): HTMLDivElement {
  const wrapper = document.createElement('div');
  const sheet = document.createElement('div');
  sheet.style.cssText = `${getOpaquePaperStyle(darkPaper)};display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:12px;`;
  sheet.innerHTML = `
    <div style="border:1px solid rgba(180,140,45,0.42);padding:20px 18px;width:100%;height:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:12px;">
      <div>${W_MONOGRAM_SVG}</div>
      <div style="width:76px;height:1px;background:#C9A238;opacity:0.75;"></div>
      <div style="font-size:21px;font-weight:700;line-height:1.25;">${escapeHtml(book.title)}</div>
      <div style="font-size:14px;font-style:italic;opacity:0.88;">by ${escapeHtml(book.author)}</div>
      <div style="margin-top:8px;display:flex;flex-direction:column;align-items:center;gap:4px;opacity:0.9;">${TINY_CASTLE_SVG}<div style="font-size:10px;letter-spacing:0.16em;text-transform:uppercase;">${escapeHtml(book.editionNote)}</div></div>
    </div>
  `;
  wrapper.appendChild(sheet);
  return wrapper;
}

function buildTextPageElement(
  book: LibraryBook,
  pageText: string,
  chapterIdx: number,
  totalChapterPages: number,
  darkPaper: boolean,
  fontSize: number
): HTMLDivElement {
  const wrapper = document.createElement('div');
  const sheet = document.createElement('div');
  sheet.style.cssText = `${getOpaquePaperStyle(darkPaper)};display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;`;
  sheet.innerHTML = `
    <div style="min-height:0;overflow:hidden;flex:1;">
      <div style="display:flex;justify-content:space-between;font-size:11px;opacity:0.74;border-bottom:1px solid rgba(156,125,38,0.35);padding-bottom:6px;margin-bottom:12px;">
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:72%;font-style:italic;">${escapeHtml(book.title)}</span>
        <span>${chapterIdx} / ${totalChapterPages}</span>
      </div>
      <div style="font-size:${fontSize}px;line-height:1.68;white-space:pre-line;text-align:justify;">${escapeHtml(pageText)}</div>
    </div>
    <div style="text-align:center;font-size:10px;opacity:0.62;padding-top:8px;letter-spacing:0.1em;text-transform:uppercase;flex-shrink:0;">Velumiratio&apos;s Castle · Peel Corner · ${chapterIdx}</div>
  `;
  wrapper.appendChild(sheet);
  return wrapper;
}

export const LibraryReader: React.FC<LibraryReaderProps> = ({
  open,
  books,
  initialBookId,
  isAdmin = false,
  onClose,
  onUploadBook,
  onDeleteUploadedBook,
}) => {
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [darkPaper, setDarkPaper] = useState(false);
  const [fontSize, setFontSize] = useState(15);
  const [speaking, setSpeaking] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [pullingId, setPullingId] = useState<string | null>(null);
  const [tocDrawerOpen, setTocDrawerOpen] = useState(false);

  // Interactive slow-peel scrubber state (0 = resting, 100 = turned across spine)
  const [peelProgress, setPeelProgress] = useState(0);
  const isPeelDraggingRef = useRef(false);
  const peelTrackRef = useRef<HTMLDivElement>(null);

  // PDF Page-Flip / PDF View state (reuses the exact existing PageFlip container)
  const [pdfViewMode, setPdfViewMode] = useState<'page-flip' | 'pdf'>('page-flip');
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfNumPages, setPdfNumPages] = useState(0);
  const [pdfWindowStart, setPdfWindowStart] = useState(1);
  const [pdfPageInput, setPdfPageInput] = useState('1');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const pdfCanvasMapRef = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const pdfRenderedSetRef = useRef<Set<number>>(new Set());

  // Upload PDF / TXT Modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [upTitle, setUpTitle] = useState('');
  const [upAuthor, setUpAuthor] = useState('');
  const [upLeather, setUpLeather] = useState<BookCoverStyle['leatherType']>('black-leather');
  const [upError, setUpError] = useState<string | null>(null);

  const bookStageRef = useRef<HTMLDivElement>(null);
  const pageFlipRef = useRef<PageFlip | null>(null);
  const pageIndexRef = useRef(0);
  pageIndexRef.current = pageIndex;
  const pullTimerRef = useRef<number | null>(null);

  const visibleBooks = useMemo(
    () => books.filter((b) => !b.adminOnly || isAdmin),
    [books, isAdmin]
  );

  const selectedBook = useMemo(
    () => visibleBooks.find((b) => b.id === selectedBookId) ?? null,
    [visibleBooks, selectedBookId]
  );

  // Lock Admin-only books immediately if Admin locks while reading
  useEffect(() => {
    if (selectedBookId && !visibleBooks.some((b) => b.id === selectedBookId)) {
      setSelectedBookId(null);
      setTocDrawerOpen(false);
    }
  }, [selectedBookId, visibleBooks]);

  const isPdfBook = Boolean(selectedBook?.pdfUrl);
  const isWaveLordSpecial = selectedBook?.customCover === 'wavelord-poetry';
  const pdfWindowEnd = Math.min(pdfNumPages, pdfWindowStart + PDF_WINDOW_SIZE - 1);
  const globalPdfPage = isPdfBook
    ? Math.max(1, Math.min(pdfNumPages || 1, pdfWindowStart + Math.max(0, pageIndex)))
    : pageIndex + 1;

  const builtWaveLordBook = useMemo(() => {
    if (!isWaveLordSpecial) return null;
    return buildWaveLordBook(fontSize);
  }, [isWaveLordSpecial, fontSize]);

  const paginatedTextPages = useMemo(() => {
    if (!selectedBook || selectedBook.pdfUrl || isWaveLordSpecial) return [];
    return paginateBookForFontSize(selectedBook.pages, fontSize);
  }, [selectedBook, fontSize, isWaveLordSpecial]);

  const initBookOpenState = (target: LibraryBook) => {
    if (target.adminOnly && !isAdmin) return;
    const savedRaw = localStorage.getItem(`velumiratio_book_${target.id}`);
    const saved = savedRaw !== null ? Number(savedRaw) || 0 : 0;
    setSelectedBookId(target.id);
    setSavedNotice(null);
    setPeelProgress(0);
    setTocDrawerOpen(false);
    if (target.pdfUrl) {
      setPdfViewMode('page-flip');
      const winStart = Math.floor(Math.max(0, saved) / PDF_WINDOW_SIZE) * PDF_WINDOW_SIZE + 1;
      setPdfWindowStart(winStart);
      setPageIndex(Math.max(0, saved) - (winStart - 1));
      setPdfPageInput(String(Math.max(1, saved + 1)));
    } else if (target.customCover === 'wavelord-poetry') {
      // Always start on Page 1 (Front Cover) on first open; restore saved text page thereafter
      setPageIndex(savedRaw === null ? 0 : Math.max(0, saved));
    } else {
      setPageIndex(saved);
    }
  };

  // Open specific book if pulled off the 3D Virtual Den bookshelf or main table
  useEffect(() => {
    if (open && initialBookId) {
      const target = visibleBooks.find((b) => b.id === initialBookId);
      if (target) {
        initBookOpenState(target);
      }
    }
  }, [open, initialBookId, visibleBooks, isAdmin]);

  useEffect(() => {
    return () => {
      if (pullTimerRef.current) clearTimeout(pullTimerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Load full PDF document via pdfjs-dist when opening a PDF book in Page-Flip mode
  useEffect(() => {
    if (!open || !selectedBook?.pdfUrl) {
      setPdfDoc(null);
      setPdfNumPages(0);
      setPdfError(null);
      setPdfLoading(false);
      return;
    }

    let cancelled = false;
    let activeTask: ReturnType<typeof getDocument> | null = null;
    setPdfLoading(true);
    setPdfError(null);

    activeTask = getDocument({ url: selectedBook.pdfUrl });
    activeTask.promise
      .then((doc) => {
        if (cancelled) {
          void activeTask?.destroy().catch(() => {});
          return;
        }
        setPdfDoc(doc);
        setPdfNumPages(doc.numPages);
        setPdfLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setPdfError('Could not load pages for Page-Flip — switch to PDF View above to read or download.');
        setPdfLoading(false);
      });

    return () => {
      cancelled = true;
      if (activeTask) {
        void activeTask.destroy().catch(() => {});
      }
    };
  }, [open, selectedBook?.pdfUrl]);

  // Keep page jump input synced with current displayed PDF page
  useEffect(() => {
    if (isPdfBook && pdfNumPages > 0) {
      const raw = pdfWindowStart + Math.max(0, pageIndex);
      const clamped = Math.max(1, Math.min(pdfNumPages, raw));
      setPdfPageInput(String(clamped));
    }
  }, [isPdfBook, pdfNumPages, pdfWindowStart, pageIndex]);

  // Lazily render PDF pages inside the current PageFlip window
  const renderPdfPageToCanvas = async (doc: PDFDocumentProxy, pageNum: number) => {
    if (pdfRenderedSetRef.current.has(pageNum)) return;
    const canvas = pdfCanvasMapRef.current.get(pageNum);
    if (!canvas) return;
    pdfRenderedSetRef.current.add(pageNum);
    try {
      const page = await doc.getPage(pageNum);
      const baseVp = page.getViewport({ scale: 1 });
      const targetWidth = 700;
      const scale = Math.min(2.0, Math.max(0.75, targetWidth / Math.max(1, baseVp.width)));
      const viewport = page.getViewport({ scale });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
    } catch {
      pdfRenderedSetRef.current.delete(pageNum);
    }
  };

  useEffect(() => {
    if (!open || !isPdfBook || pdfViewMode !== 'page-flip' || !pdfDoc) return;
    const currentGlobal = pdfWindowStart + Math.max(0, pageIndex);
    const targets = [
      currentGlobal,
      currentGlobal + 1,
      currentGlobal - 1,
      currentGlobal + 2,
      currentGlobal - 2,
    ].filter((p) => p >= pdfWindowStart && p <= pdfWindowEnd);
    targets.forEach((p) => {
      void renderPdfPageToCanvas(pdfDoc, p);
    });
  }, [open, isPdfBook, pdfViewMode, pdfDoc, pdfWindowStart, pdfWindowEnd, pageIndex]);

  // Initialize MIT StPageFlip (page-flip) cleanly for BOTH text folios and full PDF windows
  useEffect(() => {
    const isTextMode = Boolean(open && selectedBook && !selectedBook.pdfUrl);
    const isPdfFlipMode = Boolean(
      open && selectedBook?.pdfUrl && pdfViewMode === 'page-flip' && pdfDoc && pdfNumPages > 0
    );
    if (!isTextMode && !isPdfFlipMode) return;
    const host = bookStageRef.current;
    if (!host || !selectedBook) return;

    let cancelled = false;
    let initRaf = 0;

    if (pageFlipRef.current) {
      try {
        pageFlipRef.current.destroy();
      } catch {
        // Ignore cleanup errors
      }
      pageFlipRef.current = null;
    }
    host.innerHTML = '';
    pdfCanvasMapRef.current.clear();
    pdfRenderedSetRef.current.clear();

    initRaf = requestAnimationFrame(() => {
      if (cancelled || !bookStageRef.current) return;

      const bookEl = document.createElement('div');
      bookEl.style.touchAction = 'none';
      bookStageRef.current.appendChild(bookEl);

      let pageNodes: HTMLDivElement[] = [];

      if (isPdfFlipMode && pdfDoc) {
        const winEnd = Math.min(pdfNumPages, pdfWindowStart + PDF_WINDOW_SIZE - 1);

        for (let p = pdfWindowStart; p <= winEnd; p++) {
          const wrapper = document.createElement('div');
          if (p === 1) wrapper.setAttribute('data-density', 'hard');

          const sheet = document.createElement('div');
          sheet.style.cssText = [
            'position:relative',
            'width:100%',
            'height:100%',
            'background:#F7F3EA',
            'display:flex',
            'flex-direction:column',
            'align-items:center',
            'justify-content:center',
            'overflow:hidden',
            'border:1px solid rgba(145,108,34,0.45)',
            'box-shadow:inset 12px 0 22px -12px rgba(45,28,10,0.35), inset -8px 0 16px -10px rgba(45,28,10,0.18)',
            'user-select:none',
            'touch-action:none',
          ].join(';');

          const canvas = document.createElement('canvas');
          canvas.style.cssText = [
            'width:100%',
            'height:100%',
            'object-fit:contain',
            'display:block',
            darkPaper ? 'filter:invert(0.88) hue-rotate(180deg) sepia(0.16)' : '',
          ]
            .filter(Boolean)
            .join(';');
          sheet.appendChild(canvas);
          pdfCanvasMapRef.current.set(p, canvas);

          const badge = document.createElement('div');
          badge.textContent = `${p} / ${pdfNumPages}`;
          badge.style.cssText =
            'position:absolute;bottom:6px;right:10px;font-size:10px;font-family:Georgia,serif;color:rgba(40,28,14,0.75);background:rgba(247,243,234,0.82);padding:2px 6px;border-radius:6px;pointer-events:none;';
          sheet.appendChild(badge);

          wrapper.appendChild(sheet);
          pageNodes.push(wrapper);
        }
      } else if (selectedBook.customCover === 'wavelord-poetry' && builtWaveLordBook) {
        // EXACT ORDER:
        // Page 1: Epic Engraved Front Cover (data-density="hard")
        // Page 2: Introduction
        // Pages 3–6: Table of Contents I–IV (with exact computed page numbers!)
        // Pages 7+: Triptych Verse™ → Poems 1–60 in order → My Poems (13) → Master Poetry Codex
        // Last Page: Epic Engraved Back Cover (data-density="hard", BACK ONLY!)
        const triptychStart = builtWaveLordBook.triptychToc[0]?.pageNum ?? 7;
        const firstPoemPage = builtWaveLordBook.blueBookToc[0]?.pageNum ?? 8;

        pageNodes = [
          buildWaveLordFrontCoverElement(),
          buildWaveLordIntroElement(darkPaper, triptychStart, firstPoemPage),
          buildWaveLordTocPageElement(
            'Table of Contents · I',
            'Triptych Verse™ & Blue Book Poems 1–20',
            [
              { heading: 'Triptych Verse™ (First)', entries: builtWaveLordBook.triptychToc },
              { heading: 'From the Blue Book (1–20)', entries: builtWaveLordBook.blueBookToc.slice(0, 20) },
            ],
            darkPaper,
            3
          ),
          buildWaveLordTocPageElement(
            'Table of Contents · II',
            'From the Blue Book · Poems 21–42',
            [{ heading: 'From the Blue Book (21–42)', entries: builtWaveLordBook.blueBookToc.slice(20, 42) }],
            darkPaper,
            4
          ),
          buildWaveLordTocPageElement(
            'Table of Contents · III',
            'From the Blue Book · Poems 43–60',
            [{ heading: 'From the Blue Book (43–60)', entries: builtWaveLordBook.blueBookToc.slice(42, 60) }],
            darkPaper,
            5
          ),
          buildWaveLordTocPageElement(
            'Table of Contents · IV',
            'My Poems (13) & Master Poetry Codex',
            [
              { heading: 'My Poems (13)', entries: builtWaveLordBook.myPoemsToc },
              { heading: 'Master Poetry Codex (Edited)', entries: builtWaveLordBook.codexToc },
            ],
            darkPaper,
            6
          ),
          ...builtWaveLordBook.pages.map((pg) =>
            buildWaveLordPoemPageElement(pg, builtWaveLordBook.totalBookPages, darkPaper, fontSize)
          ),
          buildWaveLordBackCoverElement(),
        ];
      } else {
        pageNodes = [
          buildCoverElement(selectedBook, false),
          buildTitlePageElement(selectedBook, darkPaper),
          ...paginatedTextPages.map((txt, idx) =>
            buildTextPageElement(selectedBook, txt, idx + 1, paginatedTextPages.length, darkPaper, fontSize)
          ),
          buildCoverElement(selectedBook, true),
        ];
      }

      const startPg = Math.max(0, Math.min(pageIndexRef.current, pageNodes.length - 1));
      setTotalPages(pageNodes.length);

      const pf = new PageFlip(bookEl, {
        startPage: startPg,
        width: 380,
        height: 520,
        size: 'stretch',
        minWidth: 250,
        maxWidth: 560,
        minHeight: 350,
        maxHeight: 680,
        showCover: !isPdfFlipMode || pdfWindowStart === 1,
        usePortrait: true,
        mobileScrollSupport: false,
        swipeDistance: 65,
        drawShadow: true,
        maxShadowOpacity: 0.78,
        flippingTime: 1180,
        showPageCorners: true,
        disableFlipByClick: false,
      });

      pf.loadFromHTML(pageNodes);
      pf.on('flip', (e) => {
        const idx = Number(e.data) || 0;
        setPageIndex(idx);
        setPeelProgress(0);
      });

      pageFlipRef.current = pf;

      if (isPdfFlipMode && pdfDoc) {
        const initialGlobal = pdfWindowStart + Math.max(0, startPg);
        const winEnd = Math.min(pdfNumPages, pdfWindowStart + PDF_WINDOW_SIZE - 1);
        for (let offset = -1; offset <= 2; offset++) {
          const p = initialGlobal + offset;
          if (p >= pdfWindowStart && p <= winEnd) {
            void renderPdfPageToCanvas(pdfDoc, p);
          }
        }
      }
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(initRaf);
      if (pageFlipRef.current) {
        try {
          pageFlipRef.current.destroy();
        } catch {
          // Ignore
        }
        pageFlipRef.current = null;
      }
    };
  }, [
    open,
    selectedBook,
    paginatedTextPages,
    builtWaveLordBook,
    darkPaper,
    fontSize,
    pdfViewMode,
    pdfDoc,
    pdfNumPages,
    pdfWindowStart,
  ]);

  if (!open) return null;

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const openBookWithPull = (book: LibraryBook) => {
    setPullingId(book.id);
    if (pullTimerRef.current) clearTimeout(pullTimerRef.current);
    pullTimerRef.current = window.setTimeout(() => {
      setPullingId(null);
      initBookOpenState(book);
    }, 340);
  };

  const jumpToPdfPage = (rawPage: number) => {
    if (!pdfNumPages) return;
    const clamped = Math.max(1, Math.min(pdfNumPages, Math.round(rawPage)));
    const newWinStart = Math.floor((clamped - 1) / PDF_WINDOW_SIZE) * PDF_WINDOW_SIZE + 1;
    const newLocalIdx = clamped - newWinStart;
    if (newWinStart === pdfWindowStart && pageFlipRef.current) {
      setPageIndex(newLocalIdx);
      try {
        pageFlipRef.current.turnToPage(newLocalIdx);
      } catch {
        // Ignore
      }
    } else {
      setPdfWindowStart(newWinStart);
      setPageIndex(newLocalIdx);
    }
    setPdfPageInput(String(clamped));
    setTocDrawerOpen(false);
  };

  const jumpToWaveLordBookPage = (bookPageNum: number) => {
    if (!builtWaveLordBook) return;
    const clamped = Math.max(1, Math.min(builtWaveLordBook.totalBookPages, Math.round(bookPageNum)));
    const targetIdx = clamped - 1;
    setPageIndex(targetIdx);
    setTocDrawerOpen(false);
    try {
      pageFlipRef.current?.turnToPage(targetIdx);
    } catch {
      // Ignore
    }
  };

  const jumpToWaveLordSpecial = (target: 'front' | 'intro' | 'toc' | 'back') => {
    if (!builtWaveLordBook) return;
    const pageNum =
      target === 'front'
        ? builtWaveLordBook.frontCoverPageNum
        : target === 'intro'
        ? builtWaveLordBook.introPageNum
        : target === 'toc'
        ? builtWaveLordBook.tocStartPageNum
        : builtWaveLordBook.backCoverPageNum;
    jumpToWaveLordBookPage(pageNum);
  };

  const handleStageTocCapture = (e: React.SyntheticEvent<HTMLDivElement>) => {
    if (!isWaveLordSpecial) return;
    const targetEl = e.target as HTMLElement | null;
    const btn = targetEl?.closest?.('[data-jump-book-page]') as HTMLElement | null;
    if (!btn) return;
    e.stopPropagation();
    e.preventDefault();
    if (e.type === 'click') {
      const pageAttr = Number(btn.getAttribute('data-jump-book-page'));
      if (Number.isFinite(pageAttr) && pageAttr >= 1) {
        jumpToWaveLordBookPage(pageAttr);
      }
    }
  };

  // Slow Corner Peel Scrubber: drives PageFlip's FlipController.fold() millimeter-by-millimeter
  const applySlowPeelAtFraction = (fractionFromRight: number) => {
    const pf = pageFlipRef.current;
    if (!pf) return;
    const clamped = Math.max(0.01, Math.min(0.99, fractionFromRight));
    setPeelProgress(Math.round(clamped * 100));

    try {
      const rect = pf.getBoundsRect();
      const ctrl = pf.getFlipController();
      const startX = rect.left + rect.width - 8;
      const endX = rect.left - rect.pageWidth + 8;
      const x = startX + (endX - startX) * clamped;
      const y = Math.max(12, rect.top + rect.height - 28);
      ctrl.fold({ x, y });
    } catch {
      // Ignore fold boundary exceptions
    }
  };

  const releaseSlowPeel = () => {
    if (!isPeelDraggingRef.current) return;
    isPeelDraggingRef.current = false;
    const pf = pageFlipRef.current;
    if (pf) {
      try {
        pf.getFlipController().stopMove();
      } catch {
        // Ignore
      }
    }
    setPeelProgress(0);
  };

  const handlePeelTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = peelTrackRef.current;
    const pf = pageFlipRef.current;
    if (!el || !pf || pageIndex >= totalPages - 1) return;
    e.preventDefault();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    isPeelDraggingRef.current = true;
    const box = el.getBoundingClientRect();
    const frac = 1 - (e.clientX - box.left) / Math.max(1, box.width);
    applySlowPeelAtFraction(frac);
  };

  const handlePeelTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPeelDraggingRef.current || !peelTrackRef.current) return;
    const box = peelTrackRef.current.getBoundingClientRect();
    const frac = 1 - (e.clientX - box.left) / Math.max(1, box.width);
    applySlowPeelAtFraction(frac);
  };

  const toggleReadAloud = () => {
    if (!selectedBook || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      stopSpeech();
      return;
    }
    let text = '';
    if (isWaveLordSpecial && builtWaveLordBook) {
      const bodyIdx = pageIndex - 6;
      if (pageIndex <= 0) {
        text = 'Wave Lord Poetry. Dominus Undarum. Carmina Undarum. By Viresh Singh, Wavelord.';
      } else if (pageIndex === 1) {
        text = 'Introduction to Wave Lord Poetry, featuring Triptych Verse, 60 original poems from the Blue Book, 13 personal works, and the Master Poetry Codex.';
      } else if (pageIndex < 6) {
        text = 'Table of Contents. Tap any title on the page to jump directly to that poem.';
      } else if (bodyIdx >= 0 && bodyIdx < builtWaveLordBook.pages.length) {
        const pg = builtWaveLordBook.pages[bodyIdx];
        text = `${pg.title}. ${pg.body}`;
      } else {
        text = 'Original poems by Viresh Singh, Wavelord. 60 poems plus Triptych Verse invented 2025.';
      }
    } else {
      const chapterIdx = pageIndex - 2;
      text =
        pageIndex <= 1
          ? `${selectedBook.title}, by ${selectedBook.author}. Velumiratio's Castle Library Edition.`
          : paginatedTextPages[chapterIdx] || paginatedTextPages[0] || '';
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.94;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  };

  const handleSaveProgress = () => {
    if (!selectedBook) return;
    const savedIndex = isPdfBook ? Math.max(0, globalPdfPage - 1) : pageIndex;
    localStorage.setItem(`velumiratio_book_${selectedBook.id}`, String(savedIndex));
    setSavedNotice(
      isPdfBook
        ? `Reading progress saved at page ${savedIndex + 1}.`
        : 'Reading progress saved.'
    );
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setUpError(null);
    const cleanDefaultTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    const title = upTitle.trim() || cleanDefaultTitle || 'Untitled Folio';
    const author = upAuthor.trim() || 'Uploaded Manuscript';

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isText =
      file.type.startsWith('text/') || /\.(txt|md)$/i.test(file.name);

    if (!isPdf && !isText) {
      setUpError('Please upload a .pdf, .txt, or .md file.');
      return;
    }

    const cover: BookCoverStyle = {
      leatherType: upLeather,
      motif: 'castle',
    };

    if (isPdf) {
      let pdfUrl = '';
      if (file.size < 1_500_000) {
        try {
          pdfUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Failed to read PDF'));
            reader.readAsDataURL(file);
          });
        } catch {
          // Fall back to ObjectURL below
        }
      }
      if (!pdfUrl) {
        pdfUrl = URL.createObjectURL(file);
      }
      const newBook: LibraryBook = {
        id: `pdf-${Date.now()}`,
        title,
        author,
        editionNote: "Velumiratio's Castle Uploaded PDF Folio",
        cover,
        pages: ['Uploaded PDF Edition'],
        pdfUrl,
        isUploaded: true,
      };
      onUploadBook(newBook);
      setUploadOpen(false);
      setUpTitle('');
      setUpAuthor('');
      setSelectedBookId(newBook.id);
    } else {
      const rawText = await file.text();
      const chunks: string[] = [];
      const words = rawText.split(/\s+/);
      for (let i = 0; i < words.length; i += 140) {
        chunks.push(words.slice(i, i + 140).join(' '));
      }
      const newBook: LibraryBook = {
        id: `txt-${Date.now()}`,
        title,
        author,
        editionNote: "Velumiratio's Castle Uploaded Folio",
        cover,
        pages: chunks.length > 0 ? chunks : ['(Empty document)'],
        isUploaded: true,
      };
      onUploadBook(newBook);
      setUploadOpen(false);
      setUpTitle('');
      setUpAuthor('');
      setSelectedBookId(newBook.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-5xl bg-[#110E0C] border border-[#D4AF37]/45 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 sm:py-4 border-b border-[#D4AF37]/25 bg-[#0C0A08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <GothicWMonogram size={30} className="shrink-0" />
            <div className="min-w-0">
              <h2 className="font-serif-display text-lg sm:text-2xl text-[#F5EFE4] font-semibold truncate">
                Velumiratio&apos;s Castle Library
              </h2>
              <p className="text-[11px] sm:text-xs text-[#A99E8D] truncate">
                StPageFlip tactile parchment reader · Drag corners or peel slowly below
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeech();
              onClose();
            }}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1C1713] border border-[#D4AF37]/30 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37] shrink-0"
            aria-label="Close Library"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Shelf View vs Open Book Reader */}
        {!selectedBook ? (
          <div className="p-4 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#D4AF37]/20">
              <p className="text-xs text-[#CFC5B6]">
                Showing <strong className="text-[#EBD078]">{visibleBooks.length}</strong> leather-bound &amp; full PDF folios (Dostoevsky, Poe, Ovid, Shelley, Wilde, Stoker, Austen, Doyle &amp; your uploads).
              </p>
              <button
                type="button"
                onClick={() => setUploadOpen((v) => !v)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#E7C658]"
              >
                <Plus className="w-4 h-4" />
                <span>Upload PDF / Book</span>
              </button>
            </div>

            {uploadOpen && (
              <div className="bg-[#18130E] border border-[#D4AF37]/40 rounded-2xl p-4 space-y-3">
                <p className="text-xs font-semibold text-[#EBD078]">
                  Add Your Own PDF or Text Manuscript to the Castle Shelf
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    placeholder="Book Title (optional)"
                    value={upTitle}
                    onChange={(e) => setUpTitle(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-[#0A0A0A] border border-white/15 text-xs text-[#F5EFE4]"
                  />
                  <input
                    type="text"
                    placeholder="Author Name (optional)"
                    value={upAuthor}
                    onChange={(e) => setUpAuthor(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-[#0A0A0A] border border-white/15 text-xs text-[#F5EFE4]"
                  />
                  <select
                    value={upLeather}
                    onChange={(e) => setUpLeather(e.target.value as BookCoverStyle['leatherType'])}
                    className="min-h-[40px] px-3 rounded-xl bg-[#0A0A0A] border border-white/15 text-xs text-[#F5EFE4]"
                  >
                    <option value="black-leather">Black Leather + Gold W</option>
                    <option value="blood-red-leather">Blood-Red Leather + Gold W</option>
                    <option value="dark-wood-leather">Dark Wood Leather + Gold W</option>
                  </select>
                </div>

                {upError && <p className="text-xs text-red-400">{upError}</p>}

                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>Choose PDF or TXT File</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf,text/plain,.txt,.md"
                      onChange={(e) => handleFileUpload(e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setUploadOpen(false)}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-[#221C16] text-xs text-[#CFC5B6]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {visibleBooks.map((book) => {
                const isPulling = pullingId === book.id;
                return (
                  <div key={book.id} className="relative group">
                    <button
                      type="button"
                      onClick={() => openBookWithPull(book)}
                      className="w-full text-left focus:outline-none"
                    >
                      <div
                        className={`aspect-[3/4] w-full transition-all duration-500 ease-out ${
                          isPulling
                            ? '-translate-y-4 scale-105 rotate-[-1.5deg]'
                            : 'group-hover:-translate-y-2.5 group-hover:scale-[1.03]'
                        }`}
                      >
                        <BookCoverArt
                          title={book.title}
                          author={book.author}
                          cover={book.cover}
                          coverImageUrl={book.coverImageUrl}
                          customCover={book.customCover}
                          compact
                        />
                      </div>
                      <p className="mt-2 text-[11px] text-[#D4AF37] text-center truncate">
                        {book.pdfUrl
                          ? book.pageCount
                            ? `${book.pageCount.toLocaleString()} pp · Page-Flip / PDF`
                            : 'PDF Folio · Page-Flip / PDF'
                          : book.customCover === 'wavelord-poetry'
                          ? 'Text Edition · 60 Poems + Triptych'
                          : 'Tap to Pull & Peel'}
                      </p>
                    </button>

                    {book.isUploaded && (
                      <button
                        type="button"
                        onClick={() => onDeleteUploadedBook(book.id)}
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/75 text-[#F4CDD2] hover:text-red-400 border border-white/15"
                        title="Remove uploaded book"
                        aria-label={`Remove ${book.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-3 sm:p-5 space-y-3 max-h-[86vh] overflow-y-auto">
            {/* Reader Controls Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#D4AF37]/20">
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setSelectedBookId(null);
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1C1713] border border-[#D4AF37]/30 text-xs text-[#EAE2D3] hover:border-[#D4AF37]"
              >
                ← Shelf
              </button>

              {isPdfBook ? (
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <div className="flex items-center bg-[#1C1713] border border-[#D4AF37]/35 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setPdfViewMode('page-flip')}
                      className={`min-h-[36px] px-2.5 text-[11px] sm:text-xs flex items-center gap-1 transition ${
                        pdfViewMode === 'page-flip'
                          ? 'bg-[#D4AF37] text-[#0A0A0A] font-semibold'
                          : 'text-[#EAE2D3] hover:bg-[#28211B]'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Page-Flip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfViewMode('pdf')}
                      className={`min-h-[36px] px-2.5 text-[11px] sm:text-xs flex items-center gap-1 transition ${
                        pdfViewMode === 'pdf'
                          ? 'bg-[#D4AF37] text-[#0A0A0A] font-semibold'
                          : 'text-[#EAE2D3] hover:bg-[#28211B]'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>PDF View</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDarkPaper((v) => !v)}
                    className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#1C1713] border border-[#D4AF37]/30 text-[11px] sm:text-xs text-[#EAE2D3] flex items-center gap-1 hover:border-[#D4AF37]"
                  >
                    {darkPaper ? (
                      <Sun className="w-3.5 h-3.5 text-[#D4AF37]" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-[#D4AF37]" />
                    )}
                    <span>{darkPaper ? 'Light' : 'Dark'}</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {isWaveLordSpecial && (
                    <button
                      type="button"
                      onClick={() => setTocDrawerOpen((v) => !v)}
                      className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs flex items-center gap-1 transition ${
                        tocDrawerOpen
                          ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37] font-semibold'
                          : 'bg-[#10253A] text-[#F5DF98] border-[#D4AF37]/50 hover:border-[#D4AF37]'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Contents</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setDarkPaper((v) => !v)}
                    className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#1C1713] border border-[#D4AF37]/30 text-[11px] sm:text-xs text-[#EAE2D3] flex items-center gap-1 hover:border-[#D4AF37]"
                  >
                    {darkPaper ? (
                      <Sun className="w-3.5 h-3.5 text-[#D4AF37]" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-[#D4AF37]" />
                    )}
                    <span>{darkPaper ? 'Light' : 'Dark'}</span>
                  </button>

                  <div className="flex items-center bg-[#1C1713] border border-[#D4AF37]/30 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setFontSize((s) => Math.max(12, s - 1))}
                      className="min-h-[36px] px-2.5 text-xs text-[#EAE2D3] hover:bg-[#28211B]"
                    >
                      A-
                    </button>
                    <span className="px-1.5 text-[11px] font-mono-tabular text-[#D4AF37]">
                      {fontSize}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFontSize((s) => Math.min(22, s + 1))}
                      className="min-h-[36px] px-2.5 text-xs text-[#EAE2D3] hover:bg-[#28211B]"
                    >
                      A+
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={toggleReadAloud}
                    className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs flex items-center gap-1 transition ${
                      speaking
                        ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                        : 'bg-[#1C1713] text-[#EAE2D3] border-[#D4AF37]/30 hover:border-[#D4AF37]'
                    }`}
                  >
                    {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{speaking ? 'Stop' : 'Read'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveProgress}
                    className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#241B14] border border-[#D4AF37]/45 text-[11px] sm:text-xs text-[#F2DF9F] flex items-center gap-1 hover:bg-[#31241A]"
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              )}
            </div>

            {savedNotice && (
              <p className="text-xs text-[#EBD078] text-center">{savedNotice}</p>
            )}

            {/* Quick-Jump Table of Contents Panel for Wave Lord Poetry (Triptych + All 60 Poems + Bonus + Covers) */}
            {isWaveLordSpecial && builtWaveLordBook && tocDrawerOpen && (
              <div className="bg-[#0B1522] border border-[#D4AF37]/45 rounded-xl p-3 sm:p-4 space-y-3 max-h-[52vh] overflow-y-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#D4AF37]/25">
                  <div>
                    <p className="text-xs font-serif-display font-bold text-[#F8E6A6]">
                      Wave Lord Poetry — Dominus Undarum / Carmina Undarum
                    </p>
                    <p className="text-[10px] text-[#9AD0E4]">
                      Tap any section or poem to jump straight inside the Page-Flip text reader ({builtWaveLordBook.totalBookPages} pages)
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => jumpToWaveLordSpecial('front')}
                      className="px-2.5 py-1 rounded-lg bg-[#15283C] border border-[#D4AF37]/40 text-[10px] text-[#F5DF98]"
                    >
                      Front Cover
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToWaveLordSpecial('intro')}
                      className="px-2.5 py-1 rounded-lg bg-[#15283C] border border-[#D4AF37]/40 text-[10px] text-[#F5DF98]"
                    >
                      Intro
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToWaveLordSpecial('toc')}
                      className="px-2.5 py-1 rounded-lg bg-[#15283C] border border-[#D4AF37]/40 text-[10px] text-[#F5DF98]"
                    >
                      TOC
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToWaveLordSpecial('back')}
                      className="px-2.5 py-1 rounded-lg bg-[#15283C] border border-[#D4AF37]/40 text-[10px] text-[#F5DF98]"
                    >
                      Back Cover
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37] font-semibold mb-1.5">
                    Triptych Verse™ (First)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {builtWaveLordBook.triptychToc.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => jumpToWaveLordBookPage(entry.pageNum)}
                        className="text-left px-2.5 py-1.5 rounded-lg bg-[#102032] border border-[#D4AF37]/30 hover:border-[#D4AF37] text-[11px] text-[#F5EFE4] flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{entry.label}</span>
                        <span className="text-[10px] font-mono-tabular text-[#EBD078] shrink-0">p.{entry.pageNum}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37] font-semibold mb-1.5">
                    From the Blue Book — All 60 Poems
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1">
                    {builtWaveLordBook.blueBookToc.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => jumpToWaveLordBookPage(entry.pageNum)}
                        className="text-left px-2 py-1 rounded-lg bg-[#0E1926] hover:bg-[#172A40] border border-white/10 text-[11px] text-[#EAE2D3] flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{entry.label}</span>
                        <span className="text-[10px] font-mono-tabular text-[#D4AF37] shrink-0">p.{entry.pageNum}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37] font-semibold mb-1.5">
                      My Poems (13)
                    </p>
                    <div className="grid grid-cols-1 gap-1">
                      {builtWaveLordBook.myPoemsToc.map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => jumpToWaveLordBookPage(entry.pageNum)}
                          className="text-left px-2 py-1 rounded-lg bg-[#0E1926] hover:bg-[#172A40] border border-white/10 text-[11px] text-[#EAE2D3] flex items-center justify-between gap-2"
                        >
                          <span className="truncate">{entry.label}</span>
                          <span className="text-[10px] font-mono-tabular text-[#D4AF37] shrink-0">p.{entry.pageNum}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37] font-semibold mb-1.5">
                      Master Poetry Codex (Edited)
                    </p>
                    <div className="grid grid-cols-1 gap-1">
                      {builtWaveLordBook.codexToc.map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => jumpToWaveLordBookPage(entry.pageNum)}
                          className="text-left px-2 py-1 rounded-lg bg-[#0E1926] hover:bg-[#172A40] border border-white/10 text-[11px] text-[#EAE2D3] flex items-center justify-between gap-2"
                        >
                          <span className="truncate">{entry.label}</span>
                          <span className="text-[10px] font-mono-tabular text-[#D4AF37] shrink-0">p.{entry.pageNum}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PDF Folio Viewer vs MIT StPageFlip Book Canvas */}
            {selectedBook.pdfUrl && pdfViewMode === 'pdf' ? (
              <div className="space-y-3">
                <div className="bg-[#18130E] border border-[#D4AF37]/35 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5EFE4] truncate">
                        {selectedBook.title}
                      </p>
                      <p className="text-[11px] text-[#A99E8D] truncate">
                        {selectedBook.author}
                        {pdfNumPages > 0 ? ` · ${pdfNumPages.toLocaleString()} pages` : ''}
                      </p>
                    </div>
                  </div>
                  <a
                    href={selectedBook.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={`${selectedBook.title}.pdf`}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open / Download PDF</span>
                  </a>
                </div>
                <iframe
                  title={selectedBook.title}
                  src={selectedBook.pdfUrl}
                  className="w-full h-[60vh] min-h-[360px] rounded-xl border border-[#D4AF37]/35 bg-white"
                />
              </div>
            ) : (
              <div className="space-y-2.5">
                {isPdfBook && (
                  <div className="bg-[#18130E] border border-[#D4AF37]/25 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-[#CFC5B6] truncate">
                      <strong className="text-[#EBD078]">{selectedBook.title}</strong> · {selectedBook.author}
                      {pdfNumPages > 0 ? ` · ${pdfNumPages.toLocaleString()} pages total` : ''}
                    </p>
                    <a
                      href={selectedBook.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={`${selectedBook.title}.pdf`}
                      className="text-[11px] text-[#D4AF37] hover:underline flex items-center gap-1 shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Download PDF</span>
                    </a>
                  </div>
                )}

                {isPdfBook && pdfLoading && (
                  <div className="bg-[#0B0908] border border-[#D4AF37]/25 rounded-2xl p-10 text-center text-xs text-[#EBD078]">
                    Opening complete PDF folio inside Page-Flip reader…
                  </div>
                )}

                {isPdfBook && pdfError && (
                  <div className="bg-[#1C1212] border border-red-400/35 rounded-2xl p-6 text-center space-y-2">
                    <p className="text-xs text-red-200">{pdfError}</p>
                    <button
                      type="button"
                      onClick={() => setPdfViewMode('pdf')}
                      className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs"
                    >
                      Open in PDF View
                    </button>
                  </div>
                )}

                {/* StPageFlip Interactive Container (touch-none ensures finger drags curl corners instead of scrolling!) */}
                <div
                  className={`bg-[#0B0908] border border-[#D4AF37]/25 rounded-2xl p-2 sm:p-4 flex justify-center overflow-hidden touch-none select-none ${
                    isPdfBook && (pdfLoading || pdfError) ? 'hidden' : ''
                  }`}
                >
                  <div
                    ref={bookStageRef}
                    onPointerDownCapture={handleStageTocCapture}
                    onClickCapture={handleStageTocCapture}
                    className="w-full max-w-[820px] touch-none select-none [&_.stf\_\_parent]:touch-none"
                  />
                </div>

                {/* Tactile Slow Page Peel Scrubber */}
                <div className="bg-[#16120E] border border-[#D4AF37]/25 rounded-xl px-3 py-2 flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#D4AF37] shrink-0">
                    <Hand className="w-3.5 h-3.5" />
                    <span className="font-medium">Slow Peel</span>
                  </div>
                  <div
                    ref={peelTrackRef}
                    onPointerDown={handlePeelTrackPointerDown}
                    onPointerMove={handlePeelTrackPointerMove}
                    onPointerUp={releaseSlowPeel}
                    onPointerCancel={releaseSlowPeel}
                    className={`relative flex-1 h-7 rounded-lg bg-[#0B0908] border border-[#D4AF37]/30 touch-none select-none flex items-center justify-center overflow-hidden ${
                      pageIndex >= totalPages - 1 ? 'opacity-40 cursor-not-allowed' : 'cursor-ew-resize'
                    }`}
                  >
                    <div
                      className="absolute right-0 top-0 bottom-0 bg-[#D4AF37]/25 pointer-events-none transition-[width] duration-75"
                      style={{ width: `${peelProgress}%` }}
                    />
                    <span className="relative z-10 text-[10px] sm:text-[11px] text-[#C7BCAE] pointer-events-none px-2 truncate">
                      {pageIndex >= totalPages - 1
                        ? isPdfBook && pdfWindowEnd < pdfNumPages
                          ? 'Tap Next to turn to next chapter spread'
                          : 'Final Folio Reached'
                        : peelProgress > 0
                        ? `Peeling ${peelProgress}% · Release past 50% to turn`
                        : '← Drag slowly from right to left to peel corner & peek'}
                    </span>
                  </div>
                </div>

                {/* Page Flip Navigation Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeech();
                      if (isPdfBook && pageIndex <= 0 && pdfWindowStart > 1) {
                        jumpToPdfPage(pdfWindowStart - 1);
                      } else {
                        pageFlipRef.current?.flipPrev('bottom');
                      }
                    }}
                    disabled={isPdfBook && pdfWindowStart <= 1 && pageIndex <= 0}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1A1511] border border-[#D4AF37]/35 text-xs text-[#F5EFE4] flex items-center gap-1 hover:border-[#D4AF37] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4 text-[#D4AF37]" />
                    <span>Prev</span>
                  </button>

                  {isPdfBook && pdfNumPages > 0 ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const num = Number(pdfPageInput);
                        if (Number.isFinite(num)) jumpToPdfPage(num);
                      }}
                      className="flex items-center gap-1.5 text-[11px] sm:text-xs font-mono-tabular text-[#D4AF37]"
                    >
                      <span>Page</span>
                      <input
                        type="number"
                        min={1}
                        max={pdfNumPages}
                        value={pdfPageInput}
                        onChange={(e) => setPdfPageInput(e.target.value)}
                        className="w-16 h-8 px-1.5 text-center rounded-lg bg-[#0A0A0A] border border-[#D4AF37]/40 text-[#F5EFE4]"
                        aria-label="Jump to page number"
                      />
                      <span>/ {pdfNumPages.toLocaleString()}</span>
                      <button
                        type="submit"
                        className="h-8 px-2.5 rounded-lg bg-[#241C14] border border-[#D4AF37]/40 text-[11px] text-[#EBD078] hover:border-[#D4AF37]"
                      >
                        Go
                      </button>
                    </form>
                  ) : (
                    <span className="text-[11px] sm:text-xs font-mono-tabular text-[#D4AF37] text-center">
                      {isWaveLordSpecial && pageIndex === 0
                        ? 'Page 1 · Front Cover'
                        : isWaveLordSpecial && pageIndex === 1
                        ? 'Page 2 · Introduction'
                        : isWaveLordSpecial && pageIndex >= 2 && pageIndex <= 5
                        ? `Page ${pageIndex + 1} · TOC ${pageIndex - 1} / 4`
                        : isWaveLordSpecial && pageIndex === totalPages - 1
                        ? `Page ${totalPages} · Back Cover`
                        : `Page ${pageIndex + 1} / ${totalPages}`}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      stopSpeech();
                      if (isPdfBook && pageIndex >= totalPages - 1 && pdfWindowEnd < pdfNumPages) {
                        jumpToPdfPage(pdfWindowEnd + 1);
                      } else {
                        pageFlipRef.current?.flipNext('bottom');
                      }
                    }}
                    disabled={isPdfBook ? globalPdfPage >= pdfNumPages : pageIndex >= totalPages - 1}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1A1511] border border-[#D4AF37]/35 text-xs text-[#F5EFE4] flex items-center gap-1 hover:border-[#D4AF37] disabled:opacity-40"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4 text-[#D4AF37]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
