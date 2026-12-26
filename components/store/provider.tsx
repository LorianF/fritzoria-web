"use client";
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast, Toaster } from "sonner";
import { useRouter } from "next/navigation";
import initial from "@/lib/store/catalog.json";
import type {
  State,
  Book,
  Format,
  OrderStatus,
  GuestOrder,
  ReaderNote,
} from "@/lib/store/types";
import { available, isEbookPurchasable } from "@/lib/store/logic";
import { DEFAULT_STORE_SETTINGS } from "@/lib/store/contact";
import { mergeCuratedCatalog } from "@/lib/store/reading-meta";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  loadOrders,
  transitionCodOrder,
  transitionOrder,
} from "@/lib/supabase/orders";
import { fetchPublicBooks } from "@/lib/supabase/books";
import {
  loadRemoteUserState,
  syncRemoteUserState,
} from "@/lib/supabase/user-state";
import {
  loadRemoteReaderStates,
  loadRemoteReviews,
  loadStoreSettings,
  loadVouchers,
  saveRemoteReaderState,
} from "@/lib/supabase/store-features";

const KEY = "fritzoria-store-v2";
const CART_KEY = "fritzoria-cart-v1";
const PRIVATE_KEY = "fritzoria-private-v1";
const WISH_KEY = "fritzoria-wish-v1";
export const GUEST_ORDERS_KEY = "fritzoria-guest-orders-v1";

const blank: State = {
  version: 2,
  profiles: [],
  session: null,
  cart: [],
  wish: [],
  addresses: [],
  orders: [],
  reviews: [],
  overrides: {},
  custom: [],
  tickets: [],
  vouchers: [
    {
      code: "BACA10",
      percent: 10,
      max: 30000,
      min: 150000,
      active: true,
      description: "Hemat 10%, maksimal Rp30.000. Minimum belanja Rp150.000.",
    },
    {
      code: "FRITZORIA15",
      percent: 15,
      max: 50000,
      min: 300000,
      active: true,
      description: "Hemat 15%, maksimal Rp50.000. Minimum belanja Rp300.000.",
    },
  ],
  banner: DEFAULT_STORE_SETTINGS.homeBanner,
  settings: DEFAULT_STORE_SETTINGS,
  seen: [],
  progress: {},
  bookmarks: {},
  notes: {},
  totalPages: {},
  subscribed: [],
};

type Update = (fn: (s: State) => State) => void;
type UpdateAccount = (fn: (s: State) => State) => Promise<void>;
type TrackingInput = { trackingNumber?: string; trackingCourier?: string };

const guestEntries = <T,>(values: Record<string, T>) =>
  Object.fromEntries(
    Object.entries(values).filter(([key]) => key.startsWith("guest:")),
  );

