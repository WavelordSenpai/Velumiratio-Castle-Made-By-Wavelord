import type { LibraryBook } from '../types';
import {
  TRIPTYCH_VERSE_TEXT,
  WAVE_LORD_CODEX_SECTIONS,
  WAVE_LORD_MY_POEMS_13,
  WAVE_LORD_POEMS_60,
} from './waveLordPoetryContent';

export const WAVE_LORD_POETRY_BOOK_ID = 'wave-lord-poetry';
export const WAVE_LORD_COVER_ART_URL = '/assets/covers/wavelord_poetry_epic.jpg';

export interface PoetryTocEntry {
  id: string;
  label: string;
  /** 1-indexed reader page number inside the built StPageFlip book */
  pageNum: number;
  note?: string;
}

export interface WaveLordTextPage {
  kind: 'triptych' | 'poem' | 'my-poem' | 'codex';
  sectionLabel: string;
  title: string;
  subtitle?: string;
  body: string;
  /** 1-indexed continuation index if a long poem spans multiple pages */
  partIndex: number;
  partTotal: number;
  /** Entry ID that starts on this page (used to build exact TOC page numbers) */
  anchorId?: string;
  /** 1-indexed overall book page number (Front Cover = 1, Intro = 2, TOC = 3..6, Body = 7..) */
  bookPageNum: number;
}

export interface BuiltWaveLordBook {
  pages: WaveLordTextPage[];
  triptychToc: PoetryTocEntry[];
  blueBookToc: PoetryTocEntry[];
  myPoemsToc: PoetryTocEntry[];
  codexToc: PoetryTocEntry[];
  /** Total pages including Front Cover (1), Intro (1), TOC (4), Body (pages.length), Back Cover (1) */
  totalBookPages: number;
  frontCoverPageNum: number;
  introPageNum: number;
  tocStartPageNum: number;
  backCoverPageNum: number;
}

/** Pure text-built LibraryBook entry — NO pdfUrl embedded, Admin Mode ONLY. */
export const WAVE_LORD_POETRY_BOOK: LibraryBook = {
  id: WAVE_LORD_POETRY_BOOK_ID,
  title: 'Wave Lord Poetry',
  author: 'Viresh Singh / Wavelord™',
  editionNote: 'Dominus Undarum · Carmina Undarum · Private Admin Edition (MMXXV)',
  cover: {
    leatherType: 'black-leather',
    motif: 'castle',
  },
  pages: ['Wave Lord Poetry — Dominus Undarum / Carmina Undarum'],
  adminOnly: true,
  customCover: 'wavelord-poetry',
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Split a long poem/section body across multiple cleanly fitting page chunks
 * without ever cutting off a line mid-sentence or overflowing the page stage.
 */
function paginatePoemLines(
  rawBody: string,
  maxLinesPerFirstPage: number,
  maxLinesPerNextPage: number,
  maxCharsPerVisualLine: number
): string[] {
  const normalized = rawBody.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [''];

  const rawLines = normalized.split('\n');
  const visualUnits = (line: string): number => {
    const trimmed = line.trim();
    if (!trimmed) return 0.6;
    return Math.max(1, Math.ceil(trimmed.length / maxCharsPerVisualLine));
  };

  const chunks: string[] = [];
  let buf: string[] = [];
  let used = 0;
  let limit = maxLinesPerFirstPage;

  const flush = () => {
    while (buf.length > 0 && buf[buf.length - 1].trim() === '') buf.pop();
    while (buf.length > 0 && buf[0].trim() === '') buf.shift();
    if (buf.length > 0) {
      chunks.push(buf.join('\n'));
    }
    buf = [];
    used = 0;
    limit = maxLinesPerNextPage;
  };

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed && buf.length === 0) continue;

    const cost = visualUnits(line);
    if (buf.length > 0 && used + cost > limit) {
      flush();
      if (!trimmed) continue;
    }

    // Extremely long single prose line fallback: split by words
    if (trimmed.length > maxCharsPerVisualLine * (limit - 1)) {
      const words = trimmed.split(/\s+/);
      let lineBuf = '';
      for (const w of words) {
        const cand = lineBuf ? `${lineBuf} ${w}` : w;
        if (used + Math.ceil(cand.length / maxCharsPerVisualLine) > limit && (buf.length > 0 || lineBuf)) {
          if (lineBuf) buf.push(lineBuf);
          lineBuf = '';
          flush();
        }
        if (cand.length > maxCharsPerVisualLine * 2 && lineBuf) {
          buf.push(lineBuf);
          used += Math.ceil(lineBuf.length / maxCharsPerVisualLine);
          lineBuf = w;
        } else {
          lineBuf = cand;
        }
      }
      if (lineBuf) {
        buf.push(lineBuf);
        used += Math.ceil(lineBuf.length / maxCharsPerVisualLine);
      }
      continue;
    }

    buf.push(line);
    used += cost;
  }

  flush();
  return chunks.length > 0 ? chunks : [''];
}

