import { useEffect, useState } from 'react';
import { Check, Copy, Download, MessageCircle, Share2, X } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import {
  canShareFilesInBrowser,
  copyOrderCardToClipboard,
  downloadBlobAsFile,
  generateOrderConfirmationBlob,
  shareOrderCardWithImage,
} from '../lib/orderImageCard';

export function WhatsAppOrderModal() {
  const { whatsAppOrderModal, closeWhatsAppOrderModal, showToast } = useStore();
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);
  const [copiedImage, setCopiedImage] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!whatsAppOrderModal) {
      setCardBlob(null);
      setCardPreviewUrl(null);
      setCopiedImage(false);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setGenerating(true);
    setCopiedImage(false);

    generateOrderConfirmationBlob(
      whatsAppOrderModal.items,
      whatsAppOrderModal.totalAmount,
      whatsAppOrderModal.orderNumber
    )
      .then((blob) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setCardBlob(blob);
        setCardPreviewUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setCardBlob(null);
          setCardPreviewUrl(null);
        }
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [whatsAppOrderModal]);

  if (!whatsAppOrderModal) return null;

  const filename = whatsAppOrderModal.orderNumber
    ? `SIRIMAGGA-${whatsAppOrderModal.orderNumber}.png`
    : 'SIRIMAGGA-Order-Confirmation.png';

  const handleCopyCard = async () => {
    if (!cardBlob) return;
    const ok = await copyOrderCardToClipboard(cardBlob);
    if (ok) {
      setCopiedImage(true);
      showToast('Order photo card copied! Paste (Ctrl+V) inside WhatsApp chat.');
    } else {
      showToast('Clipboard copy unavailable here — use Download Image or Share instead.', 'info');
    }
  };

  const handleOpenWhatsAppWithCopy = () => {
    if (cardBlob) {
      void copyOrderCardToClipboard(cardBlob).then((ok) => {
        if (ok) {
          setCopiedImage(true);
        }
      });
    }
  };

  const handleDownloadCard = () => {
    if (!cardBlob) return;
    downloadBlobAsFile(cardBlob, filename);
    showToast('Order confirmation image downloaded.');
  };

  const handleMobileShare = async () => {
    if (!cardBlob) return;
    const result = await shareOrderCardWithImage(
      cardBlob,
      whatsAppOrderModal.messageText,
      whatsAppOrderModal.orderNumber
    );
    if (result === 'unsupported') {
      showToast('Direct image sharing is not supported in this browser; use Copy or Download.', 'info');
    }
  };

  const showShareButton = canShareFilesInBrowser() && Boolean(cardBlob);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#332821]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-order-modal-title"
      onClick={closeWhatsAppOrderModal}
    >
      <div
        className="bg-[#FAF6EE] border border-[#B18A4A]/45 rounded-lg max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-5 sm:p-6 space-y-4 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeWhatsAppOrderModal}
          aria-label="Close WhatsApp order confirmation"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white border border-[#B18A4A]/35 text-[#332821] hover:text-[#651D2D] flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="pr-8 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#651D2D]">
            Customer Order Confirmation
          </p>
          <h2
            id="wa-order-modal-title"
            className="font-serif-display text-xl sm:text-2xl font-semibold text-[#332821]"
          >
            Send Order & Saree Image on WhatsApp
          </h2>
          <p className="text-xs text-[#6A5A4E]">
            Your visual confirmation card below includes the saree photo, Product ID, price, and total.
          </p>
        </div>

        {/* Visual Confirmation Card Preview */}
        <div className="bg-[#EFE7D6] border border-[#B18A4A]/40 rounded-md overflow-hidden">
          {generating ? (
            <div className="py-12 text-center text-xs text-[#6A5A4E]">
              Preparing saree confirmation image...
            </div>
          ) : cardPreviewUrl ? (
            <img
              src={cardPreviewUrl}
              alt="SIRIMAGGA Order Confirmation Card"
              className="w-full h-auto block"
            />
          ) : (
            <div className="p-4 space-y-2 text-xs text-[#332821]">
              {whatsAppOrderModal.items.map((item) => (
                <div key={`${item.productId}-${item.color}`} className="flex items-center gap-3">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-12 h-12 rounded object-cover border border-[#B18A4A]/30"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold truncate">{item.title}</p>
                    <p className="text-[#6A5A4E]">
                      {item.productCode} · Qty {item.quantity}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="space-y-2.5">
          <a
            href={whatsAppOrderModal.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleOpenWhatsAppWithCopy}
            className="w-full py-3 px-4 bg-[#1B5E3A] text-[#F5EFE4] text-sm font-semibold rounded-md hover:bg-[#14472B] transition-colors inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Open WhatsApp & Send Details</span>
          </a>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!cardBlob}
              onClick={handleCopyCard}
              className="py-2.5 px-3 border border-[#651D2D] text-[#651D2D] bg-white text-xs font-semibold rounded-md hover:bg-[#651D2D]/5 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-1.5"
            >
              {copiedImage ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Copied — Paste (Ctrl+V) in Chat</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>Copy Photo Card for WhatsApp</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!cardBlob}
              onClick={handleDownloadCard}
              className="py-2.5 px-3 border border-[#B18A4A]/60 text-[#332821] bg-white text-xs font-semibold rounded-md hover:border-[#651D2D] hover:text-[#651D2D] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Download Photo Card</span>
            </button>
          </div>

          {showShareButton && (
            <button
              type="button"
              onClick={handleMobileShare}
              className="w-full py-2.5 px-3 border border-[#1B5E3A] text-[#1B5E3A] bg-white text-xs font-semibold rounded-md hover:bg-[#1B5E3A]/5 transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>Share Photo + Details Directly (Mobile)</span>
            </button>
          )}

          <p className="text-[11px] text-[#6A5A4E] leading-relaxed">
            When WhatsApp Web opens, the product details and image link are pre-filled. You can also press{' '}
            <strong className="text-[#332821]">Ctrl+V (or Paste)</strong> in the chat box to attach the saree photo card directly.
          </p>
        </div>
      </div>
    </div>
  );
}
