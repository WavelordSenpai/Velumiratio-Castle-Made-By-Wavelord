export type NibColor = 'gold' | 'silver';
export type BodyShape = 'slim' | 'thick' | 'flat-top' | 'rounded';
export type AppSection = 'home' | 'den' | 'pen3d' | 'draw' | 'scanner' | 'commissions' | 'gallery';

export interface PenModel {
  id: string;
  name: string;
  subtitle: string;
  priceTTD: number;
  bodyColor: string;
  bodyColorName: string;
  nibColor: NibColor;
  trimColor: NibColor;
  bodyShape: BodyShape;
  lengthMm: number;
  nibSize: string;
  description: string;
  specialDetails: string;
  isDefault?: boolean;
  isCustomScanned?: boolean;
  sourcePhotoDataUrl?: string;
}

export interface CartItem {
  pen: PenModel;
  quantity: number;
}

export interface BookCoverStyle {
  leatherType: 'black-leather' | 'blood-red-leather' | 'dark-wood-leather';
  motif: 'castle' | 'raven' | 'underground' | 'heart-eye';
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  editionNote: string;
  cover: BookCoverStyle;
  pages: string[];
  pdfUrl?: string;
  coverImageUrl?: string;
  pageCount?: number;
  isUploaded?: boolean;
  adminOnly?: boolean;
  customCover?: 'wavelord-poetry';
}

export interface YouTubeSearchResult {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  thumbnail: string;
}

export interface DrawingLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
}

export interface SavedDrawing {
  id: string;
  title: string;
  penName: string;
  nibColor: NibColor;
  dataUrl: string;
  createdAt: string;
}

export interface DebugLogEntry {
  id: string;
  time: string;
  level: 'info' | 'warn' | 'error';
  context: string;
  message: string;
}

export interface BugReportEntry {
  id: string;
  name: string;
  description: string;
  email?: string;
  createdAt: string;
}

export interface CommissionEntry {
  id: string;
  name: string;
  requestType: string;
  budgetOrDate: string;
  notes: string;
  stage: 'Queued' | 'Crafting' | 'Polishing' | 'Ready';
  createdAt: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  kind: 'youtube' | 'audio';
  youtubeId?: string;
  youtubeQuery?: string;
  audioUrl?: string;
  coverUrl?: string;
}

export interface VoiceSettings {
  voiceInputEnabled: boolean;
  autoReadAloud: boolean;
  language: 'en-US' | 'en-TT';
}

export type OverlayPermissionStatus = 'Granted' | 'Denied' | 'Not Supported (iOS / Browser)';
export type BubbleStatus = 'Open' | 'Minimized' | 'Closed';

export type AdminRecipientKey = 'wavelord' | 'avinash';

export interface AdminPaymentLinks {
  wipay: string;
  paywise: string;
  wam: string;
  fygaro: string;
  bankDetails: string;
  paypal: string;
  wise: string;
  payoneer: string;
  handypay: string;
  buyMeACoffee: string;
  kofi: string;
  patreon: string;
  whatsapp: string;
}

export type PaymentProfilesState = Record<AdminRecipientKey, AdminPaymentLinks>;