export const WAVELORD_TOC_PAGE_COUNT = 4; // TOC I..IV
export const WAVELORD_FRONT_MATTER_PAGES = 1 + 1 + WAVELORD_TOC_PAGE_COUNT; // Front Cover (1) + Intro (1) + TOC (4) = 6

/**
 * Builds the ENTIRE Wave Lord Poetry book purely from extracted text in the EXACT required order:
 * Page 1: Front Cover
 * Page 2: Introduction
 * Pages 3–6: Table of Contents (exact computed page numbers!)
 * Pages 7+: Triptych Verse™ section first → All 60 Blue Book poems in order → My Poems (13) → Master Poetry Codex
 * Last Page: Back Cover (BACK ONLY, never at front)
 */
export function buildWaveLordBook(fontSize: number): BuiltWaveLordBook {
  const scale = 12.2 / Math.max(10.5, Math.min(18, fontSize));
  const maxCharsPerVisualLine = Math.max(24, Math.floor(42 * scale));
  const maxLinesFirst = Math.max(10, Math.floor(19.5 * scale));
  const maxLinesCont = Math.max(12, Math.floor(22.5 * scale));

  const pages: WaveLordTextPage[] = [];
  const triptychToc: PoetryTocEntry[] = [];
  const blueBookToc: PoetryTocEntry[] = [];
  const myPoemsToc: PoetryTocEntry[] = [];
  const codexToc: PoetryTocEntry[] = [];

  const pushEntry = (
    kind: WaveLordTextPage['kind'],
    sectionLabel: string,
    title: string,
    subtitle: string | undefined,
    body: string,
    anchorId: string,
    tocTarget: PoetryTocEntry[],
    tocLabel: string,
    tocNote?: string
  ) => {
    const chunks = paginatePoemLines(body, maxLinesFirst, maxLinesCont, maxCharsPerVisualLine);
    const startBookPage = WAVELORD_FRONT_MATTER_PAGES + pages.length + 1; // 1-indexed
    tocTarget.push({
      id: anchorId,
      label: tocLabel,
      pageNum: startBookPage,
      note: tocNote,
    });
    chunks.forEach((chunk, i) => {
      pages.push({
        kind,
        sectionLabel,
        title,
        subtitle: i === 0 ? subtitle : undefined,
        body: chunk,
        partIndex: i + 1,
        partTotal: chunks.length,
        anchorId: i === 0 ? anchorId : undefined,
        bookPageNum: WAVELORD_FRONT_MATTER_PAGES + pages.length + 1,
      });
    });
  };

  // 1. TRIPTYCH VERSE™ SECTION FIRST (Definition + Original Ascent/Fall/Rebirth + Breakdown + Simple Example)
  pushEntry(
    'triptych',
    'Triptych Verse™ · Invented 2025',
    'Triptych Verse™',
    'Original Poetic Form by Viresh Singh (Wavelord™)',
    TRIPTYCH_VERSE_TEXT,
    'triptych-verse',
    triptychToc,
    'Triptych Verse™ — Definition, Original & Breakdown',
    '3×3 form'
  );

  // 2. ALL 60 POEMS FROM THE BLUE BOOK IN EXACT ORDER (duplicates preserved: Farewell ×2, Death's Embrace ×2)
  for (const poem of WAVE_LORD_POEMS_60) {
    const displayTitle = `${poem.number}. ${poem.title}`;
    pushEntry(
      'poem',
      'From the Blue Book · 60 Original Poems',
      displayTitle,
      undefined,
      poem.body,
      poem.id,
      blueBookToc,
      displayTitle
    );
  }

  // 3. MY POEMS (13)
  for (const mp of WAVE_LORD_MY_POEMS_13) {
    pushEntry(
      'my-poem',
      'My Poems (13)',
      mp.title,
      'Personal Works · Viresh Singh (Wavelord™)',
      mp.body,
      mp.id,
      myPoemsToc,
      mp.title
    );
  }

  // 4. MASTER POETRY CODEX (Edited Versions 1–23)
  for (const cx of WAVE_LORD_CODEX_SECTIONS) {
    pushEntry(
      'codex',
      'Master Poetry Codex',
      cx.title,
      'Edited Reference Editions & Editorial Notes',
      cx.body,
      cx.id,
      codexToc,
      cx.title
    );
  }

  const totalBookPages = WAVELORD_FRONT_MATTER_PAGES + pages.length + 1; // +1 for Back Cover

  return {
    pages,
    triptychToc,
    blueBookToc,
    myPoemsToc,
    codexToc,
    totalBookPages,
    frontCoverPageNum: 1,
    introPageNum: 2,
    tocStartPageNum: 3,
    backCoverPageNum: totalBookPages,
  };
}

