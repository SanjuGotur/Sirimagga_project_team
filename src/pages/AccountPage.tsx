import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Heart,
  MapPin,
  MessageCircle,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useLanguage } from '../contexts/LanguageContext';
import { useStore } from '../contexts/StoreContext';
import { formatINR } from '../data/demoData';
import { handleImageError, resolveImageUrl } from '../lib/media';
import { WHATSAPP_COPY, buildOrderMessage, buildWhatsAppUrl } from '../lib/whatsapp';
import type { Order } from '../types';

export function AccountPage() {
  const {
    products,
    wishlistIds,
    orders,
    cancelLocalOrder,
    addresses,
    saveLocalAddress,
    deleteLocalAddress,
    showToast,
  } = useStore();
  const { lang, t, localizeOrderStatus, localizeProductTitle, localizeColor } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') || 'wishlist';

  // New Address Form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Karnataka');
  const [pincode, setPincode] = useState('');

  useEffect(() => {
    document.title = `${t.account.kicker} | SIRIMAGGA`;
  }, [t.account.kicker]);

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[0-9]{6}$/.test(pincode)) {
      showToast(t.account.invalidPincodeToast, 'error');
      return;
    }
    saveLocalAddress({
      label: addrLabel,
      recipientName,
      phone: addrPhone,
      addressLine,
      city,
      state: stateName,
      pincode,
      isDefault: addresses.length === 0,
    });
    setShowAddrForm(false);
    setAddressLine('');
    setCity('');
    setPincode('');
    showToast(t.account.addressSavedToast);
  };

  const handleCancelOrder = (order: Order) => {
    if (order.status !== 'Order Placed') return;
    cancelLocalOrder(order.id);
    showToast(`${order.orderNumber} — ${localizeOrderStatus('Cancelled')}`, 'info');
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="border-b border-[#B18A4A]/30 pb-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#651D2D]">
            {t.account.kicker}
          </p>
          <h1 className="font-serif-display text-3xl font-semibold text-[#332821] mt-1">
            {t.account.yourAccountFallback}
          </h1>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-8 border-b border-[#B18A4A]/20 pb-3">
        {[
          { id: 'wishlist', label: `${t.account.tabWishlist} (${wishlistProducts.length})`, icon: Heart },
          { id: 'orders', label: `${t.account.tabOrders} (${orders.length})`, icon: Package },
          { id: 'addresses', label: `${t.account.tabAddresses} (${addresses.length})`, icon: MapPin },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSearchParams({ tab: tab.id })}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#651D2D] text-[#F5EFE4]'
                  : 'bg-[#FAF6EE] text-[#332821] hover:bg-[#EFE7D6]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'orders' && (
        <section className="space-y-6">
          {orders.length === 0 ? (
            <div className="bg-[#FAF6EE] border border-[#B18A4A]/30 rounded-lg p-12 text-center space-y-4">
              <Package className="w-10 h-10 text-[#B18A4A] mx-auto" />
              <p className="font-serif-display text-xl text-[#332821]">{t.account.noOrdersTitle}</p>
              <Link
                to="/shop"
                className="inline-block px-5 py-2.5 bg-[#651D2D] text-[#F5EFE4] text-sm font-medium rounded-md"
              >
                {t.account.exploreSarees}
              </Link>
            </div>
          ) : (
            orders.map((order) => (
              <article
                key={order.id}
                className="bg-[#FAF6EE] border border-[#B18A4A]/30 rounded-lg p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#B18A4A]/20">
                  <div>
                    <p className="text-xs text-[#6A5A4E]">
                      {t.account.orderPrefix}{' '}
                      <strong className="font-mono-code text-[#332821]">{order.orderNumber}</strong>
                    </p>
                    <p className="font-serif-display text-lg font-semibold text-[#651D2D] mt-0.5">
                      {t.account.statusPrefix}: {localizeOrderStatus(order.status)}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-base font-bold text-[#332821] tabular-nums">
                      {formatINR(order.totalAmount)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {order.items.map((item, idx) => {
                    const displayTitle = localizeProductTitle(item.productCode, item.title);
                    return (
                      <div key={idx} className="flex items-center gap-3 text-sm">
                        <img
                          src={resolveImageUrl(item.image)}
                          alt={displayTitle}
                          referrerPolicy="no-referrer"
                          onError={handleImageError}
                          className="w-12 h-10 rounded object-cover bg-[#EFE7D6]"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-[#332821] truncate">{displayTitle}</p>
                          <p className="text-xs text-[#6A5A4E]">
                            {localizeColor(item.color)} · {t.account.qtyLabel} {item.quantity} ·{' '}
                            <span className="font-mono-code">{item.productCode}</span>
                          </p>
                        </div>
                        <span className="tabular-nums font-medium">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-[#B18A4A]/20 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6A5A4E]">
                  <span>
                    {t.account.deliverTo}: {order.shippingAddress.addressLine},{' '}
                    {order.shippingAddress.city}, {order.shippingAddress.state} –{' '}
                    {order.shippingAddress.pincode}
                  </span>
                  <div className="flex flex-wrap items-center gap-4">
                    <Link
                      to={`/orders/${order.id}`}
                      className="text-[#651D2D] font-semibold hover:underline"
                    >
                      {lang === 'hi'
                        ? 'ऑर्डर विवरण'
                        : lang === 'kn'
                        ? 'ಆರ್ಡರ್ ವಿವರಗಳು'
                        : 'Order Details'}
                    </Link>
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
                      className="inline-flex items-center gap-1 text-[#1B5E3A] font-medium hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{WHATSAPP_COPY[lang].navChipLabel}</span>
                    </a>
                    {order.status === 'Order Placed' && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(order)}
                        className="text-[#651D2D] font-medium hover:underline"
                      >
                        {t.account.cancelOrderBtn}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {activeTab === 'wishlist' && (
        <section>
          {wishlistProducts.length === 0 ? (
            <div className="bg-[#FAF6EE] border border-[#B18A4A]/30 rounded-lg p-12 text-center space-y-3">
              <p className="font-serif-display text-xl text-[#332821]">{t.account.emptyWishlist}</p>
              <Link
                to="/shop"
                className="inline-block px-5 py-2.5 bg-[#651D2D] text-[#F5EFE4] text-sm font-medium rounded-md"
              >
                {t.account.exploreSarees}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {wishlistProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'addresses' && (
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display text-xl font-semibold text-[#332821]">
              {t.account.savedAddressesHeading}
            </h2>
            <button
              type="button"
              onClick={() => setShowAddrForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#651D2D] text-[#F5EFE4] text-xs font-semibold rounded-md hover:bg-[#4F1522]"
            >
              <Plus className="w-4 h-4" />
              <span>{t.account.addNewAddress}</span>
            </button>
          </div>

          {showAddrForm && (
            <form
              onSubmit={handleAddAddress}
              className="bg-[#FAF6EE] border border-[#B18A4A]/35 rounded-lg p-6 space-y-4 max-w-2xl"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">{t.account.labelField}</label>
                  <input
                    type="text"
                    required
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder="Home / Office"
                    className="w-full px-3 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{t.account.recipientField}</label>
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{t.account.mobileField}</label>
                  <input
                    type="tel"
                    required
                    minLength={10}
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t.account.fullAddressField}</label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">{t.account.cityField}</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{t.account.stateField}</label>
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{t.account.pinField}</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full px-3 py-2 bg-white border border-[#B18A4A]/40 rounded-md text-sm font-mono-code"
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#651D2D] text-[#F5EFE4] text-sm font-medium rounded-md"
                >
                  {t.account.saveAddressBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddrForm(false)}
                  className="px-4 py-2 text-sm text-[#6A5A4E]"
                >
                  {t.account.cancelBtn}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="bg-[#FAF6EE] border border-[#B18A4A]/30 rounded-lg p-5 flex justify-between gap-4"
              >
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-[#332821]">
                    {addr.label} · {addr.recipientName}
                  </p>
                  <p className="text-[#6A5A4E] text-xs">{addr.addressLine}</p>
                  <p className="text-[#6A5A4E] text-xs">
                    {addr.city}, {addr.state} – {addr.pincode}
                  </p>
                  <p className="text-[#332821] text-xs font-mono-code pt-1">{addr.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteLocalAddress(addr.id)}
                  aria-label="Delete address"
                  className="text-[#6A5A4E] hover:text-[#651D2D] self-start p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
