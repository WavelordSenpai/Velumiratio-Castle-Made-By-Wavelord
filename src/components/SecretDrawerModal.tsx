import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Frame,
  Pencil,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AdminPinPad } from './AdminPinPad';
import { ArtworkLightbox } from './ArtworkLightbox';
import { VIRESH_ARTWORKS, type VireshArtwork } from '../data/vireshArtworks';
import {
  addFilesToVault,
  deleteVaultItem,
  formatFileSize,
  formatVideoDuration,
  loadVaultSnapshot,
  renameVaultItem,
  setSelectedPortraitId,
  subscribeVaultChanges,
  type DrawerMediaItem,
} from '../utils/drawerMediaVault';

interface SecretLetter {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
}

interface SecretDrawerTextData {
  letters: SecretLetter[];
  adminNotes: string;
}

const STORAGE_KEY = 'velumiratio_secret_drawer';

function getDefaultTextData(): SecretDrawerTextData {
  return {
    letters: [
      {
        id: 'letter-1',
        title: 'Letter From Viresh - Placeholder',
        body: 'Reserved private letter slot. Replace with real text anytime in Admin mode.',
        updatedAt: new Date().toLocaleDateString(),
      },
      {
        id: 'letter-2',
        title: 'Letter From Viresh - Placeholder',
        body: 'Second reserved private letter slot inside the Sanctum hidden drawer.',
        updatedAt: new Date().toLocaleDateString(),
      },
    ],
    adminNotes:
      'Private Admin Notes — Keep Toothless photos, family memories, videos, and private archive items here.',
  };
}

interface SecretDrawerModalProps {
  open: boolean;
  isAdmin: boolean;
  onUnlockAdmin: () => void;
  onClose: () => void;
}