// Raised embossed antique gold text styling for HTML covers inside StPageFlip
const EMBOSSED_GOLD_TITLE_CSS = [
  'color:#FCE9A6',
  'background:linear-gradient(180deg, #FFF5CC 0%, #E7C458 42%, #B88A1E 74%, #F2D675 100%)',
  '-webkit-background-clip:text',
  'background-clip:text',
  '-webkit-text-fill-color:transparent',
  'filter:drop-shadow(0 2px 1px rgba(0,0,0,0.96)) drop-shadow(0 0 12px rgba(212,175,55,0.48))',
].join(';');

export function buildWaveLordFrontCoverElement(): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.setAttribute('data-density', 'hard');

  const sheet = document.createElement('div');
  sheet.style.cssText = [
    'position:relative',
    'width:100%',
    'height:100%',
    'background:#040A14',
    'color:#F8E6A6',
    'padding:26px 26px 24px',
    'box-sizing:border-box',
    'display:flex',
    'flex-direction:column',
    'justify-content:space-between',
    'align-items:center',
    'text-align:center',
    'font-family:Georgia,serif',
    'box-shadow:inset 18px 0 32px rgba(0,0,0,0.82), inset 0 0 42px rgba(0,0,0,0.58)',
    'overflow:hidden',
    'user-select:none',
    'touch-action:none',
  ].join(';');

  sheet.innerHTML = `
    <img src="${WAVE_LORD_COVER_ART_URL}" alt="" aria-hidden="true"
      style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;filter:brightness(0.86) contrast(1.08) saturate(1.06);" />
    <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(4,10,20,0.72) 0%, rgba(4,10,20,0.28) 28%, rgba(4,10,20,0.58) 56%, rgba(4,10,20,0.82) 100%);pointer-events:none;"></div>
    <div style="position:absolute;inset-y:0;left:12px;top:0;bottom:0;width:2px;background:linear-gradient(180deg, rgba(0,0,0,0.75), rgba(212,175,55,0.45), rgba(0,0,0,0.75));pointer-events:none;"></div>

    <div style="position:relative;z-index:2;margin-top:12px;font-size:8.5px;letter-spacing:0.24em;text-transform:uppercase;color:#F6E39F;text-shadow:0 2px 6px rgba(0,0,0,0.95);font-weight:600;">
      Velumiratio Private Edition · MMXXV
    </div>

    <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;padding:12px 10px;border-radius:10px;background:radial-gradient(ellipse at center, rgba(4,10,20,0.68) 0%, rgba(4,10,20,0.18) 72%, transparent 100%);margin-top:auto;margin-bottom:auto;">
      <h1 style="margin:0;font-size:28px;font-weight:800;letter-spacing:0.12em;line-height:1.12;${EMBOSSED_GOLD_TITLE_CSS}">
        WAVE LORD<br/>POETRY
      </h1>
      <div style="width:128px;height:1.5px;background:linear-gradient(90deg, transparent, #F5DA7F, transparent);margin:2px 0;"></div>
      <div style="font-size:11.5px;letter-spacing:0.20em;text-transform:uppercase;color:#FCEBA8;font-weight:700;text-shadow:0 2px 6px rgba(0,0,0,0.98);">
        DOMINUS UNDARUM
        <div style="font-size:9.5px;letter-spacing:0.09em;text-transform:none;font-style:italic;color:#9FDDF0;font-weight:400;margin-top:1px;text-shadow:0 1px 4px rgba(0,0,0,0.98);">Lord of the Waves</div>
      </div>
      <div style="width:48px;height:1px;background:rgba(212,175,55,0.65);"></div>
      <div style="font-size:11.5px;letter-spacing:0.20em;text-transform:uppercase;color:#FCEBA8;font-weight:700;text-shadow:0 2px 6px rgba(0,0,0,0.98);">
        CARMINA UNDARUM
        <div style="font-size:9.5px;letter-spacing:0.09em;text-transform:none;font-style:italic;color:#9FDDF0;font-weight:400;margin-top:1px;text-shadow:0 1px 4px rgba(0,0,0,0.98);">Songs of the Waves</div>
      </div>
    </div>

    <div style="position:relative;z-index:2;width:100%;display:flex;flex-direction:column;align-items:center;gap:4px;margin-bottom:10px;">
      <div style="width:94px;height:1px;background:linear-gradient(90deg, transparent, #D4AF37, transparent);"></div>
      <div style="font-size:12.5px;letter-spacing:0.12em;color:#FFF2C6;font-weight:700;text-shadow:0 2px 6px rgba(0,0,0,0.98);">
        Viresh Singh <span style="color:#E7C458;">/</span> Wavelord™
      </div>
      <div style="font-size:8px;letter-spacing:0.20em;text-transform:uppercase;color:#E5C562;text-shadow:0 1px 4px rgba(0,0,0,0.98);">
        60 Original Poems · Triptych Verse™
      </div>
    </div>
  `;

  wrapper.appendChild(sheet);
  return wrapper;
}

