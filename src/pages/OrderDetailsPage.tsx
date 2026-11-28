import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, MessageCircle, Package, Receipt } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useStore } from '../contexts/StoreContext';
import { formatINR } from '../data/demoData';
import type { Language } from '../i18n/translations';
import { handleImageError, resolveImageUrl } from '../lib/media';
import { WHATSAPP_COPY, buildOrderMessage, buildWhatsAppUrl } from '../lib/whatsapp';

const PAGE_COPY: Record<
  Language,
  {
    backToOrders: string;
    orderDetailsTitle: string;
    notFoundTitle: string;
    notFoundBody: string;
    itemsHeading: string;
    summaryHeading: string;
    subtotal: string;
    shipping: string;
    free: string;
    discount: string;
    total: string;
    paymentMethod: string;
    paymentStatus: string;
    customerNote: string;
    shippingHeading: string;
  }
> = {
  en: {
    backToOrders: 'Back to Saved Orders',
    orderDetailsTitle: 'Order Details',
    notFoundTitle: 'Order Not Found',
    notFoundBody: 'We could not find this order in your saved browser history.',
    itemsHeading: 'Ordered Sarees',
    summaryHeading: 'Payment & Order Summary',
    subtotal: 'Subtotal',
    shipping: 'Shipping',
    free: 'Complimentary',
    discount: 'Discount',
    total: 'Order Total',
    paymentMethod: 'Payment Method',
    paymentStatus: 'Payment Status',
    customerNote: 'Order Note',
    shippingHeading: 'Delivery Destination',
  },
  hi: {
    backToOrders: 'मेरे ऑर्डर्स पर वापस जाएं',
    orderDetailsTitle: 'ऑर्डर विवरण',
    notFoundTitle: 'ऑर्डर नहीं मिला',
    notFoundBody: 'यह ऑर्डर आपके ब्राउज़र इतिहास में नहीं मिला।',
    itemsHeading: 'ऑर्डर की गई साड़ियाँ',
    summaryHeading: 'भुगतान और ऑर्डर सारांश',
    subtotal: 'उप-योग',
    shipping: 'डिलीवरी शुल्क',
    free: 'निःशुल्क',
    discount: 'छूट',
    total: 'कुल राशि',
    paymentMethod: 'भुगतान माध्यम',
    paymentStatus: 'भुगतान स्थिति',
    customerNote: 'ग्राहक नोट',
    shippingHeading: 'डिलीवरी पता',
  },
  kn: {
    backToOrders: 'ನನ್ನ ಆರ್ಡರ್‌ಗಳಿಗೆ ಹಿಂತಿರುಗಿ',
    orderDetailsTitle: 'ಆರ್ಡರ್ ವಿವರಗಳು',
    notFoundTitle: 'ಆರ್ಡರ್ ಕಂಡುಬಂದಿಲ್ಲ',
    notFoundBody: 'ನಿಮ್ಮ ಬ್ರೌಸರ್ ಇತಿಹಾಸದಲ್ಲಿ ಈ ಆರ್ಡರ್ ಲಭ್ಯವಿಲ್ಲ.',
    itemsHeading: 'ಆರ್ಡರ್ ಮಾಡಿದ ಸೀರೆಗಳು',
    summaryHeading: 'ಪಾವತಿ ಮತ್ತು ಆರ್ಡರ್ ಸಾರಾಂಶ',
    subtotal: 'ಉಪಮೊತ್ತ',
    shipping: 'ವಿತರಣಾ ಶುಲ್ಕ',
    free: 'ಉಚಿತ',
    discount: 'ರಿಯಾಯಿತಿ',
    total: 'ಒಟ್ಟು ಮೊತ್ತ',
    paymentMethod: 'ಪಾವತಿ ವಿಧಾನ',
    paymentStatus: 'ಪಾವತಿ ಸ್ಥಿತಿ',
    customerNote: 'ಗ್ರಾಹಕರ ಟಿಪ್ಪಣಿ',
    shippingHeading: 'ವಿತರಣಾ ವಿಳಾಸ',
  },
};

