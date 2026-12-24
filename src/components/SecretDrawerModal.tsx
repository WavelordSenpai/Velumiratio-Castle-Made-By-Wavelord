import React, { useEffect, useState } from 'react';
import { Download, Plus, Trash2, Upload, X } from 'lucide-react';
import { AdminPinPad } from './AdminPinPad';
import { ArtworkLightbox } from './ArtworkLightbox';
import { VIRESH_ARTWORKS, type VireshArtwork } from '../data/vireshArtworks';

interface SecretPhoto {
  id: number;
  label: string;
  dataUrl: string | null;
}

interface SecretLetter {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
}

interface SecretDrawerData {
  photos: SecretPhoto[];
  letters: SecretLetter[];
  adminNotes: string;
}

const STORAGE_KEY = 'velumiratio_secret_drawer';

function getDefaultDrawerData(): SecretDrawerData {
  return {
    photos: [1, 2, 3, 4, 5, 6].map((n) => ({
      id: n,
      label: `Photo ${n} - Placeholder - Replace Later`,
      dataUrl: null,
    })),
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
    adminNotes: 'Private Admin Notes (Placeholder) — Keep Toothless photos and private archive items here.',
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
  const [tab, setTab] = useState<'photos' | 'artwork' | 'letters' | 'notes'>('photos');
  const [selectedArtwork, setSelectedArtwork] = useState<VireshArtwork | null>(null);
  const [failedArtIds, setFailedArtIds] = useState<Record<string, boolean>>({});
  const [data, setData] = useState<SecretDrawerData>(getDefaultDrawerData);
  const [editingLetterId, setEditingLetterId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');

  useEffect(() => {
    if (!isAdmin || !open) {
      setSelectedArtwork(null);
    }
  }, [isAdmin, open]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SecretDrawerData;
        if (parsed && Array.isArray(parsed.photos) && Array.isArray(parsed.letters)) {
          setData(parsed);
        }
      }
    } catch {
      // Keep defaults
    }
  }, []);

  const persist = (next: SecretDrawerData) => {
    setData(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage quota fallback
    }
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

  const handlePhotoUpload = (id: number, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const nextPhotos = data.photos.map((p) =>
        p.id === id ? { ...p, dataUrl: String(reader.result), label: file.name } : p
      );
      persist({ ...data, photos: nextPhotos });
    };
    reader.readAsDataURL(file);
  };

  const handlePhotoDelete = (id: number) => {
    const nextPhotos = data.photos.map((p) =>
      p.id === id
        ? { ...p, dataUrl: null, label: `Photo ${id} - Placeholder - Replace Later` }
        : p
    );
    persist({ ...data, photos: nextPhotos });
  };

  const handleAddLetter = () => {
    const newLetter: SecretLetter = {
      id: `letter-${Date.now()}`,
      title: 'New Letter',
      body: '',
      updatedAt: new Date().toLocaleDateString(),
    };
    persist({ ...data, letters: [newLetter, ...data.letters] });
    setEditingLetterId(newLetter.id);
    setDraftTitle(newLetter.title);
    setDraftBody(newLetter.body);
  };

  const handleSaveLetter = (id: string) => {
    const nextLetters = data.letters.map((l) =>
      l.id === id
        ? {
            ...l,
            title: draftTitle.trim() || 'Untitled Letter',
            body: draftBody,
            updatedAt: new Date().toLocaleString(),
          }
        : l
    );
    persist({ ...data, letters: nextLetters });
    setEditingLetterId(null);
  };

  const handleDeleteLetter = (id: string) => {
    persist({ ...data, letters: data.letters.filter((l) => l.id !== id) });
    if (editingLetterId === id) setEditingLetterId(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#100D0B] border border-[#D4AF37]/50 rounded-2xl shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#D4AF37]/25 bg-[#0A0807]">
          <div>
            <h2 className="font-serif-display text-2xl text-[#F5EFE4] font-semibold">
              Private Drawer Archive
            </h2>
            <p className="text-[11px] text-[#EBD078]">
              Admin Only · Stored locally on this device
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
        <div className="flex items-center gap-2 px-4 sm:px-6 py-3 bg-[#14110E] border-b border-[#D4AF37]/15 overflow-x-auto">
          {(
            [
              { id: 'photos', label: 'Photo Album' },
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

        <div className="p-4 sm:p-6 max-h-[68vh] overflow-y-auto">
          {tab === 'photos' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.photos.map((photo) => (
                <div
                  key={photo.id}
                  className="bg-[#181412] border border-[#D4AF37]/25 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] bg-[#2B2A29] flex items-center justify-center p-3 text-center relative">
                    {photo.dataUrl ? (
                      <img
                        src={photo.dataUrl}
                        alt={photo.label}
                        className="w-full h-full object-cover absolute inset-0"
                      />
                    ) : (
                      <span className="text-xs text-[#C7C2BA]">{photo.label}</span>
                    )}
                  </div>
                  <div className="p-2.5 flex items-center justify-between gap-2 bg-[#120F0C]">
                    <label className="min-h-[34px] px-2.5 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-[11px] font-semibold flex items-center gap-1 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handlePhotoUpload(photo.id, e.target.files?.[0])}
                      />
                    </label>
                    <div className="flex items-center gap-1">
                      {photo.dataUrl && (
                        <a
                          href={photo.dataUrl}
                          download={`toothless-photo-${photo.id}.jpg`}
                          className="min-h-[34px] min-w-[34px] rounded-lg bg-[#1D1813] border border-white/10 text-[#EAE2D3] flex items-center justify-center"
                          title="Download photo"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePhotoDelete(photo.id)}
                        className="min-h-[34px] min-w-[34px] rounded-lg bg-[#2B1215] border border-[#6B1D24]/60 text-[#F5C2C7] flex items-center justify-center"
                        title="Delete photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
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
              {data.letters.map((letter) => {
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
                value={data.adminNotes}
                onChange={(e) => persist({ ...data, adminNotes: e.target.value })}
                className="w-full p-4 rounded-xl bg-[#0A0A0A] border border-[#D4AF37]/35 text-sm text-[#F5EFE4] leading-relaxed focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}
        </div>
      </div>

      <ArtworkLightbox
        artwork={selectedArtwork}
        isAdmin={isAdmin}
        onClose={() => setSelectedArtwork(null)}
      />
    </div>
  );
};