export function buildWaveLordBackCoverElement(): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.setAttribute('data-density', 'hard');

  const sheet = document.createElement('div');
  sheet.style.cssText = [
    'position:relative',
    'width:100%',
    'height:100%',
    'background:#040A14',
    'color:#F8E6A6',
    'padding:28px 28px 24px',
    'box-sizing:border-box',
    'display:flex',
    'flex-direction:column',
    'justify-content:space-between',
    'align-items:center',
    'text-align:center',
    'font-family:Georgia,serif',
    'box-shadow:inset -16px 0 30px rgba(0,0,0,0.82), inset 0 0 42px rgba(0,0,0,0.68)',
    'overflow:hidden',
    'user-select:none',
    'touch-action:none',
  ].join(';');

  sheet.innerHTML = `
    <img src="${WAVE_LORD_COVER_ART_URL}" alt="" aria-hidden="true"
      style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;filter:brightness(0.50) contrast(1.10) saturate(0.95);transform:scaleX(-1);" />
    <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 42%, rgba(6,16,30,0.72) 0%, rgba(4,10,20,0.86) 80%);pointer-events:none;"></div>

    <div style="position:relative;z-index:2;margin-top:12px;">
      <div style="font-size:11px;letter-spacing:0.20em;text-transform:uppercase;font-weight:700;${EMBOSSED_GOLD_TITLE_CSS}">
        DOMINUS UNDARUM
      </div>
      <div style="font-size:9px;color:#9FDDF0;margin:2px 0;">/</div>
      <div style="font-size:11px;letter-spacing:0.20em;text-transform:uppercase;font-weight:700;${EMBOSSED_GOLD_TITLE_CSS}">
        CARMINA UNDARUM
      </div>
    </div>

    <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:10px;padding:10px 14px;border-radius:10px;background:rgba(4,10,20,0.52);border:1px solid rgba(212,175,55,0.42);">
      <div style="font-size:13.5px;font-weight:700;color:#FCEBA8;letter-spacing:0.05em;line-height:1.4;text-shadow:0 2px 6px rgba(0,0,0,0.95);">
        Original poems by Viresh Singh (Wavelord).
      </div>
      <div style="font-size:11.5px;color:#EDE2CE;line-height:1.55;">
        60 poems + <strong style="color:#F8E6A6;">Triptych Verse™</strong> invented 2025.
      </div>
      <div style="width:74px;height:1px;background:linear-gradient(90deg, transparent, #D4AF37, transparent);"></div>
      <div style="font-size:10px;color:#D6CBB4;line-height:1.58;font-style:italic;max-width:236px;">
        Triptych Verse™ is an original poetic form of three stanzas of three lines each — read horizontally as complete verse, downward by first words, and downward by last words.
      </div>
      <div style="font-size:9px;color:#9FDDF0;letter-spacing:0.06em;">
        From the Blue Book (60) · My Poems (13) · Master Poetry Codex
      </div>
    </div>

    <div style="position:relative;z-index:2;width:100%;display:flex;flex-direction:column;align-items:center;gap:4px;margin-bottom:10px;">
      <div style="font-size:8.5px;letter-spacing:0.20em;text-transform:uppercase;color:#F2D675;font-weight:700;">
        WAVE LORD POETRY — WAVELORD
      </div>
      <div style="font-size:8px;letter-spacing:0.14em;text-transform:uppercase;color:rgba(212,175,55,0.82);">
        © Viresh Singh · All Rights Reserved
      </div>
    </div>
  `;

  wrapper.appendChild(sheet);
  return wrapper;
}

function getSpecialPaperStyle(darkPaper: boolean): string {
  const baseBg = darkPaper
    ? 'linear-gradient(90deg, #0D0A08 0%, #161310 8%, #1C1814 52%, #15120E 94%, #0C0A08 100%)'
    : 'linear-gradient(90deg, #D5BE90 0%, #EFE2C6 7%, #F7EFE0 50%, #EFE1C2 94%, #D2B98A 100%)';
  const fg = darkPaper ? '#ECE2D0' : '#1E150D';
  const border = darkPaper ? 'rgba(212,175,55,0.45)' : 'rgba(145,108,34,0.58)';
  return [
    'position:relative',
    'width:100%',
    'height:100%',
    `background:${baseBg}`,
    `color:${fg}`,
    'padding:20px 20px 15px',
    'box-sizing:border-box',
    `border:1px solid ${border}`,
    'box-shadow:inset 14px 0 22px -12px rgba(45,28,10,0.35), inset -8px 0 16px -10px rgba(45,28,10,0.18)',
    'font-family:Georgia,serif',
    'display:flex',
    'flex-direction:column',
    'justify-content:space-between',
    'overflow:hidden',
    'user-select:none',
    'touch-action:none',
  ].join(';');
}