function formatDate(ts: unknown): string {
  if (!ts || typeof ts !== 'object') return 'Just now';
  const seconds = (ts as { seconds?: number }).seconds;
  if (typeof seconds !== 'number') return 'Just now';
  return new Date(seconds * 1000).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function OrderDetailsPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { orders, cancelLocalOrder, showToast } = useStore();
  const { lang, t, localizeOrderStatus, localizeProductTitle, localizeColor } = useLanguage();

  const copy = PAGE_COPY[lang];
  const order = orders.find((o) => o.id === orderId || o.orderNumber === orderId) || null;

  useEffect(() => {
    document.title = order
      ? `${order.orderNumber} · ${copy.orderDetailsTitle} | SIRIMAGGA`
      : `${copy.orderDetailsTitle} | SIRIMAGGA`;
  }, [order, copy.orderDetailsTitle]);

  const handleCancelOrder = () => {
    if (!order || order.status !== 'Order Placed') return;
    cancelLocalOrder(order.id);
    showToast(`${order.orderNumber} — ${localizeOrderStatus('Cancelled')}`, 'info');
  };

  if (!order) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <Package className="w-10 h-10 text-[#B18A4A] mx-auto" />
        <h1 className="font-serif-display text-2xl font-semibold text-[#332821]">
          {copy.notFoundTitle}
        </h1>
        <p className="text-sm text-[#6A5A4E]">{copy.notFoundBody}</p>
        <Link
          to="/account?tab=orders"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#651D2D] text-[#F5EFE4] text-sm font-medium rounded-md"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{copy.backToOrders}</span>
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#B18A4A]/25 pb-5">
        <div className="space-y-1">
          <Link
            to="/account?tab=orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#651D2D] hover:underline mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{copy.backToOrders}</span>
          </Link>
          <p className="text-xs text-[#6A5A4E]">
            {t.account.orderPrefix}{' '}
            <strong className="font-mono-code text-[#332821]">{order.orderNumber}</strong> ·{' '}
            {t.trackOrder.placedOn} {formatDate(order.createdAt)}
          </p>
          <h1 className="font-serif-display text-2xl sm:text-3xl font-semibold text-[#651D2D]">
            {localizeOrderStatus(order.status)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={buildWhatsAppUrl(
              buildOrderMessage({
                lang,
                orderNumber: order.orderNumber,
                status: order.status,
              })
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1B5E3A] text-[#F5EFE4] text-xs font-semibold rounded-md hover:bg-[#14472B] transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>{WHATSAPP_COPY[lang].orderHelpBtn}</span>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-[#FAF6EE] border border-[#B18A4A]/30 rounded-lg p-6 space-y-4">
          <h2 className="font-serif-display text-lg font-semibold text-[#332821]">
            {copy.itemsHeading} ({order.items.length})
          </h2>
          <div className="divide-y divide-[#B18A4A]/20">
            {order.items.map((item, idx) => {
              const displayTitle = localizeProductTitle(item.productCode, item.title);
              return (
                <div key={idx} className="py-3.5 first:pt-0 last:pb-0 flex items-center gap-4">
                  <img
                    src={resolveImageUrl(item.image)}
                    alt={displayTitle}
                    referrerPolicy="no-referrer"
                    onError={handleImageError}
                    className="w-16 h-14 rounded object-cover bg-[#EFE7D6] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#332821]">{displayTitle}</p>
                    <p className="text-xs text-[#6A5A4E] mt-0.5">
                      {localizeColor(item.color)} · {t.account.qtyLabel} {item.quantity} ·{' '}
                      <span className="font-mono-code">{item.productCode}</span>
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-[#332821] tabular-nums shrink-0">
                    {formatINR(item.unitPrice * item.quantity)}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-6">
          <section className="bg-[#FAF6EE] border border-[#B18A4A]/30 rounded-lg p-6 space-y-3">
            <h2 className="font-serif-display text-lg font-semibold text-[#332821] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#651D2D]" />
              <span>{copy.shippingHeading}</span>
            </h2>
            <div className="text-xs text-[#6A5A4E] space-y-1 leading-relaxed">
              <p className="font-semibold text-sm text-[#332821]">{order.customerName}</p>
              <p>{order.shippingAddress.addressLine}</p>
              <p>
                {order.shippingAddress.city}, {order.shippingAddress.state} –{' '}
                <span className="font-mono-code">{order.shippingAddress.pincode}</span>
              </p>
              <p className="pt-1 font-mono-code text-[#332821]">{order.customerPhone}</p>
            </div>
            {order.customerNote && (
              <p className="pt-2 border-t border-[#B18A4A]/20 text-xs text-[#6A5A4E]">
                <strong className="text-[#332821]">{copy.customerNote}:</strong> {order.customerNote}
              </p>
            )}
          </section>

          <section className="bg-[#FAF6EE] border border-[#B18A4A]/30 rounded-lg p-6 space-y-3">
            <h2 className="font-serif-display text-lg font-semibold text-[#332821] flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#651D2D]" />
              <span>{copy.summaryHeading}</span>
            </h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between text-[#6A5A4E]">
                <dt>{copy.subtotal}</dt>
                <dd className="tabular-nums font-medium text-[#332821]">{formatINR(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-[#6A5A4E]">
                <dt>{copy.shipping}</dt>
                <dd className="tabular-nums font-medium text-[#332821]">
                  {order.shippingCharge === 0 ? copy.free : formatINR(order.shippingCharge)}
                </dd>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-[#1B5E3A]">
                  <dt>
                    {copy.discount}
                    {order.discountCode ? ` (${order.discountCode})` : ''}
                  </dt>
                  <dd className="tabular-nums font-medium">-{formatINR(order.discountAmount)}</dd>
                </div>
              )}
              <div className="flex justify-between pt-2.5 border-t border-[#B18A4A]/25 text-sm font-bold text-[#332821]">
                <dt>{copy.total}</dt>
                <dd className="tabular-nums text-[#651D2D]">{formatINR(order.totalAmount)}</dd>
              </div>
            </dl>

            {order.status === 'Order Placed' && (
              <div className="pt-3 border-t border-[#B18A4A]/20">
                <button
                  type="button"
                  onClick={handleCancelOrder}
                  className="text-xs font-semibold text-[#651D2D] hover:underline"
                >
                  {t.account.cancelOrderBtn}
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
