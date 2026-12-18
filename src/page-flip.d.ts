declare module 'page-flip' {
  export interface PageFlipSettings {
    startPage?: number;
    size?: 'fixed' | 'stretch';
    width: number;
    height: number;
    minWidth?: number;
    maxWidth?: number;
    minHeight?: number;
    maxHeight?: number;
    drawShadow?: boolean;
    flippingTime?: number;
    usePortrait?: boolean;
    startZIndex?: number;
    autoSize?: boolean;
    maxShadowOpacity?: number;
    showCover?: boolean;
    mobileScrollSupport?: boolean;
    swipeDistance?: number;
    clickEventForward?: boolean;
    useMouseEvents?: boolean;
    showPageCorners?: boolean;
    disableFlipByClick?: boolean;
  }

  export interface PagePoint {
    x: number;
    y: number;
  }

  export interface PageRect {
    left: number;
    top: number;
    width: number;
    height: number;
    pageWidth: number;
  }

  export interface FlipController {
    fold(globalPos: PagePoint): void;
    stopMove(): void;
    flip(globalPos: PagePoint): void;
    getState(): string;
    reset(): void;
  }

  export class PageFlip {
    constructor(htmlElement: HTMLElement, setting: PageFlipSettings);
    loadFromHTML(items: HTMLElement[] | NodeListOf<HTMLElement>): void;
    loadFromImages(images: string[]): void;
    updateFromHtml(items: HTMLElement[] | NodeListOf<HTMLElement>): void;
    flipNext(corner?: 'top' | 'bottom'): void;
    flipPrev(corner?: 'top' | 'bottom'): void;
    turnToPage(pageNum: number): void;
    getCurrentPageIndex(): number;
    getPageCount(): number;
    getOrientation(): 'portrait' | 'landscape';
    getBoundsRect(): PageRect;
    getFlipController(): FlipController;
    getState(): string;
    startUserTouch(pos: PagePoint): void;
    userMove(pos: PagePoint, isTouch: boolean): void;
    userStop(pos: PagePoint, isSwipe?: boolean): void;
    on(eventName: string, callback: (e: { data: number | string }) => void): this;
    off(eventName: string): void;
    destroy(): void;
  }
}