export const SecretDrawerModal: React.FC<SecretDrawerModalProps> = ({
  open,
  isAdmin,
  onUnlockAdmin,
  onClose,
}) => {
  const [tab, setTab] = useState<'vault' | 'artwork' | 'letters' | 'notes'>('vault');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'photo' | 'video'>('all');

  // Vault state backed by IndexedDB (survives reload / close / reopen, no expiry)
  const [vaultItems, setVaultItems] = useState<DrawerMediaItem[]>([]);
  const [vaultUrls, setVaultUrls] = useState<Record<string, string>>({});
  const [portraitId, setPortraitId] = useState<string>('');
  const [vaultLoading, setVaultLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Per-item controls
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);

  // Existing artwork / letters / notes
  const [selectedArtwork, setSelectedArtwork] = useState<VireshArtwork | null>(null);
  const [failedArtIds, setFailedArtIds] = useState<Record<string, boolean>>({});
  const [textData, setTextData] = useState<SecretDrawerTextData>(getDefaultTextData);
  const [editingLetterId, setEditingLetterId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshVault = useCallback(async (showSpinner = false) => {
    if (showSpinner) setVaultLoading(true);
    try {
      const snap = await loadVaultSnapshot();
      setVaultItems(snap.items);
      setVaultUrls(snap.urls);
      setPortraitId(snap.selectedPortraitId);
    } finally {
      if (showSpinner) setVaultLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin || !open) {
      setSelectedArtwork(null);
      setPreviewId(null);
      setConfirmDeleteId(null);
      setRenamingId(null);
      setStatusMsg(null);
      return;
    }
    void refreshVault(true);
    return subscribeVaultChanges(() => {
      void refreshVault(false);
    });
  }, [isAdmin, open, refreshVault]);

  // Preserve letters + adminNotes in localStorage safely without overwriting legacy photo slots
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SecretDrawerTextData>;
        if (parsed) {
          setTextData((prev) => ({
            letters: Array.isArray(parsed.letters) ? parsed.letters : prev.letters,
            adminNotes:
              typeof parsed.adminNotes === 'string' ? parsed.adminNotes : prev.adminNotes,
          }));
        }
      }
    } catch {
      // Keep defaults
    }
  }, []);

  const persistTextData = (next: SecretDrawerTextData) => {
    setTextData(next);
    try {
      const existingRaw = localStorage.getItem(STORAGE_KEY);
      const existingObj = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ...existingObj, letters: next.letters, adminNotes: next.adminNotes })
      );
    } catch {
      // Ignore quota errors
    }
  };

  const photoCount = useMemo(
    () => vaultItems.filter((i) => i.kind === 'photo').length,
    [vaultItems]
  );
  const videoCount = useMemo(
    () => vaultItems.filter((i) => i.kind === 'video').length,
    [vaultItems]
  );
  const filteredItems = useMemo(() => {
    if (mediaFilter === 'all') return vaultItems;
    return vaultItems.filter((i) => i.kind === mediaFilter);
  }, [vaultItems, mediaFilter]);

  const previewIndex = useMemo(
    () => (previewId ? filteredItems.findIndex((i) => i.id === previewId) : -1),
    [filteredItems, previewId]
  );
  const previewItem = previewIndex >= 0 ? filteredItems[previewIndex] : null;
  const previewUrl = previewItem ? vaultUrls[previewItem.id] || previewItem.src || '' : '';

  const showTransientStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => {
      setStatusMsg((curr) => (curr === msg ? null : curr));
    }, 4200);
  };

  const handleUploadFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setStatusMsg(`Saving ${files.length} ${files.length === 1 ? 'file' : 'files'} to vault...`);
    try {
      const res = await addFilesToVault(files);
      const parts: string[] = [];
      if (res.added.length > 0) {
        parts.push(
          `Saved ${res.added.length} ${res.added.length === 1 ? 'item' : 'items'} permanently on this device.`
        );
      }
      if (res.skipped > 0) {
        parts.push(`Skipped ${res.skipped} unsupported file(s).`);
      }
      if (res.failed > 0) {
        parts.push(`Could not save ${res.failed} file(s).`);
      }
      showTransientStatus(parts.join(' ') || 'No supported photo or video files found.');
      await refreshVault(false);
    } catch {
      showTransientStatus('Upload failed. Please try again with JPG, PNG, or MP4 files.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleStartRename = (item: DrawerMediaItem) => {
    setConfirmDeleteId(null);
    setRenamingId(item.id);
    setRenameDraft(item.name);
  };

  const handleCommitRename = async (id: string) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    const ok = await renameVaultItem(id, trimmed);
    setRenamingId(null);
    if (ok) showTransientStatus(`Renamed to "${trimmed}".`);
  };

  const handleSetPortrait = async (item: DrawerMediaItem) => {
    await setSelectedPortraitId(item.id);
    setPortraitId(item.id);
    showTransientStatus(`"${item.name}" is now set as the Wall Portrait.`);
  };

  const handleDeleteConfirmed = async (item: DrawerMediaItem) => {
    setConfirmDeleteId(null);
    if (previewId === item.id) setPreviewId(null);
    const ok = await deleteVaultItem(item.id);
    if (ok) showTransientStatus(`Removed "${item.name}" from drawer.`);
  };

  const handlePreviewStep = (delta: -1 | 1) => {
    if (filteredItems.length <= 1 || previewIndex < 0) return;
    const nextIdx = (previewIndex + delta + filteredItems.length) % filteredItems.length;
    setPreviewId(filteredItems[nextIdx].id);
  };

  const handleAddLetter = () => {
    const newLetter: SecretLetter = {
      id: `letter-${Date.now()}`,
      title: 'New Letter',
      body: '',
      updatedAt: new Date().toLocaleDateString(),
    };
    persistTextData({ ...textData, letters: [newLetter, ...textData.letters] });
    setEditingLetterId(newLetter.id);
    setDraftTitle(newLetter.title);
    setDraftBody(newLetter.body);
  };

  const handleSaveLetter = (id: string) => {
    const nextLetters = textData.letters.map((l) =>
      l.id === id
        ? {
            ...l,
            title: draftTitle.trim() || 'Untitled Letter',
            body: draftBody,
            updatedAt: new Date().toLocaleString(),
          }
        : l
    );
    persistTextData({ ...textData, letters: nextLetters });
    setEditingLetterId(null);
  };

  const handleDeleteLetter = (id: string) => {
    persistTextData({
      ...textData,
      letters: textData.letters.filter((l) => l.id !== id),
    });
    if (editingLetterId === id) setEditingLetterId(null);
  };

  if (!open) return null;

  // Locked drawer shows ONLY the PIN-only numeric keypad (no email, no hints)
  if (!isAdmin) {
    return (
      <div className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-4">
        <AdminPinPad compact onSuccess={onUnlockAdmin} onCancel={onClose} />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-5xl bg-[#100D0B] border border-[#D4AF37]/50 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[94dvh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#D4AF37]/25 bg-[#0A0807] shrink-0">
          <div>
            <h2 className="font-serif-display text-2xl text-[#F5EFE4] font-semibold">
              Private Drawer Media Vault
            </h2>
            <p className="text-[11px] text-[#EBD078]">
              Admin Only · Pictures &amp; Video saved on this device · No expiry
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1C1713] border border-[#D4AF37]/30 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37]"
            aria-label="Close Secret Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-4 sm:px-6 py-3 bg-[#14110E] border-b border-[#D4AF37]/15 overflow-x-auto shrink-0">
          {(
            [
              { id: 'vault', label: `Media Vault (${vaultItems.length})` },
              { id: 'artwork', label: 'My Artwork' },
              { id: 'letters', label: 'Letters' },
              { id: 'notes', label: 'Admin Notes' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                tab === t.id
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1D1813] text-[#CFC5B6] border-white/10 hover:border-[#D4AF37]/40'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto min-h-0 flex-1 overscroll-contain">
          {tab === 'vault' && (
            <div
              className={`space-y-4 rounded-xl transition ${
                dragActive ? 'ring-2 ring-[#D4AF37] bg-[#1A1510]/60 p-2 -m-2' : ''
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragActive(false);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleUploadFiles(e.dataTransfer.files);
              }}
            >
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#15110E] border border-[#D4AF37]/20 rounded-xl p-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'all', label: `All (${vaultItems.length})` },
                      { id: 'photo', label: `Photos (${photoCount})` },
                      { id: 'video', label: `Videos (${videoCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setMediaFilter(f.id)}
                      className={`min-h-[34px] px-3 rounded-lg text-[11px] font-medium border transition ${
                        mediaFilter === f.id
                          ? 'bg-[#D4AF37]/20 border-[#D4AF37]/70 text-[#F3DFA0]'
                          : 'bg-[#1D1813] border-white/10 text-[#BFB5A6] hover:border-[#D4AF37]/40'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <label className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E2BF4E] text-[#0A0A0A] text-xs font-semibold flex items-center gap-2 cursor-pointer transition shadow">
                  <Upload className="w-4 h-4" />
                  <span>{uploading ? 'Uploading...' : 'Add + Upload (Photos / MP4)'}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/*,video/mp4,video/*"
                    disabled={uploading}
                    className="hidden"
                    onChange={(e) => void handleUploadFiles(e.target.files)}
                  />
                </label>
              </div>

              {statusMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#1D1812] border border-[#D4AF37]/40 text-xs text-[#F3DFA0]">
                  {statusMsg}
                </div>
              )}

              {dragActive && (
                <div className="text-center py-6 border border-dashed border-[#D4AF37] rounded-xl text-sm text-[#F3DFA0]">
                  Drop photos (JPG / PNG) or videos (MP4) to save inside the vault
                </div>
              )}

              {vaultLoading && vaultItems.length === 0 ? (
                <div className="py-16 text-center text-sm text-[#B8AE9E]">
                  Loading media vault...
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="py-14 px-6 text-center border border-dashed border-[#D4AF37]/30 rounded-xl bg-[#15110E] space-y-2">
                  <Film className="w-8 h-8 text-[#D4AF37]/70 mx-auto" />
                  <p className="text-sm text-[#EAE2D3] font-medium">
                    No {mediaFilter === 'video' ? 'videos' : mediaFilter === 'photo' ? 'photos' : 'media'} saved yet
                  </p>
                  <p className="text-xs text-[#9E9484]">
                    Tap &ldquo;Add + Upload&rdquo; above to store multiple JPG, PNG, or MP4 files permanently.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredItems.map((item) => {
                    const url = vaultUrls[item.id] || item.src || '';
                    const isActivePortrait = item.id === portraitId;
                    const isRenaming = renamingId === item.id;
                    const isConfirmingDelete = confirmDeleteId === item.id;
                    const isVideo = item.kind === 'video';

                    return (
                      <div
                        key={item.id}
                        className={`bg-[#181412] rounded-xl overflow-hidden flex flex-col border transition ${
                          isActivePortrait
                            ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/50'
                            : 'border-[#D4AF37]/25 hover:border-[#D4AF37]/55'
                        }`}
                      >
                        {/* Thumbnail area — tap to preview full screen / play video */}
                        <button
                          type="button"
                          onClick={() => setPreviewId(item.id)}
                          className="group aspect-[4/3] bg-[#0E0C0A] relative overflow-hidden flex items-center justify-center w-full text-left"
                          aria-label={`Preview ${item.name}`}
                        >
                          {isVideo ? (
                            item.thumbDataUrl ? (
                              <img
                                src={item.thumbDataUrl}
                                alt={item.name}
                                className="w-full h-full object-cover group-hover:scale-[1.03] transition"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center bg-[#141110] text-[#D4AF37]/75 gap-1.5">
                                <Film className="w-8 h-8" />
                                <span className="text-[10px] tracking-wide uppercase">
                                  Video Clip
                                </span>
                              </div>
                            )
                          ) : url ? (
                            <img
                              src={url}
                              alt={item.name}
                              loading="lazy"
                              className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition"
                            />
                          ) : (
                            <span className="text-xs text-[#9E9484] px-3 text-center">
                              Unavailable
                            </span>
                          )}

                          {/* Video play overlay + duration badge */}
                          {isVideo && (
                            <>
                              <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 flex items-center justify-center transition">
                                <div className="w-11 h-11 rounded-full bg-black/70 border border-[#D4AF37]/80 flex items-center justify-center shadow-lg">
                                  <Play className="w-5 h-5 text-[#F3DFA0] fill-[#F3DFA0] ml-0.5" />
                                </div>
                              </div>
                              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-[10px] font-semibold text-[#F5EFE4] border border-white/15">
                                {formatVideoDuration(item.durationSec)}
                              </span>
                            </>
                          )}

                          {/* Active portrait tag */}
                          {isActivePortrait && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#D4AF37] text-[#0A0A0A] text-[10px] font-bold flex items-center gap-1 shadow">
                              <Frame className="w-3 h-3" />
                              On Wall
                            </span>
                          )}
                        </button>

                        {/* Name / inline rename */}
                        <div className="px-3 py-2 bg-[#120F0C] border-t border-white/10 space-y-2 flex-1 flex flex-col justify-between">
                          {isRenaming ? (
                            <form
                              className="flex items-center gap-1.5"
                              onSubmit={(e) => {
                                e.preventDefault();
                                void handleCommitRename(item.id);
                              }}
                            >
                              <input
                                type="text"
                                autoFocus
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') setRenamingId(null);
                                }}
                                className="flex-1 min-w-0 min-h-[32px] px-2 rounded-lg bg-[#0A0807] border border-[#D4AF37]/60 text-xs text-[#F5EFE4] focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="min-h-[32px] min-w-[32px] rounded-lg bg-[#D4AF37] text-[#0A0A0A] flex items-center justify-center"
                                aria-label="Save name"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingId(null)}
                                className="min-h-[32px] min-w-[32px] rounded-lg bg-[#1D1813] text-[#CFC5B6] flex items-center justify-center"
                                aria-label="Cancel rename"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : (
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p
                                  className="text-xs font-semibold text-[#F5EFE4] truncate"
                                  title={item.name}
                                >
                                  {item.name}
                                </p>
                                <p className="text-[10px] text-[#9E9484]">
                                  {isVideo ? `Video · ${formatVideoDuration(item.durationSec)}` : 'Photo'}
                                  {item.sizeBytes ? ` · ${formatFileSize(item.sizeBytes)}` : ''}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Admin Controls */}
                          {isConfirmingDelete ? (
                            <div className="flex items-center justify-between gap-1.5 pt-1">
                              <span className="text-[10px] text-[#F5C2C7] font-medium">
                                Remove item?
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteConfirmed(item)}
                                  className="min-h-[30px] px-2.5 rounded-lg bg-[#8B1E28] text-white text-[10px] font-semibold"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="min-h-[30px] px-2 rounded-lg bg-[#1D1813] text-[#CFC5B6] text-[10px]"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => void handleSetPortrait(item)}
                                className={`min-h-[32px] px-2.5 rounded-lg text-[10px] font-semibold flex items-center gap-1 border transition ${
                                  isActivePortrait
                                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3DFA0]'
                                    : 'bg-[#1D1813] border-[#D4AF37]/30 text-[#EAE2D3] hover:border-[#D4AF37]'
                                }`}
                              >
                                <Frame className="w-3 h-3" />
                                <span>{isActivePortrait ? 'Portrait' : 'Set Portrait'}</span>
                              </button>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleStartRename(item)}
                                  className="min-h-[32px] min-w-[32px] rounded-lg bg-[#1D1813] border border-white/10 text-[#EAE2D3] hover:border-[#D4AF37]/50 flex items-center justify-center"
                                  title="Rename"
                                  aria-label={`Rename ${item.name}`}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                {url && (
                                  <a
                                    href={url}
                                    download={
                                      item.name +
                                      (isVideo ? '.mp4' : item.mime.includes('png') ? '.png' : '.jpg')
                                    }
                                    className="min-h-[32px] min-w-[32px] rounded-lg bg-[#1D1813] border border-white/10 text-[#EAE2D3] hover:border-[#D4AF37]/50 flex items-center justify-center"
                                    title="Download"
                                    aria-label={`Download ${item.name}`}
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingId(null);
                                    setConfirmDeleteId(item.id);
                                  }}
                                  className="min-h-[32px] min-w-[32px] rounded-lg bg-[#2B1215] border border-[#6B1D24]/60 text-[#F5C2C7] hover:bg-[#3A171B] flex items-center justify-center"
                                  title="Delete"
                                  aria-label={`Delete ${item.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'artwork' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#EBD078] font-medium">
                  My Artwork — Original drawings shown uncropped in full aspect ratio
                </p>
                <span className="text-[11px] text-[#9E9484]">
                  {VIRESH_ARTWORKS.length} drawings
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {VIRESH_ARTWORKS.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => setSelectedArtwork(art)}
                    className="group text-left bg-[#181412] border border-[#D4AF37]/30 hover:border-[#D4AF37] rounded-xl overflow-hidden flex flex-col transition"
                  >
                    <div className="aspect-[4/3] bg-[#F5EFE4] flex items-center justify-center p-2">
                      {failedArtIds[art.id] ? (
                        <span className="text-xs text-[#6B5C49] text-center">
                          Artwork coming soon
                        </span>
                      ) : (
                        <img
                          src={art.src}
                          alt={art.title}
                          onError={() =>
                            setFailedArtIds((prev) => ({ ...prev, [art.id]: true }))
                          }
                          className="max-w-full max-h-full w-auto h-auto object-contain"
                        />
                      )}
                    </div>
                    <div className="px-3 py-2.5 bg-[#120F0C] border-t border-white/10">
                      <p className="text-xs font-semibold text-[#F5EFE4] truncate">
                        {art.title}
                      </p>
                      <p className="text-[11px] text-[#EBD078]">{art.caption}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'letters' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddLetter}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Write New Letter</span>
                </button>
              </div>
              {textData.letters.map((letter) => {
                const isEditing = editingLetterId === letter.id;
                return (
                  <div
                    key={letter.id}
                    className="bg-[#181412] border border-[#D4AF37]/25 rounded-xl p-4 space-y-3"
                  >
                    {isEditing ? (
                      <>
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A0A0A] border border-[#D4AF37]/35 text-sm text-[#F5EFE4]"
                        />
                        <textarea
                          rows={5}
                          value={draftBody}
                          onChange={(e) => setDraftBody(e.target.value)}
                          className="w-full p-3 rounded-lg bg-[#0A0A0A] border border-[#D4AF37]/35 text-sm text-[#F5EFE4]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveLetter(letter.id)}
                            className="min-h-[36px] px-4 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingLetterId(null)}
                            className="min-h-[36px] px-4 rounded-lg bg-[#1D1813] text-[#EAE2D3] text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-serif-display text-xl text-[#F5EFE4] font-semibold">
                              {letter.title}
                            </h3>
                            <p className="text-[11px] text-[#9E9484]">{letter.updatedAt}</p>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLetterId(letter.id);
                                setDraftTitle(letter.title);
                                setDraftBody(letter.body);
                              }}
                              className="min-h-[34px] px-3 rounded-lg bg-[#1D1813] border border-[#D4AF37]/30 text-[11px] text-[#F3DFA0]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteLetter(letter.id)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-[#2B1215] border border-[#6B1D24]/60 text-[11px] text-[#F5C2C7]"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                        <p className="text-sm text-[#D6CCBC] whitespace-pre-wrap leading-relaxed">
                          {letter.body}
                        </p>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'notes' && (
            <div className="space-y-2">
              <label className="text-xs text-[#EBD078] font-medium block">
                Private Admin Notes (Auto-saved locally)
              </label>
              <textarea
                rows={10}
                value={textData.adminNotes}
                onChange={(e) => persistTextData({ ...textData, adminNotes: e.target.value })}
                className="w-full p-4 rounded-xl bg-[#0A0A0A] border border-[#D4AF37]/35 text-sm text-[#F5EFE4] leading-relaxed focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}
        </div>
      </div>

      {/* Full-screen Media Vault Preview (Photo / Video player with controls, sound, fullscreen) */}
      {previewItem && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 flex flex-col justify-between p-3 sm:p-5"
          onClick={() => setPreviewId(null)}
        >
          <div
            className="flex items-center justify-between gap-3 max-w-5xl w-full mx-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-serif-display text-[#F5EFE4] truncate">
                {previewItem.name}
              </h3>
              <p className="text-[11px] text-[#EBD078]">
                {previewItem.kind === 'video'
                  ? `Video · ${formatVideoDuration(previewItem.durationSec)}`
                  : 'Photo'}{' '}
                · {previewIndex + 1} / {filteredItems.length}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleSetPortrait(previewItem)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                  previewItem.id === portraitId
                    ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                    : 'bg-[#1C1713] text-[#F3DFA0] border-[#D4AF37]/50 hover:border-[#D4AF37]'
                }`}
              >
                <Frame className="w-3.5 h-3.5" />
                <span>{previewItem.id === portraitId ? 'On Wall' : 'Set as Portrait'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewId(null)}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#1C1713] border border-[#D4AF37]/40 text-[#EAE2D3] flex items-center justify-center"
                aria-label="Close Preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 min-h-0 flex items-center justify-center relative max-w-6xl w-full mx-auto my-3"
            onClick={(e) => e.stopPropagation()}
          >
            {filteredItems.length > 1 && (
              <button
                type="button"
                onClick={() => handlePreviewStep(-1)}
                className="absolute left-1 sm:left-3 z-10 min-h-[44px] min-w-[44px] rounded-full bg-black/70 border border-[#D4AF37]/50 text-[#F5EFE4] flex items-center justify-center hover:border-[#D4AF37]"
                aria-label="Previous item"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {previewItem.kind === 'video' ? (
              <video
                key={previewItem.id}
                src={previewUrl}
                poster={previewItem.thumbDataUrl}
                controls
                playsInline
                autoPlay
                className="max-h-full max-w-full rounded-xl bg-black border border-[#D4AF37]/30 shadow-2xl"
              />
            ) : (
              <img
                key={previewItem.id}
                src={previewUrl}
                alt={previewItem.name}
                className="max-h-full max-w-full object-contain rounded-xl border border-[#D4AF37]/25 shadow-2xl"
              />
            )}

            {filteredItems.length > 1 && (
              <button
                type="button"
                onClick={() => handlePreviewStep(1)}
                className="absolute right-1 sm:right-3 z-10 min-h-[44px] min-w-[44px] rounded-full bg-black/70 border border-[#D4AF37]/50 text-[#F5EFE4] flex items-center justify-center hover:border-[#D4AF37]"
                aria-label="Next item"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          <div
            className="flex items-center justify-center gap-3 text-[11px] text-[#BFB5A6]"
            onClick={(e) => e.stopPropagation()}
          >
            {previewUrl && (
              <a
                href={previewUrl}
                download={
                  previewItem.name +
                  (previewItem.kind === 'video' ? '.mp4' : '.jpg')
                }
                className="min-h-[34px] px-3 rounded-lg bg-[#1A1612] border border-white/15 text-[#EAE2D3] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            )}
          </div>
        </div>
      )}

      <ArtworkLightbox
        artwork={selectedArtwork}
        isAdmin={isAdmin}
        onClose={() => setSelectedArtwork(null)}
      />
    </div>
  );
};