function readGuestWish(): string[] {
  try {
    const raw = localStorage.getItem(WISH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function writeGuestWish(list: string[]) {
  try {
    localStorage.setItem(WISH_KEY, JSON.stringify(list));
  } catch {
    /* ignore storage quota error */
  }
}

export function loadGuestOrders(): GuestOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(GUEST_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (o): o is GuestOrder =>
            Boolean(o && typeof o === "object" && o.simulated === true && typeof o.id === "string"),
        )
      : [];
  } catch {
    return [];
  }
}

function persistState(next: State) {
  const safe = {
    ...blank,
    cart: next.cart,
    seen: next.seen,
    progress: guestEntries(next.progress),
    bookmarks: guestEntries(next.bookmarks),
    notes: guestEntries(next.notes),
    totalPages: guestEntries(next.totalPages),
  };
  localStorage.setItem(KEY, JSON.stringify(safe));
  localStorage.setItem(CART_KEY, JSON.stringify(next.cart));
  if (next.session) {
    sessionStorage.setItem(
      PRIVATE_KEY,
      JSON.stringify({
        email: next.session,
        progress: next.progress,
        bookmarks: next.bookmarks,
        notes: next.notes,
        totalPages: next.totalPages,
        subscribed: next.subscribed,
      }),
    );
  } else {
    sessionStorage.removeItem(PRIVATE_KEY);
  }
}

const Context = createContext<{
  state: State;
  ready: boolean;
  accountReady: boolean;
  userId: string | null;
  isAdmin: boolean;
  ordersReady: boolean;
  ordersError: string;
  refreshOrders: () => Promise<void>;
  refreshStoreMeta: () => Promise<void>;
  books: Book[];
  booksReady: boolean;
  booksError: string;
  refreshBooks: () => Promise<void>;
  acceptBooks: (books: Book[], deletedSlug?: string) => void;
  update: Update;
  updateAccount: UpdateAccount;
  saveReaderProgress: (
    slug: string,
    page: number,
    bookmarks: number[],
    notes?: ReaderNote[],
    totalPages?: number,
  ) => void;
  add: (slug: string, format: Format, qty?: number) => boolean;
  wish: (slug: string) => void;
  guestOrders: GuestOrder[];
  saveGuestOrder: (order: GuestOrder) => void;
  previewBook: Book | null;
  openPreview: (book: Book) => void;
  closePreview: () => void;
  transition: (
    id: string,
    status: OrderStatus,
    reason?: string,
    tracking?: TrackingInput,
  ) => Promise<boolean>;
} | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<State>(blank);
  const [ready, setReady] = useState(false);
  const [accountReady, setAccountReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [remoteBooks, setRemoteBooks] = useState<Book[] | null>(null);
  const [booksReady, setBooksReady] = useState(false);
  const [booksError, setBooksError] = useState("");
  const [guestOrders, setGuestOrders] = useState<GuestOrder[]>([]);
  const [previewBook, setPreviewBook] = useState<Book | null>(null);
  const openPreview = useCallback((book: Book) => setPreviewBook(book), []);
  const closePreview = useCallback(() => setPreviewBook(null), []);
  const booksRequest = useRef(0);
  const ref = useRef(state);

  const fallbackCatalogCount = (initial as Book[]).length;

  const refreshBooks = useCallback(async () => {
    const request = ++booksRequest.current;
    setBooksReady(false);
    try {
      const fetched = await fetchPublicBooks(getSupabaseBrowserClient());
      if (request !== booksRequest.current) return;
      const merged = mergeCuratedCatalog(fetched);
      setRemoteBooks(merged);
      setBooksError(
        merged.length === 0 && fallbackCatalogCount === 0
          ? "Katalog tidak dapat dimuat. Periksa koneksi lalu coba lagi."
          : "",
      );
    } catch {
      if (request === booksRequest.current) {
        const currentFallbackCount =
          fallbackCatalogCount + ref.current.custom.length;
        setBooksError(
          currentFallbackCount === 0
            ? "Katalog tidak dapat dimuat. Periksa koneksi lalu coba lagi."
            : "",
        );
      }
    } finally {
      if (request === booksRequest.current) setBooksReady(true);
    }
  }, [fallbackCatalogCount]);

  const acceptBooks = (saved: Book[], deletedSlug?: string) => {
    ++booksRequest.current;
    const curatedSaved = mergeCuratedCatalog(saved);
    setRemoteBooks((current) => [
      ...(current || []).filter(
        (b) =>
          b.slug !== deletedSlug &&
          !curatedSaved.some((next) => next.slug === b.slug),
      ),
      ...curatedSaved,
    ]);
    setBooksError("");
    setBooksReady(true);
  };

  const [ordersReady, setOrdersReady] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const ordersRequest = useRef(0);

  const refreshOrders = useCallback(async () => {
    const request = ++ordersRequest.current;
    const email = ref.current.session;
    try {
      const orders = await loadOrders(isAdmin);
      if (ref.current.session !== email || request !== ordersRequest.current)
        return;
      const next = { ...ref.current, orders };
      ref.current = next;
      setState(next);
      setOrdersError("");
    } catch {
      if (ref.current.session === email && request === ordersRequest.current)
        setOrdersError("Pesanan tidak dapat dimuat. Coba muat ulang.");
    } finally {
      if (ref.current.session === email && request === ordersRequest.current)
        setOrdersReady(true);
    }
  }, [isAdmin]);

  const metaRequest = useRef(0);
  const refreshStoreMeta = useCallback(async () => {
    const request = ++metaRequest.current;
    try {
      const [vouchers, settings, reviews] = await Promise.all([
        loadVouchers().catch(() => null),
        loadStoreSettings().catch(() => null),
        loadRemoteReviews().catch(() => null),
      ]);
      if (request !== metaRequest.current) return;
      const resolvedSettings = settings || ref.current.settings;
      const next: State = {
        ...ref.current,
        vouchers:
          vouchers && vouchers.length
            ? vouchers
            : vouchers === null
              ? ref.current.vouchers
              : [],
        settings: resolvedSettings,
        banner: resolvedSettings.homeBanner || ref.current.banner,
        reviews: reviews !== null ? reviews : ref.current.reviews,
      };
      ref.current = next;
      setState(next);
    } catch {
      /* gracefully keep fallback store metadata */
    }
  }, []);

  useEffect(() => {
    if (state.session && accountReady) void refreshOrders();
  }, [state.session, accountReady, refreshOrders]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refreshStoreMeta(), 0);
    return () => window.clearTimeout(timer);
  }, [refreshStoreMeta, isAdmin, state.session]);

  const update: Update = useCallback((fn) => {
    const previous = ref.current;
    const proposed = fn(previous);
    const signingOut = Boolean(previous.session && proposed.session === null);
    const next = signingOut
      ? {
          ...blank,
          banner: previous.banner,
          settings: previous.settings,
          vouchers: previous.vouchers,
          reviews: previous.reviews.filter((r) => !r.hidden),
          cart: proposed.cart,
          wish: readGuestWish(),
          seen: proposed.seen,
          progress: guestEntries(proposed.progress),
          bookmarks: guestEntries(proposed.bookmarks),
          notes: guestEntries(proposed.notes),
          totalPages: guestEntries(proposed.totalPages),
        }
      : proposed;
    ref.current = next;
    setState(next);
    if (signingOut) {
      setIsAdmin(false);
      setUserId(null);
      setAccountReady(true);
      setOrdersReady(false);
      setOrdersError("");
      void getSupabaseBrowserClient()
        .auth.signOut()
        .catch(() =>
          toast.error("Sesi belum dapat ditutup. Coba keluar kembali."),
        );
    }
    try {
      persistState(next);
    } catch {
      toast.error(
        "Penyimpanan perangkat penuh. Perubahan ini hanya tersimpan selama halaman terbuka.",
      );
    }
  }, []);

  const accountQueue = useRef<Promise<void>>(Promise.resolve());
  const updateAccount: UpdateAccount = (fn) => {
    const job = accountQueue.current.then(async () => {
      const previous = ref.current;
      if (!previous.session) throw new Error("Silakan masuk kembali.");
      const next = fn(previous);
      await syncRemoteUserState(previous, next);
      if (ref.current.session !== previous.session)
        throw new Error(
          "Akun berubah saat menyimpan. Muat ulang dan coba lagi.",
        );
      const merged = {
        ...ref.current,
        profiles: next.profiles,
        addresses: next.addresses,
        wish: next.wish,
      };
      ref.current = merged;
      setState(merged);
      try {
        persistState(merged);
      } catch {
        toast.error(
          "Data tersimpan di akun, tetapi cache perangkat belum diperbarui.",
        );
      }
    });
    accountQueue.current = job.catch(() => {});
    return job;
  };

  const readerSyncTimer = useRef<number | undefined>(undefined);
  const saveReaderProgress = useCallback(
    (
      slug: string,
      page: number,
      bookmarks: number[],
      notes?: ReaderNote[],
      totalPages?: number,
    ) => {
      const key = `${ref.current.session || "guest"}:${slug}`;
      const nextNotes = notes ?? ref.current.notes[key] ?? [];
      const nextTotal = totalPages ?? ref.current.totalPages[key];
      update((s) => ({
        ...s,
        progress: { ...s.progress, [key]: page },
        bookmarks: { ...s.bookmarks, [key]: bookmarks },
        ...(notes !== undefined ? { notes: { ...s.notes, [key]: nextNotes } } : {}),
        ...(typeof nextTotal === "number" && nextTotal >= 1
          ? { totalPages: { ...s.totalPages, [key]: nextTotal } }
          : {}),
      }));
      if (!ref.current.session) return;
      if (readerSyncTimer.current) window.clearTimeout(readerSyncTimer.current);
      readerSyncTimer.current = window.setTimeout(() => {
        void saveRemoteReaderState(
          slug,
          page,
          bookmarks,
          nextNotes,
          nextTotal,
        ).catch(() => {
          /* local session fallback remains intact */
        });
      }, 350);
    },
    [update],
  );

  const saveGuestOrder = useCallback((order: GuestOrder) => {
    setGuestOrders((current) => {
      const next = [order, ...current.filter((item) => item.id !== order.id)].slice(
        0,
        50,
      );
      try {
        localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(next));
      } catch {
        /* ignore storage quota error */
      }
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      const guestWish = readGuestWish();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed.version === 2 &&
          Array.isArray(parsed.orders) &&
          Array.isArray(parsed.cart) &&
          Array.isArray(parsed.profiles)
        ) {
          let cart = parsed.cart;
          const savedCart = localStorage.getItem(CART_KEY);
          if (savedCart) {
            const candidate = JSON.parse(savedCart);
            if (Array.isArray(candidate)) cart = candidate;
          }
          const next = {
            ...blank,
            cart,
            wish: guestWish,
            seen: Array.isArray(parsed.seen) ? parsed.seen : [],
            progress: guestEntries(
              (parsed.progress || {}) as Record<string, number>,
            ),
            bookmarks: guestEntries(
              (parsed.bookmarks || {}) as Record<string, number[]>,
            ),
            notes: guestEntries(
              (parsed.notes || {}) as Record<string, ReaderNote[]>,
            ),
            totalPages: guestEntries(
              (parsed.totalPages || {}) as Record<string, number>,
            ),
          };
          ref.current = next;
          queueMicrotask(() => setState(next));
          persistState(next);
        } else {
          toast.info("Data lama tidak kompatibel. Sesi baru digunakan.");
        }
      } else if (guestWish.length > 0) {
        const next = { ...blank, wish: guestWish };
        ref.current = next;
        queueMicrotask(() => setState(next));
      }
      const initialGuestOrders = loadGuestOrders();
      if (initialGuestOrders.length > 0) {
        queueMicrotask(() => setGuestOrders(initialGuestOrders));
      }
    } catch {
      toast.error("Data lokal tidak dapat dibaca. Sesi baru digunakan.");
    }
    queueMicrotask(() => setReady(true));
    const sync = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) {
        try {
          const n = JSON.parse(e.newValue);
          if (n.version === 2) {
            const savedCart = localStorage.getItem(CART_KEY);
            if (savedCart) {
              const candidate = JSON.parse(savedCart);
              if (Array.isArray(candidate)) n.cart = candidate;
            }
            const next = {
              ...ref.current,
              cart: n.cart,
              seen: n.seen || [],
              progress: {
                ...ref.current.progress,
                ...guestEntries((n.progress || {}) as Record<string, number>),
              },
              bookmarks: {
                ...ref.current.bookmarks,
                ...guestEntries(
                  (n.bookmarks || {}) as Record<string, number[]>,
                ),
              },
              notes: {
                ...ref.current.notes,
                ...guestEntries((n.notes || {}) as Record<string, ReaderNote[]>),
              },
              totalPages: {
                ...ref.current.totalPages,
                ...guestEntries((n.totalPages || {}) as Record<string, number>),
              },
            };
            ref.current = next;
            setState(next);
          }
        } catch {}
      } else if (e.key === WISH_KEY && !ref.current.session) {
        const next = { ...ref.current, wish: readGuestWish() };
        ref.current = next;
        setState(next);
      } else if (e.key === GUEST_ORDERS_KEY) {
        setGuestOrders(loadGuestOrders());
      }
    };
    window.addEventListener("storage", sync);
    const supabase = getSupabaseBrowserClient();
    const adopt = (email: string | null, name = "") => {
      const current = ref.current;
      let privateState: Partial<State> = {};
      if (email && current.session !== email) {
        try {
          const saved = JSON.parse(
            sessionStorage.getItem(PRIVATE_KEY) || "null",
          );
          if (saved?.email === email)
            privateState = {
              progress: saved.progress || {},
              bookmarks: saved.bookmarks || {},
              notes: saved.notes || {},
              totalPages: saved.totalPages || {},
              subscribed: Array.isArray(saved.subscribed)
                ? saved.subscribed
                : [],
            };
        } catch {}
      }
      const base =
        current.session === email
          ? current
          : {
              ...blank,
              banner: current.banner,
              vouchers: current.vouchers,
              reviews: current.reviews,
              cart: current.cart,
              wish: email ? [] : readGuestWish(),
              seen: current.seen,
              progress: guestEntries(current.progress),
              bookmarks: guestEntries(current.bookmarks),
              notes: guestEntries(current.notes),
              totalPages: guestEntries(current.totalPages),
              ...privateState,
            };
      const profiles =
        email && !base.profiles.some((p) => p.email === email)
          ? [
              ...base.profiles,
              { email, name: name || email.split("@")[0], phone: "" },
            ]
          : base.profiles;
      const next = {
        ...base,
        profiles,
        session: email,
        orders: current.session === email ? current.orders : [],
      };
      ref.current = next;
      setState(next);
      if (current.session !== email || !email) {
        setOrdersReady(false);
        setOrdersError("");
        setAccountReady(!email);
        setIsAdmin(false);
        if (!email) setUserId(null);
      }
      try {
        persistState(next);
      } catch {}
    };
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      adopt(user?.email || null, String(user?.user_metadata?.name || ""));
    });
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const user = session?.user;
        adopt(user?.email || null, String(user?.user_metadata?.name || ""));
      },
    );
    return () => {
      window.removeEventListener("storage", sync);
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!state.session) return;
    let active = true;
    Promise.all([
      loadRemoteUserState(),
      loadRemoteReaderStates().catch(() => null),
    ])
      .then(([remote, readerStates]) => {
        if (!active || !remote) return;
        const current = ref.current;
        const next: State = {
          ...current,
          profiles: [
            ...current.profiles.filter(
              (profile) => profile.email !== remote.email,
            ),
            remote.profile,
          ],
          addresses: [
            ...current.addresses.filter(
              (address) => address.email !== remote.email,
            ),
            ...remote.addresses,
          ],
          wish: remote.wish,
          progress: readerStates
            ? { ...current.progress, ...readerStates.progress }
            : current.progress,
          bookmarks: readerStates
            ? { ...current.bookmarks, ...readerStates.bookmarks }
            : current.bookmarks,
          notes: readerStates
            ? { ...current.notes, ...readerStates.notes }
            : current.notes,
          totalPages: readerStates
            ? { ...current.totalPages, ...readerStates.totalPages }
            : current.totalPages,
        };
        ref.current = next;
        setState(next);
        setUserId(remote.userId);
        setIsAdmin(remote.isAdmin);
        try {
          persistState(next);
        } catch {}
      })
      .catch(() => toast.error("Data akun Supabase tidak dapat dimuat."))
      .finally(() => {
        if (active) setAccountReady(true);
      });
    return () => {
      active = false;
    };
  }, [state.session]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refreshBooks(), 0);
    return () => window.clearTimeout(timer);
  }, [refreshBooks, isAdmin, state.session]);

  const all = (s: State): Book[] =>
    remoteBooks !== null
      ? remoteBooks
      : mergeCuratedCatalog(
          [...(initial as Book[]), ...s.custom].map(
            (b) => s.overrides[b.slug] || b,
          ),
        );
  const books = all(state);

  const add = (slug: string, format: Format, qty = 1) => {
    const s = ref.current;
    const b = all(s).find((item) => item.slug === slug && !item.hidden);
    if (!b) {
      toast.error("Buku sedang tidak tersedia.");
      return false;
    }
    if (b.preorder) {
      toast.info(
        "Pembelian preorder belum tersedia. Pilih buku yang siap kirim.",
      );
      return false;
    }
    if (format === "ebook" && !isEbookPurchasable(b)) {
      toast.info(
        "Pembelian e-book belum tersedia untuk judul ini. Pilih buku fisik yang tersedia.",
      );
      return false;
    }
    if (!available(b, format)) {
      toast.error("Format ini sedang tidak tersedia.");
      return false;
    }
    const existing = s.cart.find((l) => l.slug === slug && l.format === format);
    if (format === "ebook" && existing) {
      toast.info("E-book sudah ada di keranjang.");
      return true;
    }
    if (format === "fisik" && (existing?.qty || 0) + qty > b.stock) {
      toast.error(`Tersisa ${b.stock} buku dalam stok.`);
      return false;
    }
    update((prev) => ({
      ...prev,
      cart: existing
        ? prev.cart.map((l) =>
            l.slug === slug && l.format === format
              ? { ...l, qty: format === "ebook" ? 1 : l.qty + qty }
              : l,
          )
        : [...prev.cart, { slug, format, qty: format === "ebook" ? 1 : qty }],
    }));
    toast.success(`${b.title} masuk keranjang`, {
      action: {
        label: "Lihat",
        onClick: () => router.push("/keranjang"),
      },
    });
    return true;
  };

  const wish = (slug: string) => {
    const saved = ref.current.wish.includes(slug);
    if (!ref.current.session) {
      const nextWish = saved
        ? ref.current.wish.filter((x) => x !== slug)
        : [...ref.current.wish, slug];
      writeGuestWish(nextWish);
      const next = { ...ref.current, wish: nextWish };
      ref.current = next;
      setState(next);
      toast.success(
        saved ? "Buku dihapus dari wishlist" : "Buku disimpan ke wishlist",
      );
      return;
    }
    void updateAccount((s) => ({
      ...s,
      wish: saved ? s.wish.filter((x) => x !== slug) : [...s.wish, slug],
    }))
      .then(() =>
        toast.success(
          saved ? "Buku dihapus dari wishlist" : "Buku disimpan ke wishlist",
        ),
      )
      .catch((error) =>
        toast.error(
          error instanceof Error ? error.message : "Wishlist belum tersimpan.",
        ),
      );
  };

  const transitionLocks = useRef(new Set<string>());
  const transition = async (
    id: string,
    status: OrderStatus,
    reason = "",
    tracking?: TrackingInput,
  ): Promise<boolean> => {
    const current = ref.current.orders.find((o) => o.id === id);
    if (!current || transitionLocks.current.has(id)) return false;
    transitionLocks.current.add(id);
    try {
      const hasTracking = Boolean(
        tracking?.trackingNumber?.trim() || tracking?.trackingCourier?.trim(),
      );
      if (current.method === "COD" && !hasTracking) {
        await transitionCodOrder(id, current.status, status, reason);
      } else {
        await transitionOrder(id, current.status, status, {
          reason,
          trackingNumber: tracking?.trackingNumber?.trim(),
          trackingCourier: tracking?.trackingCourier?.trim(),
        });
      }
      await Promise.all([
        refreshOrders(),
        refreshBooks(),
        refreshStoreMeta(),
      ]);
      toast.success(`Pesanan: ${status}`);
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Status gagal disimpan. Muat ulang sebelum mencoba lagi.",
      );
      await refreshOrders();
      return false;
    } finally {
      transitionLocks.current.delete(id);
    }
  };

  return (
    <Context.Provider
      value={{
        state,
        ready,
        accountReady,
        userId,
        isAdmin,
        ordersReady,
        ordersError,
        refreshOrders,
        refreshStoreMeta,
        books,
        booksReady,
        booksError,
        refreshBooks,
        acceptBooks,
        update,
        updateAccount,
        saveReaderProgress,
        add,
        wish,
        guestOrders,
        saveGuestOrder,
        previewBook,
        openPreview,
        closePreview,
        transition,
      }}
    >
      {children}
      <Toaster richColors position="bottom-right" closeButton />
    </Context.Provider>
  );
}

export function useStore() {
  const c = useContext(Context);
  if (!c) throw Error("Store provider missing");
  return c;
}