export function buildWaveLordIntroElement(
  darkPaper: boolean,
  triptychStartPage: number,
  firstPoemPage: number
): HTMLDivElement {
  const wrapper = document.createElement('div');
  const sheet = document.createElement('div');
  const muted = darkPaper ? '#C4B69F' : '#57432B';
  const accent = darkPaper ? '#EBD078' : '#7A5410';
  const boxBg = darkPaper ? 'rgba(212,175,55,0.08)' : 'rgba(145,108,34,0.08)';
  const boxBorder = darkPaper ? 'rgba(212,175,55,0.35)' : 'rgba(145,108,34,0.35)';

  sheet.style.cssText = getSpecialPaperStyle(darkPaper);
  sheet.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:9px;min-height:0;overflow:hidden;">
      <div style="text-align:center;border-bottom:1px solid ${boxBorder};padding-bottom:7px;">
        <div style="font-size:8.5px;letter-spacing:0.22em;text-transform:uppercase;color:${accent};">Page 2 · Introduction</div>
        <div style="font-size:18px;font-weight:700;margin-top:2px;letter-spacing:0.06em;">Wave Lord Poetry</div>
        <div style="font-size:9.5px;font-style:italic;color:${muted};margin-top:2px;">Dominus Undarum · Carmina Undarum</div>
      </div>

      <div style="font-size:10.6px;line-height:1.5;text-align:justify;">
        <strong style="color:${accent};">Who is Wavelord?</strong>
        Viresh Singh — writing as <em>Wavelord™</em> — gathered nearly two decades of raw poems, songs, reflections, and letters into this private collection. Every piece reflects longing, struggle, devotion, defiance, and transformation.
      </div>

      <div style="font-size:10.6px;line-height:1.5;text-align:justify;">
        <strong style="color:${accent};">What is this Book?</strong>
        Built natively as real typeset pages directly from the manuscript text — opening with <strong>Triptych Verse™</strong>, followed by all <strong>60 original poems</strong> from the Blue Book in order, 13 personal works, and the Master Poetry Codex edited editions.
      </div>

      <div style="background:${boxBg};border:1px solid ${boxBorder};border-radius:8px;padding:9px 10px;font-size:10px;line-height:1.45;">
        <div style="font-size:9px;letter-spacing:0.16em;text-transform:uppercase;color:${accent};font-weight:700;margin-bottom:4px;">
          Triptych Verse™ · Invented 2025
        </div>
        <div>Three stanzas of three lines each (3×3), operating on <strong>three levels simultaneously</strong>:</div>
        <ul style="margin:5px 0 0 14px;padding:0;display:flex;flex-direction:column;gap:2px;">
          <li><strong>Horizontal:</strong> Each stanza forms a complete poem.</li>
          <li><strong>Vertical (First Words):</strong> Downward progression (<em>Step · Run · Fly · Fall · Crash · Burn · Rise · Be · Return</em>).</li>
          <li><strong>Vertical (Last Words):</strong> Hidden layered message across line endings.</li>
        </ul>
      </div>

      <div style="display:flex;justify-content:center;gap:7px;margin-top:2px;flex-wrap:wrap;">
        <button type="button" data-jump-book-page="${triptychStartPage}" style="cursor:pointer;padding:6px 10px;border-radius:6px;border:1px solid ${boxBorder};background:${boxBg};color:${accent};font-family:Georgia,serif;font-size:9.8px;font-weight:700;">
          Triptych Verse™ (p.${triptychStartPage}) →
        </button>
        <button type="button" data-jump-book-page="${firstPoemPage}" style="cursor:pointer;padding:6px 10px;border-radius:6px;border:1px solid ${boxBorder};background:${boxBg};color:${accent};font-family:Georgia,serif;font-size:9.8px;font-weight:700;">
          Poem 1 (p.${firstPoemPage}) →
        </button>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;font-size:8px;letter-spacing:0.14em;text-transform:uppercase;color:${muted};padding-top:5px;border-top:1px solid ${boxBorder};">
      <span>Viresh Singh (Wavelord™)</span>
      <span>p.2</span>
    </div>
  `;

  wrapper.appendChild(sheet);
  return wrapper;
}

export function buildWaveLordTocPageElement(
  title: string,
  subtitle: string,
  sections: Array<{ heading: string; entries: PoetryTocEntry[] }>,
  darkPaper: boolean,
  bookPageNum: number
): HTMLDivElement {
  const wrapper = document.createElement('div');
  const sheet = document.createElement('div');
  const muted = darkPaper ? '#B7A994' : '#654F32';
  const accent = darkPaper ? '#EBD078' : '#7A5410';
  const lineCol = darkPaper ? 'rgba(212,175,55,0.22)' : 'rgba(130,96,34,0.22)';
  const fg = darkPaper ? '#ECE2D0' : '#1E150D';

  const sectionsHtml = sections
    .map(
      (sec) => `
      <div style="margin-top:5px;">
        <div style="font-size:8px;letter-spacing:0.16em;text-transform:uppercase;color:${accent};font-weight:700;padding-bottom:2px;border-bottom:1px solid ${lineCol};margin-bottom:2px;">
          ${escapeHtml(sec.heading)}
        </div>
        <div style="display:flex;flex-direction:column;gap:0px;">
          ${sec.entries
            .map(
              (entry) => `
            <button
              type="button"
              data-jump-book-page="${entry.pageNum}"
              style="display:flex;align-items:baseline;justify-content:space-between;gap:6px;width:100%;text-align:left;padding:2.2px 3px;margin:0;background:transparent;border:none;border-bottom:1px dotted ${lineCol};color:${fg};font-family:Georgia,serif;font-size:9.3px;line-height:1.22;cursor:pointer;"
            >
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(entry.label)}</span>
              <span style="font-variant-numeric:tabular-nums;color:${accent};font-size:8.7px;flex-shrink:0;">p.${entry.pageNum}</span>
            </button>
          `
            )
            .join('')}
        </div>
      </div>
    `
    )
    .join('');

  sheet.style.cssText = getSpecialPaperStyle(darkPaper);
  sheet.innerHTML = `
    <div style="min-height:0;overflow:hidden;display:flex;flex-direction:column;flex:1;">
      <div style="text-align:center;border-bottom:1px solid ${lineCol};padding-bottom:4px;margin-bottom:2px;">
        <div style="font-size:13px;font-weight:700;letter-spacing:0.08em;color:${accent};">${escapeHtml(title)}</div>
        <div style="font-size:8.2px;font-style:italic;color:${muted};">${escapeHtml(subtitle)}</div>
      </div>
      <div style="flex:1;min-height:0;overflow:hidden;">${sectionsHtml}</div>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:8px;letter-spacing:0.12em;text-transform:uppercase;color:${muted};padding-top:4px;border-top:1px solid ${lineCol};">
      <span>Tap any title to jump</span>
      <span>p.${bookPageNum}</span>
    </div>
  `;

  wrapper.appendChild(sheet);
  return wrapper;
}

export function buildWaveLordPoemPageElement(
  pg: WaveLordTextPage,
  totalBookPages: number,
  darkPaper: boolean,
  fontSize: number
): HTMLDivElement {
  const wrapper = document.createElement('div');
  const sheet = document.createElement('div');
  const muted = darkPaper ? '#B7A994' : '#654F32';
  const accent = darkPaper ? '#EBD078' : '#7A5410';
  const lineCol = darkPaper ? 'rgba(212,175,55,0.28)' : 'rgba(130,96,34,0.32)';
  const fg = darkPaper ? '#ECE2D0' : '#1E150D';

  const scaledFont = Math.max(10.5, Math.min(16, fontSize - 2.2));
  const contBadge = pg.partTotal > 1 ? ` <span style="font-size:8.5px;font-weight:400;color:${muted};">(${pg.partIndex}/${pg.partTotal})</span>` : '';

  sheet.style.cssText = getSpecialPaperStyle(darkPaper);
  sheet.innerHTML = `
    <div style="min-height:0;overflow:hidden;display:flex;flex-direction:column;flex:1;">
      <div style="border-bottom:1px solid ${lineCol};padding-bottom:5px;margin-bottom:9px;flex-shrink:0;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:7.6px;letter-spacing:0.15em;text-transform:uppercase;color:${muted};margin-bottom:2px;">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:78%;">${escapeHtml(pg.sectionLabel)}</span>
          <span>Wave Lord</span>
        </div>
        <div style="font-size:${pg.partIndex === 1 ? '14.5px' : '12.5px'};font-weight:700;color:${accent};line-height:1.22;">
          ${escapeHtml(pg.title)}${contBadge}
        </div>
        ${
          pg.subtitle
            ? `<div style="font-size:9px;font-style:italic;color:${muted};margin-top:2px;">${escapeHtml(pg.subtitle)}</div>`
            : ''
        }
      </div>
      <div style="flex:1;min-height:0;overflow:hidden;font-size:${scaledFont}px;line-height:1.5;white-space:pre-wrap;word-break:break-word;color:${fg};text-align:left;">${escapeHtml(pg.body)}</div>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:8px;letter-spacing:0.12em;text-transform:uppercase;color:${muted};padding-top:5px;border-top:1px solid ${lineCol};flex-shrink:0;">
      <span>Dominus Undarum</span>
      <span>${pg.bookPageNum} / ${totalBookPages}</span>
    </div>
  `;

  wrapper.appendChild(sheet);
  return wrapper;
}

// Module-level cached epic castle/wave image for 3D Three.js textures
let cachedArtImg: HTMLImageElement | null = null;
let cachedArtCallbacks: Array<() => void> = [];
function getEpicCoverArtImage(onReady: () => void): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (cachedArtImg && cachedArtImg.complete && cachedArtImg.naturalWidth > 0) {
    return cachedArtImg;
  }
  cachedArtCallbacks.push(onReady);
  if (!cachedArtImg) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const cbs = cachedArtCallbacks;
      cachedArtCallbacks = [];
      cbs.forEach((cb) => cb());
    };
    img.src = WAVE_LORD_COVER_ART_URL;
    cachedArtImg = img;
  }
  return null;
}

function drawEmbossedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  sizePx: number
) {
  ctx.font = font;
  // Deep chiseled shadow underneath
  ctx.fillStyle = 'rgba(0, 0, 0, 0.94)';
  ctx.fillText(text, x + 2, y + 4);
  // Subtle dark bevel rim
  ctx.lineWidth = Math.max(2, sizePx * 0.08);
  ctx.strokeStyle = 'rgba(18, 12, 2, 0.88)';
  ctx.strokeText(text, x, y);
  // Raised metallic gold foil gradient fill
  const g = ctx.createLinearGradient(0, y - sizePx * 0.55, 0, y + sizePx * 0.55);
  g.addColorStop(0.0, '#FFF6CC');
  g.addColorStop(0.32, '#F0CE68');
  g.addColorStop(0.66, '#B5851A');
  g.addColorStop(1.0, '#F6DD86');
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
}

function paintWaveLordCoverIntoCanvas(
  c: HTMLCanvasElement,
  side: 'front' | 'back' | 'spine',
  artImg: HTMLImageElement | null
) {
  const ctx = c.getContext('2d');
  if (!ctx) return;

  if (side === 'spine') {
    const grad = ctx.createLinearGradient(0, 0, c.width, 0);
    grad.addColorStop(0, '#02060C');
    grad.addColorStop(0.22, '#0B1C30');
    grad.addColorStop(0.5, '#132D48');
    grad.addColorStop(0.78, '#0B1C30');
    grad.addColorStop(1, '#02060C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);

    // Subtle leather grain
    for (let i = 0; i < 420; i++) {
      const gx = (i * 73) % c.width;
      const gy = (i * 199) % c.height;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Raised gilded binding ribs + filigree border lines
    ctx.strokeStyle = 'rgba(212,175,55,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 18, c.width - 24, c.height - 36);

    [84, 114, 210, 814, 910, 940].forEach((ry) => {
      const rg = ctx.createLinearGradient(0, ry, 0, ry + 10);
      rg.addColorStop(0, '#FFF0B4');
      rg.addColorStop(0.5, '#C89B2B');
      rg.addColorStop(1, '#2B1F06');
      ctx.fillStyle = rg;
      ctx.fillRect(10, ry, c.width - 20, 8);
    });

    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawEmbossedText(ctx, 'WAVE LORD POETRY', 0, 0, '700 44px Georgia, serif', 44);
    ctx.restore();
    return;
  }

  // Front or Back cover base
  const bg = ctx.createRadialGradient(384, 340, 40, 384, 512, 680);
  bg.addColorStop(0, '#14314D');
  bg.addColorStop(0.45, '#091828');
  bg.addColorStop(1, '#03060C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  if (artImg && artImg.naturalWidth > 0) {
    ctx.save();
    if (side === 'back') {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(artImg, 0, 0, c.width, c.height);
    ctx.restore();
  }

  // Moody navy vignette overlay for razor-sharp embossed gold lettering
  const overlay = ctx.createLinearGradient(0, 0, 0, c.height);
  if (side === 'front') {
    overlay.addColorStop(0.0, 'rgba(4,10,20,0.68)');
    overlay.addColorStop(0.28, 'rgba(4,10,20,0.18)');
    overlay.addColorStop(0.55, 'rgba(4,10,20,0.52)');
    overlay.addColorStop(0.82, 'rgba(4,10,20,0.72)');
    overlay.addColorStop(1.0, 'rgba(4,10,20,0.84)');
  } else {
    overlay.addColorStop(0.0, 'rgba(4,10,20,0.78)');
    overlay.addColorStop(0.5, 'rgba(4,10,20,0.74)');
    overlay.addColorStop(1.0, 'rgba(4,10,20,0.88)');
  }
  ctx.fillStyle = overlay;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (side === 'front') {
    // Center radial scrim so embossed gold title pops majestically over castle spires
    const scrim = ctx.createRadialGradient(384, 520, 40, 384, 520, 310);
    scrim.addColorStop(0, 'rgba(4,10,20,0.74)');
    scrim.addColorStop(0.65, 'rgba(4,10,20,0.36)');
    scrim.addColorStop(1, 'rgba(4,10,20,0.0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 210, c.width, 620);

    ctx.fillStyle = '#F5DF98';
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText('VELUMIRATIO PRIVATE EDITION  ·  MMXXV', 384, 108);

    drawEmbossedText(ctx, 'WAVE LORD', 384, 468, '700 76px Georgia, serif', 76);
    drawEmbossedText(ctx, 'POETRY', 384, 550, '700 76px Georgia, serif', 76);

    const divG = ctx.createLinearGradient(170, 0, 598, 0);
    divG.addColorStop(0, 'rgba(212,175,55,0)');
    divG.addColorStop(0.5, '#F6DD86');
    divG.addColorStop(1, 'rgba(212,175,55,0)');
    ctx.strokeStyle = divG;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(170, 608);
    ctx.lineTo(598, 608);
    ctx.stroke();

    drawEmbossedText(ctx, 'DOMINUS UNDARUM', 384, 662, '700 32px Georgia, serif', 32);
    ctx.fillStyle = '#9FDDF0';
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('Lord of the Waves', 384, 698);

    drawEmbossedText(ctx, 'CARMINA UNDARUM', 384, 756, '700 32px Georgia, serif', 32);
    ctx.fillStyle = '#9FDDF0';
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('Songs of the Waves', 384, 792);

    ctx.strokeStyle = divG;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(220, 846);
    ctx.lineTo(548, 846);
    ctx.stroke();

    drawEmbossedText(ctx, 'Viresh Singh / Wavelord™', 384, 888, '700 32px Georgia, serif', 32);
    ctx.fillStyle = '#EBD078';
    ctx.font = '600 18px Georgia, serif';
    ctx.fillText('60 ORIGINAL POEMS  ·  TRIPTYCH VERSE™', 384, 926);
  } else {
    drawEmbossedText(ctx, 'DOMINUS UNDARUM', 384, 146, '700 31px Georgia, serif', 31);
    ctx.fillStyle = '#9FDDF0';
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText('/', 384, 184);
    drawEmbossedText(ctx, 'CARMINA UNDARUM', 384, 222, '700 31px Georgia, serif', 31);

    // Translucent plaque frame for back cover blurb
    ctx.fillStyle = 'rgba(4,10,20,0.58)';
    ctx.strokeStyle = 'rgba(212,175,55,0.55)';
    ctx.lineWidth = 2;
    ctx.fillRect(104, 386, c.width - 208, 360);
    ctx.strokeRect(104, 386, c.width - 208, 360);

    ctx.fillStyle = '#FCEBA8';
    ctx.font = '700 30px Georgia, serif';
    ctx.fillText('Original poems by', 384, 462);
    ctx.fillText('Viresh Singh (Wavelord).', 384, 504);

    ctx.fillStyle = '#EDE2CE';
    ctx.font = '600 25px Georgia, serif';
    ctx.fillText('60 poems + Triptych Verse™', 384, 574);
    ctx.fillText('invented 2025.', 384, 610);

    ctx.fillStyle = '#CFC2AB';
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('Three stanzas of three lines — read', 384, 672);
    ctx.fillText('horizontally, by first & final words.', 384, 704);

    drawEmbossedText(ctx, 'WAVE LORD POETRY — WAVELORD', 384, 886, '700 22px Georgia, serif', 22);
    ctx.fillStyle = 'rgba(235,208,120,0.82)';
    ctx.font = '600 17px Georgia, serif';
    ctx.fillText("© Viresh Singh · Velumiratio's Castle", 384, 924);
  }
}

/**
 * Generates high-DPI 3D color canvas for the Wave Lord Poetry book on the mahogany table.
 * Draws the epic engraved castle + storm wave art once loaded and triggers `onArtLoaded` so Three.js refreshes the texture.
 */
export function createWaveLordCoverCanvas(
  side: 'front' | 'back' | 'spine',
  onArtLoaded?: () => void
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = side === 'spine' ? 180 : 768;
  c.height = 1024;

  const readyImg = side === 'spine' ? null : getEpicCoverArtImage(() => {
    paintWaveLordCoverIntoCanvas(c, side, cachedArtImg);
    onArtLoaded?.();
  });
  paintWaveLordCoverIntoCanvas(c, side, readyImg);
  return c;
}

/**
 * Generates a matching grayscale bump/emboss height map so raised antique gold borders, castle engraving,
 * waves, and title lettering catch real 3D candlelight highlights on the mahogany desk!
 */
export function createWaveLordBumpCanvas(
  side: 'front' | 'back' | 'spine',
  colorCanvas: HTMLCanvasElement
): HTMLCanvasElement {
  const b = document.createElement('canvas');
  b.width = colorCanvas.width;
  b.height = colorCanvas.height;
  const ctx = b.getContext('2d');
  if (!ctx) return b;

  ctx.drawImage(colorCanvas, 0, 0);
  const img = ctx.getImageData(0, 0, b.width, b.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    // Raised gold/bright filigree & letters produce high elevation; dark navy leather sits recessed
    const lum = d[i] * 0.42 + d[i + 1] * 0.42 + d[i + 2] * 0.16;
    const h = Math.min(255, Math.max(0, Math.round((lum - 24) * 1.45)));
    d[i] = h;
    d[i + 1] = h;
    d[i + 2] = h;
  }
  ctx.putImageData(img, 0, 0);
  if (side === 'spine') {
    // Accentuate raised spine ribs
    ctx.fillStyle = '#FFFFFF';
    [84, 114, 210, 814, 910, 940].forEach((ry) => {
      ctx.fillRect(10, ry, b.width - 20, 8);
    });
  }
  return b;
}
