import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  MessageCircle,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useStore } from '../contexts/StoreContext';
import { DEMO_DISCOUNTS, formatINR } from '../data/demoData';
import { handleImageError, resolveImageUrl } from '../lib/media';
import {
  WHATSAPP_COPY,
  buildPlacedOrderMessage,
  buildWhatsAppUrl,
} from '../lib/whatsapp';
import type { CartItem, Discount, Order } from '../types';

const INDIAN_STATES = [
  'Karnataka',
  'Maharashtra',
  'Tamil Nadu',
  'Telangana',
  'Andhra Pradesh',
  'Kerala',
  'Gujarat',
  'Delhi',
  'Rajasthan',
  'West Bengal',
  'Uttar Pradesh',
  'Madhya Pradesh',
  'Other Indian State / UT',
];

export function CheckoutPage() {
  const {
    cart,
    cartSubtotal,
    clearCart,
    storeSettings,
    addresses,
    placeLocalOrder,
    showToast,
    openWhatsAppOrderModal,
  } = useStore();
  const { lang, t, localizeProductTitle, localizeColor } = useLanguage();
  const location = useLocation();
  const navDiscount = (location.state as { appliedDiscount?: Discount } | null)?.appliedDiscount || null;

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Karnataka');
  const [pincode, setPincode] = useState('');
  const [customerNote, setCustomerNote] = useState('');

  const [couponCode, setCouponCode] = useState(navDiscount?.code || '');
  const [appliedDiscount, setAppliedDiscount] = useState<Discount | null>(navDiscount);
  const [placedOrderInfo, setPlacedOrderInfo] = useState<{
    orderNumber: string;
    email: string;
    total: number;
    items: CartItem[];
  } | null>(null);

  useEffect(() => {
    document.title = `${t.checkout.title} | SIRIMAGGA`;
  }, [t.checkout.title]);

  useEffect(() => {
    if (addresses.length > 0 && !addressLine) {
      const def = addresses.find((a) => a.isDefault) || addresses[0];
      setAddressLine(def.addressLine);
      setCity(def.city);
      setStateName(def.state);
      setPincode(def.pincode);
      if (!customerPhone) setCustomerPhone(def.phone);
      if (!customerName) setCustomerName(def.recipientName);
    }
  }, [addresses, addressLine, customerPhone, customerName]);

  const shippingCharge =
    cartSubtotal === 0 || cartSubtotal >= storeSettings.freeShippingThreshold
      ? 0
      : storeSettings.standardShippingFee;

  const discountAmount = appliedDiscount
    ? appliedDiscount.discountType === 'percentage'
      ? Math.round((cartSubtotal * appliedDiscount.value) / 100)
      : Math.min(cartSubtotal, appliedDiscount.value)
    : 0;

  const totalAmount = Math.max(0, cartSubtotal + shippingCharge - discountAmount);

  const handleApplyCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;

    const found = DEMO_DISCOUNTS.find((d) => d.code === code) || null;
    if (!found || !found.isActive) {
      showToast(t.cart.invalidDiscount, 'error');
      return;
    }
    if (cartSubtotal < found.minOrderAmount) {
      showToast(`${t.cart.minOrderRequired} (${formatINR(found.minOrderAmount)})`, 'error');
      return;
    }
    setAppliedDiscount(found);
    showToast(`${t.cart.appliedSuccess}: ${found.code}`);
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    if (!/^[0-9]{6}$/.test(pincode.trim())) {
      showToast(t.checkout.errPincode, 'error');
      return;
    }

    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const orderNumber = `SRM-${new Date().getFullYear().toString().slice(-2)}${String(
      Math.floor(10000 + Math.random() * 89999)
    )}`;
    const nowSec = Math.floor(Date.now() / 1000);

    const localOrder: Order = {
      id: orderId,
      orderNumber,
      customerId: 'guest',
      customerName: customerName.trim().slice(0, 120),
      customerEmail: customerEmail.trim().toLowerCase().slice(0, 160),
      customerPhone: customerPhone.trim().slice(0, 20),
      shippingAddress: {
        addressLine: addressLine.trim().slice(0, 300),
        city: city.trim().slice(0, 80),
        state: stateName.trim().slice(0, 80),
        pincode: pincode.trim().slice(0, 6),
      },
      items: cart.map((item) => ({
        productId: item.productId,
        productCode: item.productCode,
        title: item.title,
        color: item.color,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        image: item.image,
      })),
      subtotal: cartSubtotal,
      shippingCharge,
      ...(appliedDiscount?.code ? { discountCode: appliedDiscount.code } : {}),
      discountAmount,
      totalAmount,
      paymentMethod: 'COD',
      paymentStatus: 'Pending',
      status: 'Order Placed',
      ...(customerNote.trim() ? { customerNote: customerNote.trim().slice(0, 500) } : {}),
      createdAt: { seconds: nowSec },
      updatedAt: { seconds: nowSec },
    };

    const orderedItemsSnapshot = [...cart];
    placeLocalOrder(localOrder);
    clearCart();
    setPlacedOrderInfo({
      orderNumber,
      email: localOrder.customerEmail,
      total: totalAmount,
      items: orderedItemsSnapshot,
    });
    const msg = buildPlacedOrderMessage({
      orderNumber,
      items: orderedItemsSnapshot,
      totalAmount,
    });
    openWhatsAppOrderModal({
      items: orderedItemsSnapshot,
      totalAmount,
      orderNumber,
      whatsappUrl: buildWhatsAppUrl(msg),
      messageText: msg,
    });
    showToast(`Order ${orderNumber} ready for WhatsApp confirmation.`);
  };

  if (placedOrderInfo) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-[#FAF6EE] border border-[#B18A4A]/40 rounded-lg p-8 sm:p-10 text-center space-y-5">
          <CheckCircle2 className="w-12 h-12 text-[#651D2D] mx-auto" />
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.14em] text-[#651D2D] font-semibold">
              {t.checkout.orderReceivedKicker}
            </p>
            <h1 className="font-serif-display text-3xl font-semibold text-[#332821]">
              {t.checkout.thankYouTitle}
            </h1>
            <p className="text-sm text-[#6A5A4E]">
              <strong className="font-mono-code text-[#332821]">{placedOrderInfo.orderNumber}</strong> ·{' '}
              <strong className="tabular-nums text-[#332821]">{formatINR(placedOrderInfo.total)}</strong>
            </p>
          </div>

          <div className="bg-white border border-[#B18A4A]/25 rounded-md p-4 text-xs text-[#332821] text-left space-y-1.5">
            <p className="font-semibold text-[#651D2D]">{t.checkout.whatNext}</p>
            <p>{t.checkout.nextStep1}</p>
            <p>{t.checkout.nextStep2}</p>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/account"
              className="px-6 py-2.5 border border-[#651D2D] text-[#651D2D] text-sm font-medium rounded-md hover:bg-[#651D2D]/5"
            >
              {t.checkout.viewAccountBtn}
            </Link>
            <button
              type="button"
              onClick={() => {
                const msg = buildPlacedOrderMessage({
                  orderNumber: placedOrderInfo.orderNumber,
                  items: placedOrderInfo.items,
                  totalAmount: placedOrderInfo.total,
                });
                openWhatsAppOrderModal({
                  items: placedOrderInfo.items,
                  totalAmount: placedOrderInfo.total,
                  orderNumber: placedOrderInfo.orderNumber,
                  whatsappUrl: buildWhatsAppUrl(msg),
                  messageText: msg,
                });
              }}
              className="px-6 py-2.5 bg-[#1B5E3A] text-[#F5EFE4] text-sm font-medium rounded-md hover:bg-[#14472B] transition-colors inline-flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{WHATSAPP_COPY[lang].buyNowWhatsAppBtn}</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (cart.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-serif-display text-3xl text-[#332821]">{t.checkout.emptyTitle}</h1>
        <p className="text-sm text-[#6A5A4E]">{t.checkout.emptySub}</p>
        <Link
          to="/shop"
          className="inline-block px-6 py-2.5 bg-[#651D2D] text-[#F5EFE4] text-sm font-medium rounded-md"
        >
          {t.checkout.browseSarees}
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="border-b border-[#B18A4A]/30 pb-5 mb-8">
        <h1 className="font-serif-display text-3xl font-semibold text-[#332821]">
          {t.checkout.title}
        </h1>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Saved Address Quick Fill */}
          {addresses.length > 0 && (
            <div className="bg-[#FAF6EE] border border-[#B18A4A]/30 rounded-lg p-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#651D2D]">
                {t.checkout.savedAddressesTitle}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setCustomerName(addr.recipientName);
                      setCustomerPhone(addr.phone);
                      setAddressLine(addr.addressLine);
                      setCity(addr.city);
                      setStateName(addr.state);
                      setPincode(addr.pincode);
                    }}
                    className="text-left p-3 bg-white border border-[#B18A4A]/35 rounded-md hover:border-[#651D2D] transition-colors text-xs space-y-1"
                  >
                    <p className="font-semibold text-[#332821]">
                      {addr.label} · {addr.recipientName}
                    </p>
                    <p className="text-[#6A5A4E] line-clamp-2">
                      {addr.addressLine}, {addr.city}, {addr.state} – {addr.pincode}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customer & Shipping Fields */}
          <section className="bg-[#FAF6EE] border border-[#B18A4A]/30 rounded-lg p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold text-[#332821]">
              {t.checkout.deliveryDetails}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#332821] mb-1">
                  {t.checkout.fullName}
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm focus:outline-none focus:border-[#651D2D]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#332821] mb-1">
                  {t.checkout.mobileNumber}
                </label>
                <input
                  type="tel"
                  required
                  minLength={10}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3.5 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm focus:outline-none focus:border-[#651D2D]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#332821] mb-1">
                {t.checkout.emailAddress}
              </label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm focus:outline-none focus:border-[#651D2D]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#332821] mb-1">
                {t.checkout.fullAddress}
              </label>
              <textarea
                required
                rows={2}
                minLength={5}
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder={t.checkout.addressPlaceholder}
                className="w-full px-3.5 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm focus:outline-none focus:border-[#651D2D]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#332821] mb-1">
                  {t.checkout.city}
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm focus:outline-none focus:border-[#651D2D]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#332821] mb-1">
                  {t.checkout.state}
                </label>
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm focus:outline-none focus:border-[#651D2D]"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#332821] mb-1">
                  {t.checkout.pincode}
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="587101"
                  className="w-full px-3.5 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm font-mono-code focus:outline-none focus:border-[#651D2D]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#332821] mb-1">
                {t.checkout.orderNote}
              </label>
              <input
                type="text"
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder={t.checkout.orderNotePlaceholder}
                className="w-full px-3.5 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm focus:outline-none focus:border-[#651D2D]"
              />
            </div>
          </section>
        </div>

        {/* Order Summary Right */}
        <aside className="lg:col-span-5 bg-[#FAF6EE] border border-[#B18A4A]/35 rounded-lg p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-serif-display text-xl font-semibold text-[#332821]">
            {t.checkout.yourOrder} ({cart.reduce((s, i) => s + i.quantity, 0)} {t.checkout.itemsLabel})
          </h2>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {cart.map((item) => {
              const displayTitle = localizeProductTitle(item.productCode, item.title);
              return (
                <div
                  key={`${item.productId}-${item.color}`}
                  className="flex items-center gap-3 pb-3 border-b border-[#B18A4A]/15"
                >
                  <img
                    src={resolveImageUrl(item.image)}
                    alt={displayTitle}
                    referrerPolicy="no-referrer"
                    onError={handleImageError}
                    className="w-14 h-12 rounded object-cover bg-[#EFE7D6] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#332821] truncate">{displayTitle}</p>
                    <p className="text-xs text-[#6A5A4E]">
                      {localizeColor(item.color)} · {t.checkout.qtyLabel} {item.quantity}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[#332821] tabular-nums">
                    {formatINR(item.unitPrice * item.quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder={t.checkout.discountPlaceholder}
              className="flex-1 px-3 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-xs font-mono-code uppercase"
            />
            <button
              type="button"
              onClick={handleApplyCoupon}
              className="px-4 py-2 border border-[#651D2D] text-[#651D2D] text-xs font-semibold rounded-md hover:bg-[#651D2D] hover:text-[#F5EFE4]"
            >
              {t.checkout.apply}
            </button>
          </div>

          <div className="space-y-2 text-sm pt-2 border-t border-[#B18A4A]/25">
            <div className="flex justify-between text-[#6A5A4E]">
              <span>{t.checkout.subtotal}</span>
              <span className="tabular-nums text-[#332821]">{formatINR(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-[#6A5A4E]">
              <span>{t.checkout.shipping}</span>
              <span className="tabular-nums text-[#332821]">
                {shippingCharge === 0 ? t.checkout.complimentary : formatINR(shippingCharge)}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#651D2D]">
                <span>
                  {t.checkout.discount} ({appliedDiscount?.code})
                </span>
                <span className="tabular-nums">- {formatINR(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold text-[#332821] pt-3 border-t border-[#B18A4A]/25">
              <span>{t.checkout.payableTotal}</span>
              <span className="tabular-nums text-[#651D2D]">{formatINR(totalAmount)}</span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 px-5 bg-[#651D2D] text-[#F5EFE4] text-sm font-semibold rounded-md hover:bg-[#4F1522] transition-colors inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{WHATSAPP_COPY[lang].buyNowWhatsAppBtn}</span>
          </button>

          <div className="text-xs text-[#6A5A4E] space-y-1.5 pt-1">
            <p className="flex items-center gap-2">
              <Truck className="w-3.5 h-3.5 text-[#651D2D]" />
              <span>{storeSettings.estimatedDeliveryWindow}</span>
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#651D2D]" />
              <span>{t.checkout.inspectedTaggedNote}</span>
            </p>
          </div>
        </aside>
      </form>
    </main>
  );
}
