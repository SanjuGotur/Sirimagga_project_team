import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_STORE_SETTINGS,
  DEMO_CATEGORIES,
  DEMO_PRODUCTS,
  DEMO_REVIEWS,
} from '../data/demoData';
import { resolveImageUrl } from '../lib/media';
import type {
  CartItem,
  Category,
  CustomerAddress,
  Order,
  Product,
  Review,
  SeoMetadata,
  StoreSetting,
} from '../types';

interface ToastState {
  message: string;
  type: 'success' | 'info' | 'error';
}

export interface WhatsAppOrderModalPayload {
  items: CartItem[];
  totalAmount: number;
  orderNumber?: string;
  whatsappUrl: string;
  messageText: string;
}

interface StoreContextValue {
  products: Product[];
  categories: Category[];
  reviews: Review[];
  seoMetadata: Record<string, SeoMetadata>;
  storeSettings: StoreSetting;
  catalogLoaded: boolean;
  usingDemoCatalog: boolean;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  addToCart: (product: Product, color?: string, qty?: number, openDrawer?: boolean) => void;
  updateCartQuantity: (productId: string, color: string, quantity: number) => void;
  removeFromCart: (productId: string, color: string) => void;
  clearCart: () => void;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => boolean;
  orders: Order[];
  placeLocalOrder: (order: Order) => void;
  cancelLocalOrder: (orderId: string) => void;
  addresses: CustomerAddress[];
  saveLocalAddress: (addr: Omit<CustomerAddress, 'id' | 'userId' | 'createdAt'>) => void;
  deleteLocalAddress: (addressId: string) => void;
  addLocalReview: (review: Omit<Review, 'id' | 'status' | 'isDemo' | 'createdAt'>) => void;
  toast: ToastState | null;
  showToast: (message: string, type?: ToastState['type']) => void;
  whatsAppOrderModal: WhatsAppOrderModalPayload | null;
  openWhatsAppOrderModal: (payload: WhatsAppOrderModalPayload) => void;
  closeWhatsAppOrderModal: () => void;
  subscribeNewsletter: (email: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);
const CART_STORAGE_KEY = 'sirimagga_cart_v1';
const WISHLIST_STORAGE_KEY = 'sirimagga_wishlist_v1';
const ORDERS_STORAGE_KEY = 'sirimagga_orders_v1';
const ADDRESSES_STORAGE_KEY = 'sirimagga_addresses_v1';
const REVIEWS_STORAGE_KEY = 'sirimagga_reviews_v1';
const NEWSLETTER_STORAGE_KEY = 'sirimagga_newsletter_v1';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = readStorage<CartItem[]>(CART_STORAGE_KEY, []);
    return saved.map((item) => ({
      ...item,
      image: resolveImageUrl(item.image),
    }));
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readStorage<string[]>(WISHLIST_STORAGE_KEY, [])
  );

  const [orders, setOrders] = useState<Order[]>(() =>
    readStorage<Order[]>(ORDERS_STORAGE_KEY, [])
  );

  const [addresses, setAddresses] = useState<CustomerAddress[]>(() =>
    readStorage<CustomerAddress[]>(ADDRESSES_STORAGE_KEY, [])
  );

  const [localReviews, setLocalReviews] = useState<Review[]>(() =>
    readStorage<Review[]>(REVIEWS_STORAGE_KEY, [])
  );

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [whatsAppOrderModal, setWhatsAppOrderModal] = useState<WhatsAppOrderModalPayload | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(ADDRESSES_STORAGE_KEY, JSON.stringify(addresses));
    } catch {
      // ignore
    }
  }, [addresses]);

  useEffect(() => {
    try {
      localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(localReviews));
    } catch {
      // ignore
    }
  }, [localReviews]);

  const products = DEMO_PRODUCTS;
  const categories = DEMO_CATEGORIES;
  const reviews = useMemo(() => [...localReviews, ...DEMO_REVIEWS], [localReviews]);
  const seoMetadata: Record<string, SeoMetadata> = {};
  const storeSettings = DEFAULT_STORE_SETTINGS;

  const showToast = (message: string, type: ToastState['type'] = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3400);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  const addToCart = (product: Product, color?: string, qty = 1, openDrawer = true) => {
    const chosenColor = color || product.colorOptions[0] || 'Classic';
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.color === chosenColor
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: Math.min(10, updated[idx].quantity + qty),
        };
        return updated;
      }
      return [
        ...prev,
        {
          productId: product.id,
          productCode: product.productCode,
          slug: product.slug,
          title: product.title,
          color: chosenColor,
          quantity: qty,
          unitPrice: product.sellingPrice,
          image: resolveImageUrl(product.images[0]),
        },
      ];
    });
    if (openDrawer) {
      setCartDrawerOpen(true);
    } else {
      showToast(`Added ${product.title} to your bag`);
    }
  };

  const updateCartQuantity = (productId: string, color: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId, color);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.color === color
          ? { ...item, quantity: Math.min(10, quantity) }
          : item
      )
    );
  };

  const removeFromCart = (productId: string, color: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.color === color))
    );
  };

  const clearCart = () => setCart([]);

  const toggleWishlist = (productId: string): boolean => {
    const exists = wishlistIds.includes(productId);
    setWishlistIds((prev) =>
      exists ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
    return !exists;
  };

  const placeLocalOrder = (order: Order) => {
    setOrders((prev) => [order, ...prev]);
  };

  const cancelLocalOrder = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId && o.status === 'Order Placed'
          ? {
              ...o,
              status: 'Cancelled',
              updatedAt: { seconds: Math.floor(Date.now() / 1000) },
            }
          : o
      )
    );
  };

  const saveLocalAddress = (addr: Omit<CustomerAddress, 'id' | 'userId' | 'createdAt'>) => {
    const next: CustomerAddress = {
      ...addr,
      id: `addr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: 'guest',
      createdAt: { seconds: Math.floor(Date.now() / 1000) },
    };
    setAddresses((prev) => [next, ...prev]);
  };

  const deleteLocalAddress = (addressId: string) => {
    setAddresses((prev) => prev.filter((a) => a.id !== addressId));
  };

  const addLocalReview = (review: Omit<Review, 'id' | 'status' | 'isDemo' | 'createdAt'>) => {
    const next: Review = {
      ...review,
      id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      status: 'approved',
      isDemo: false,
      createdAt: { seconds: Math.floor(Date.now() / 1000) },
    };
    setLocalReviews((prev) => [next, ...prev]);
  };

  const subscribeNewsletter = async (email: string) => {
    const clean = email.trim().toLowerCase();
    try {
      const existing = readStorage<string[]>(NEWSLETTER_STORAGE_KEY, []);
      if (!existing.includes(clean)) {
        localStorage.setItem(NEWSLETTER_STORAGE_KEY, JSON.stringify([...existing, clean]));
      }
    } catch {
      // ignore
    }
    showToast('Thank you for subscribing to SIRIMAGGA updates.');
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        reviews,
        seoMetadata,
        storeSettings,
        catalogLoaded: true,
        usingDemoCatalog: false,
        cart,
        cartCount,
        cartSubtotal,
        cartDrawerOpen,
        setCartDrawerOpen,
        quickViewProduct,
        setQuickViewProduct,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        wishlistIds,
        toggleWishlist,
        orders,
        placeLocalOrder,
        cancelLocalOrder,
        addresses,
        saveLocalAddress,
        deleteLocalAddress,
        addLocalReview,
        toast,
        showToast,
        whatsAppOrderModal,
        openWhatsAppOrderModal: (payload) => setWhatsAppOrderModal(payload),
        closeWhatsAppOrderModal: () => setWhatsAppOrderModal(null),
        subscribeNewsletter,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
