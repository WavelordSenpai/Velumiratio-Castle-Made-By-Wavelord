import React, { useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Coffee,
  CreditCard,
  ExternalLink,
  Globe,
  Landmark,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AdminPaymentLinks,
  AdminRecipientKey,
  CartItem,
  PaymentProfilesState,
} from '../types';
import { ADMIN_EMAILS, TTD_PER_USD } from '../data/catalog';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  paymentProfiles: PaymentProfilesState;
}

export function getCartItemKey(pen: CartItem['pen']): string {
  return `${pen.id}::${pen.bodyColor.toLowerCase()}::${pen.nibColor}`;
}

function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

function appendQueryParam(rawUrl: string, key: string, value: string): string {
  const [base, hash] = rawUrl.split('#');
  const separator = base.includes('?') ? '&' : '?';
  const next = `${base}${separator}${key}=${encodeURIComponent(value)}`;
  return hash ? `${next}#${hash}` : next;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  paymentProfiles,
}) => {
  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'payment'>('cart');
  const [recipient, setRecipient] = useState<AdminRecipientKey>('avinash');
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);

  // Bank Transfer & COD states
  const [showBankPanel, setShowBankPanel] = useState(false);
  const [proofPhotoName, setProofPhotoName] = useState<string | null>(null);
  const [proofSubmitted, setProofSubmitted] = useState(false);

  const [showCodPanel, setShowCodPanel] = useState(false);
  const [codName, setCodName] = useState('');
  const [codPhone, setCodPhone] = useState('');
  const [codAddress, setCodAddress] = useState('');
  const [codSubmitted, setCodSubmitted] = useState(false);

  if (!open) return null;

  const activeStep = items.length === 0 ? 'cart' : checkoutStep;
  const subtotalTTD = items.reduce((sum, item) => sum + item.pen.priceTTD * item.quantity, 0);
  const subtotalUSD = (subtotalTTD / TTD_PER_USD).toFixed(2);
  const activeLinks: AdminPaymentLinks = paymentProfiles[recipient];

  const primaryPenName =
    items.length === 1
      ? items[0].pen.name
      : items.map((i) => `${i.pen.name} (x${i.quantity})`).join(', ') || 'Ombre Claire';
  const totalQty = items.reduce((s, i) => s + i.quantity, 0) || 1;

  const prefilledOrderText = `Hi, I want to order ${primaryPenName} - $${subtotalTTD.toLocaleString()} TTD ($${subtotalUSD} USD) - Qty ${totalQty} - Order from Velumiratio's Castle`;

  const detailedOrderBody = [
    'Hello Velumiratio Pen Studio (@velumiratio),',
    `Payment Recipient Selected: ${recipient === 'wavelord' ? 'WaveLord' : 'Avinash / Velumiratio'}`,
    '',
    ...items.map(
      (i) =>
        `• Velumiratio ${i.pen.name} (${i.pen.nibColor} nib) x${i.quantity} — $${(
          i.pen.priceTTD * i.quantity
        ).toLocaleString()} TTD`
    ),
    '',
    `Total: $${subtotalTTD.toLocaleString()} TTD (approx. $${subtotalUSD} USD)`,
    `Summary: ${prefilledOrderText}`,
  ].join('\n');

  const copyMessage = async (label: string) => {
    try {
      await navigator.clipboard.writeText(prefilledOrderText);
      setCopiedBanner(
        `Order message copied for ${label}! Paste it if the provider asks for a note.`
      );
      setTimeout(() => setCopiedBanner(null), 4000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const renderProviderButton = (
    label: string,
    rawUrl: string,
    icon: React.ReactNode,
    subLabel?: string
  ) => {
    const safeUrl = sanitizeHttpUrl(rawUrl);
    if (!safeUrl) {
      return (
        <button
          type="button"
          disabled
          className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#151210] border border-white/10 text-left flex items-center justify-between gap-2 opacity-50 cursor-not-allowed"
        >
          <span className="flex items-center gap-2 text-xs text-[#9E9484]">
            {icon}
            <span>{label}</span>
          </span>
          <span className="text-[10px] text-[#9E9484] text-right">
            Not set up yet - Contact us on WhatsApp
          </span>
        </button>
      );
    }

    const urlWithNote = appendQueryParam(safeUrl, 'note', prefilledOrderText);

    return (
      <a
        href={urlWithNote}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => copyMessage(label)}
        className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#1B1713] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-left flex items-center justify-between gap-2 transition"
      >
        <span className="flex items-center gap-2 text-xs font-medium text-[#F5EFE4]">
          {icon}
          <span>
            {label}
            {subLabel && <span className="block text-[10px] text-[#D4AF37]">{subLabel}</span>}
          </span>
        </span>
        <ExternalLink className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
      </a>
    );
  };

  const rawWhatsapp = activeLinks.whatsapp.trim();
  const safeWhatsappBase = rawWhatsapp ? sanitizeHttpUrl(rawWhatsapp) : null;
  const whatsappUrl = safeWhatsappBase
    ? /[?&]text=/i.test(safeWhatsappBase)
      ? safeWhatsappBase
      : appendQueryParam(safeWhatsappBase, 'text', detailedOrderBody)
    : rawWhatsapp
    ? `https://wa.me/${rawWhatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
        detailedOrderBody
      )}`
    : `https://wa.me/?text=${encodeURIComponent(detailedOrderBody)}`;

  const mailtoHref = `mailto:${ADMIN_EMAILS.join(',')}?subject=${encodeURIComponent(
    "Velumiratio's Castle Order Request"
  )}&body=${encodeURIComponent(detailedOrderBody)}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex justify-end">
      <div className="w-full max-w-lg bg-[#110E0B] border-l border-[#D4AF37]/40 h-full flex flex-col justify-between p-5 overflow-y-auto">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#D4AF37]/25">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
              <h2 className="font-serif-display text-2xl text-[#F5EFE4] font-semibold">
                {activeStep === 'cart' ? 'Your Study Bag' : 'Payment Hub'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] min-w-[42px] rounded-xl bg-[#1C1713] border border-white/10 text-[#EAE2D3] flex items-center justify-center"
              aria-label="Close Cart"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Step 1: Cart Items */}
          {activeStep === 'cart' ? (
            items.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <p className="font-serif-display text-xl text-[#D8CEBE]">Your bag is empty.</p>
                <p className="text-xs text-[#9E9484]">
                  Visit the 3D Mahogany Table inside The Sanctum or inspect Ombre Claire to add a handcrafted pen.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#D4AF37]/15">
                {items.map(({ pen, quantity }) => {
                  const cartKey = getCartItemKey(pen);
                  return (
                    <div key={cartKey} className="py-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-serif-display text-lg text-[#F5EFE4] font-semibold">
                          {pen.name}
                        </h3>
                        <p className="text-xs text-[#A99E8D]">
                          {pen.bodyColorName} · {pen.nibColor} nib
                        </p>
                        <p className="font-mono-tabular text-xs text-[#EBD078] mt-1">
                          ${(pen.priceTTD * quantity).toLocaleString()} TTD · ~$
                          {((pen.priceTTD * quantity) / TTD_PER_USD).toFixed(2)} USD
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(cartKey, -1)}
                          className="w-9 h-9 rounded-lg bg-[#1D1813] border border-white/10 text-[#EAE2D3] flex items-center justify-center"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono-tabular text-xs">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(cartKey, 1)}
                          className="w-9 h-9 rounded-lg bg-[#1D1813] border border-white/10 text-[#EAE2D3] flex items-center justify-center"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(cartKey)}
                          className="w-9 h-9 rounded-lg bg-[#271114] border border-[#6B1D24] text-[#F2C3C8] flex items-center justify-center ml-1"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            /* Step 2: Complete Payment Hub */
            <div className="space-y-5 pb-4">
              <button
                type="button"
                onClick={() => setCheckoutStep('cart')}
                className="text-xs text-[#D4AF37] hover:underline"
              >
                ← Back to Study Bag
              </button>

              {/* Order Summary (Pen Name, Price TTD + USD, Qty) */}
              <div className="bg-[#161310] border border-[#D4AF37]/30 rounded-2xl p-4 space-y-2">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#D4AF37]">
                  Order Summary
                </p>
                {items.map((i) => (
                  <div
                    key={getCartItemKey(i.pen)}
                    className="flex items-center justify-between text-xs text-[#EAE2D3] gap-2"
                  >
                    <span className="truncate">
                      {i.pen.name} (Qty {i.quantity})
                    </span>
                    <span className="font-mono-tabular shrink-0 text-[#EBD078]">
                      ${(i.pen.priceTTD * i.quantity).toLocaleString()} TTD
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-sm font-semibold">
                  <span>Total</span>
                  <span className="font-mono-tabular text-[#EBD078]">
                    ${subtotalTTD.toLocaleString()} TTD · ${subtotalUSD} USD
                  </span>
                </div>
              </div>

              {/* Customer Picks Who To Pay */}
              <div className="space-y-2">
                <p className="text-xs text-[#BDB2A1]">Choose who to pay:</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRecipient('avinash')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                      recipient === 'avinash'
                        ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                        : 'bg-[#181411] text-[#EAE2D3] border-white/15'
                    }`}
                  >
                    Pay Avinash / Velumiratio
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecipient('wavelord')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                      recipient === 'wavelord'
                        ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                        : 'bg-[#181411] text-[#EAE2D3] border-white/15'
                    }`}
                  >
                    Pay WaveLord
                  </button>
                </div>
              </div>

              {copiedBanner && (
                <div className="bg-[#191510] border border-[#D4AF37]/45 rounded-xl px-3 py-2 text-xs text-[#EBD078]">
                  {copiedBanner}
                </div>
              )}

              {/* FOR TRINIDAD / LOCAL */}
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.15em] text-[#D4AF37]">
                  For Trinidad / Local
                </p>
                <div className="space-y-2">
                  {renderProviderButton('Pay with WiPay', activeLinks.wipay, <CreditCard className="w-4 h-4 text-[#D4AF37]" />)}
                  {renderProviderButton('Pay with PayWise', activeLinks.paywise, <CreditCard className="w-4 h-4 text-[#D4AF37]" />)}
                  {renderProviderButton('Pay with Wam', activeLinks.wam, <CreditCard className="w-4 h-4 text-[#D4AF37]" />)}
                  {renderProviderButton('Pay with Fygaro', activeLinks.fygaro, <CreditCard className="w-4 h-4 text-[#D4AF37]" />)}

                  {/* 5. Bank Transfer */}
                  <div className="rounded-xl bg-[#1B1713] border border-[#D4AF37]/35 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowBankPanel((v) => !v)}
                      className="w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-center justify-between text-xs font-medium text-[#F5EFE4]"
                    >
                      <span className="flex items-center gap-2">
                        <Landmark className="w-4 h-4 text-[#D4AF37]" />
                        <span>Bank Transfer</span>
                      </span>
                      <span className="text-[11px] text-[#D4AF37]">
                        {showBankPanel ? 'Hide Details' : 'View Details'}
                      </span>
                    </button>
                    {showBankPanel && (
                      <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 space-y-2.5 text-xs">
                        <p className="text-[#CFC5B6] whitespace-pre-line">
                          {activeLinks.bankDetails.trim()
                            ? activeLinks.bankDetails
                            : 'Bank details not set up yet — Contact us on WhatsApp or @velumiratio for Republic / FCB / Scotia account details.'}
                        </p>
                        <label className="min-h-[42px] px-3 py-2 rounded-lg bg-[#0E0C0A] border border-[#D4AF37]/35 text-[#EBD078] flex items-center justify-center gap-1.5 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {proofPhotoName
                              ? `Proof Uploaded: ${proofPhotoName}`
                              : 'Upload Proof of Payment - Photo'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setProofPhotoName(file.name);
                                setProofSubmitted(true);
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                        {proofSubmitted && (
                          <p className="text-[#EBD078] flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Receipt attached! Please confirm via WhatsApp or Email.</span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 6. Cash on Delivery - Trinidad Only */}
                  <div className="rounded-xl bg-[#1B1713] border border-[#D4AF37]/35 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowCodPanel((v) => !v)}
                      className="w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-center justify-between text-xs font-medium text-[#F5EFE4]"
                    >
                      <span className="flex items-center gap-2">
                        <Banknote className="w-4 h-4 text-[#D4AF37]" />
                        <span>Cash on Delivery - Trinidad Only</span>
                      </span>
                      <span className="text-[11px] text-[#D4AF37]">
                        {showCodPanel ? 'Hide Form' : 'Local Delivery'}
                      </span>
                    </button>
                    {showCodPanel && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setCodSubmitted(true);
                        }}
                        className="px-3.5 pb-3.5 pt-2 border-t border-white/10 space-y-2 text-xs"
                      >
                        <p className="text-[#A99E8D]">
                          Total due on delivery:{' '}
                          <strong className="text-[#EBD078] font-mono-tabular">
                            ${subtotalTTD.toLocaleString()} TTD
                          </strong>{' '}
                          (Trinidad local delivery only)
                        </p>
                        <input
                          type="text"
                          required
                          placeholder="Full Name"
                          value={codName}
                          onChange={(e) => setCodName(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A0A0A] border border-white/15 text-[#F5EFE4]"
                        />
                        <input
                          type="tel"
                          required
                          placeholder="Trinidad Phone / WhatsApp"
                          value={codPhone}
                          onChange={(e) => setCodPhone(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A0A0A] border border-white/15 text-[#F5EFE4]"
                        />
                        <input
                          type="text"
                          required
                          placeholder="Delivery Area / Address in Trinidad"
                          value={codAddress}
                          onChange={(e) => setCodAddress(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A0A0A] border border-white/15 text-[#F5EFE4]"
                        />
                        <button
                          type="submit"
                          className="w-full min-h-[40px] rounded-lg bg-[#D4AF37] text-[#0A0A0A] font-semibold"
                        >
                          Confirm Local Cash on Delivery
                        </button>
                        {codSubmitted && (
                          <p className="text-[#EBD078]">
                            Confirmed for {codName}! Message @velumiratio or WhatsApp to coordinate meetup.
                          </p>
                        )}
                      </form>
                    )}
                  </div>
                </div>
              </div>

              {/* FOR INTERNATIONAL / WORLDWIDE */}
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.15em] text-[#D4AF37]">
                  For International / Worldwide
                </p>
                <div className="space-y-2">
                  {renderProviderButton('Pay with PayPal', activeLinks.paypal, <Globe className="w-4 h-4 text-[#D4AF37]" />)}
                  {renderProviderButton('Pay with Wise', activeLinks.wise, <Globe className="w-4 h-4 text-[#D4AF37]" />)}
                  {renderProviderButton('Pay with Payoneer', activeLinks.payoneer, <Globe className="w-4 h-4 text-[#D4AF37]" />)}
                  {renderProviderButton('Pay with HandyPay Link', activeLinks.handypay, <Globe className="w-4 h-4 text-[#D4AF37]" />)}
                </div>
              </div>

              {/* FOR TIPS / SUPPORT */}
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.15em] text-[#D4AF37]">
                  For Tips / Support
                </p>
                <div className="space-y-2">
                  {renderProviderButton(
                    'Buy Me a Coffee',
                    activeLinks.buyMeACoffee,
                    <Coffee className="w-4 h-4 text-[#D4AF37]" />,
                    'Tip the Castle - if you have it'
                  )}
                  {renderProviderButton('Ko-fi', activeLinks.kofi, <Coffee className="w-4 h-4 text-[#D4AF37]" />)}
                  {renderProviderButton('Patreon', activeLinks.patreon, <Coffee className="w-4 h-4 text-[#D4AF37]" />)}
                </div>
              </div>

              {/* DIRECT ORDER CHANNELS (14, 15, 16) */}
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.15em] text-[#D4AF37]">
                  Direct Studio Channels
                </p>
                <div className="space-y-2">
                  <a
                    href="https://www.instagram.com/velumiratio/"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => copyMessage('Instagram @velumiratio')}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center justify-center gap-2 hover:bg-[#E7C658]"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Order via Instagram @velumiratio</span>
                  </a>

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1A1612] border border-[#D4AF37]/40 text-xs text-[#EAE2D3] flex items-center justify-center gap-2 hover:border-[#D4AF37]"
                  >
                    <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                    <span>Order via WhatsApp</span>
                  </a>

                  <a
                    href={mailtoHref}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1A1612] border border-[#D4AF37]/40 text-xs text-[#EAE2D3] flex items-center justify-center gap-2 hover:border-[#D4AF37]"
                  >
                    <Mail className="w-4 h-4 text-[#D4AF37]" />
                    <span>Order via Email (WaveLord + Avinash)</span>
                  </a>
                </div>
              </div>

              <p className="text-[11px] text-[#9E9484] leading-relaxed pt-2 border-t border-white/10">
                Secure payments are handled by the payment provider. We never see your card details. Stripe / Cash App / Zelle do NOT work directly for Trinidad businesses, so we use WiPay / PayWise / Wam / PayPal / Wise instead.
              </p>
            </div>
          )}
        </div>

        {/* Sticky Cart Footer when on Step 1 */}
        {activeStep === 'cart' && items.length > 0 && (
          <div className="pt-4 border-t border-[#D4AF37]/25 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#BDB2A1]">Subtotal</span>
              <span className="font-mono-tabular text-base font-semibold text-[#EBD078]">
                ${subtotalTTD.toLocaleString()} TTD · ${subtotalUSD} USD
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCheckoutStep('payment')}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-sm hover:bg-[#E7C658] transition"
            >
              Checkout — Open Payment Hub
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
