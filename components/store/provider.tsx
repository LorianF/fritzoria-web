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
import type { State, Book, Format, OrderStatus } from "@/lib/store/types";
import { available } from "@/lib/store/logic";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { loadOrders, transitionCodOrder } from "@/lib/supabase/orders";
import { fromDatabaseBook, type DatabaseBook } from "@/lib/supabase/books";
import {
  loadRemoteUserState,
  syncRemoteUserState,
} from "@/lib/supabase/user-state";
const KEY = "fritzoria-store-v2";
const CART_KEY = "fritzoria-cart-v1";
const PRIVATE_KEY = "fritzoria-private-v1";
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
  banner: "Buku yang tepat, untuk setiap babak hidup.",
  seen: [],
  progress: {},
  bookmarks: {},
  subscribed: [],
};
type Update = (fn: (s: State) => State) => void;
type UpdateAccount = (fn: (s: State) => State) => Promise<void>;
const guestEntries = <T,>(values: Record<string, T>) =>
  Object.fromEntries(Object.entries(values).filter(([key]) => key.startsWith("guest:")));
function persistState(next: State) {
  const safe = {
    ...blank,
    cart: next.cart,
    seen: next.seen,
    progress: guestEntries(next.progress),
    bookmarks: guestEntries(next.bookmarks),
  };
  localStorage.setItem(KEY, JSON.stringify(safe));
  localStorage.setItem(CART_KEY, JSON.stringify(next.cart));
  if (next.session) {
    sessionStorage.setItem(PRIVATE_KEY, JSON.stringify({
      email: next.session,
      reviews: next.reviews,
      progress: next.progress,
      bookmarks: next.bookmarks,
      subscribed: next.subscribed,
    }));
  } else {
    sessionStorage.removeItem(PRIVATE_KEY);
  }
}
const Context = createContext<{
  state: State;
  ready: boolean;
  accountReady: boolean;
  isAdmin: boolean;
  ordersReady: boolean;
  ordersError: string;
  refreshOrders: () => Promise<void>;
  books: Book[];
  booksReady: boolean;
  booksError: string;
  refreshBooks: () => Promise<void>;
  acceptBooks: (books: Book[], deletedSlug?: string) => void;
  update: Update;
  updateAccount: UpdateAccount;
  add: (slug: string, format: Format, qty?: number) => boolean;
  wish: (slug: string) => void;
  transition: (id: string, status: OrderStatus, reason?: string) => Promise<boolean>;
} | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<State>(blank);
  const [ready, setReady] = useState(false);
  const [accountReady, setAccountReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [remoteBooks, setRemoteBooks] = useState<Book[] | null>(null);
  const [booksReady, setBooksReady] = useState(false);
  const [booksError, setBooksError] = useState("");
  const booksRequest = useRef(0);
  const refreshBooks = useCallback(async () => {
    const request = ++booksRequest.current;
    setBooksReady(false);
    try {
      const { data, error } = await getSupabaseBrowserClient()
        .from("books")
        .select("*")
        .order("created_at", { ascending: false });
      if (request !== booksRequest.current) return;
      if (error) throw error;
      setRemoteBooks((data as DatabaseBook[]).map(fromDatabaseBook));
      setBooksError("");
    } catch {
      if (request === booksRequest.current)
        setBooksError(
          "Katalog tidak dapat dimuat. Periksa koneksi lalu coba lagi.",
        );
    } finally {
      if (request === booksRequest.current) setBooksReady(true);
    }
  }, []);
  const acceptBooks = (saved: Book[], deletedSlug?: string) => {
    ++booksRequest.current;
    setRemoteBooks((current) => [
      ...(current || []).filter(
        (b) =>
          b.slug !== deletedSlug && !saved.some((next) => next.slug === b.slug),
      ),
      ...saved,
    ]);
    setBooksReady(true);
  };
  const ref = useRef(state);
  const [ordersReady, setOrdersReady] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const ordersRequest = useRef(0);
  const refreshOrders = useCallback(async () => {
    const request = ++ordersRequest.current;
    const email = ref.current.session;
    try {
      const orders = await loadOrders(isAdmin);
      if (ref.current.session !== email || request !== ordersRequest.current) return;
      const next = { ...ref.current, orders };
      ref.current = next;
      setState(next);
      setOrdersError("");
    } catch {
      if (ref.current.session === email && request === ordersRequest.current)
        setOrdersError("Pesanan tidak dapat dimuat. Coba muat ulang.");
    } finally {
      if (ref.current.session === email && request === ordersRequest.current) setOrdersReady(true);
    }
  }, [isAdmin]);
  useEffect(() => {
    if (state.session && accountReady) void refreshOrders();
  }, [state.session, accountReady, refreshOrders]);
  const update: Update = useCallback((fn) => {
    const previous = ref.current;
    const proposed = fn(previous);
    const signingOut = Boolean(previous.session && proposed.session === null);
    const next = signingOut ? { ...blank, cart: proposed.cart, seen: proposed.seen,
      progress: guestEntries(proposed.progress),
      bookmarks: guestEntries(proposed.bookmarks) } : proposed;
    ref.current = next;
    setState(next);
    if (signingOut) {
      setIsAdmin(false);
      setAccountReady(true);
      setOrdersReady(false);
      setOrdersError("");
      void getSupabaseBrowserClient().auth.signOut().catch(() =>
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
        throw new Error("Akun berubah saat menyimpan. Muat ulang dan coba lagi.");
      const merged = { ...ref.current, profiles: next.profiles,
        addresses: next.addresses, wish: next.wish };
      ref.current = merged;
      setState(merged);
      try { persistState(merged); } catch {
        toast.error("Data tersimpan di akun, tetapi cache perangkat belum diperbarui.");
      }
    });
    accountQueue.current = job.catch(() => {});
    return job;
  };
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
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
            seen: Array.isArray(parsed.seen) ? parsed.seen : [],
            progress: guestEntries((parsed.progress || {}) as Record<string, number>),
            bookmarks: guestEntries((parsed.bookmarks || {}) as Record<string, number[]>),
          };
          ref.current = next;
          queueMicrotask(() => setState(next));
          localStorage.setItem(KEY, JSON.stringify(next));
        } else toast.info("Data lama tidak kompatibel. Sesi baru digunakan.");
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
            const next = { ...ref.current, cart: n.cart, seen: n.seen || [],
              progress: { ...ref.current.progress, ...guestEntries((n.progress || {}) as Record<string, number>) },
              bookmarks: { ...ref.current.bookmarks, ...guestEntries((n.bookmarks || {}) as Record<string, number[]>) } };
            ref.current = next;
            setState(next);
          }
        } catch {}
      }
    };
    window.addEventListener("storage", sync);
    const supabase = getSupabaseBrowserClient();
    const adopt = (email: string | null, name = "") => {
      const current = ref.current;
      let privateState: Partial<State> = {};
      if (email && current.session !== email) {
        try {
          const saved = JSON.parse(sessionStorage.getItem(PRIVATE_KEY) || "null");
          if (saved?.email === email) privateState = {
            reviews: Array.isArray(saved.reviews) ? saved.reviews : [],
            progress: saved.progress || {},
            bookmarks: saved.bookmarks || {},
            subscribed: Array.isArray(saved.subscribed) ? saved.subscribed : [],
          };
        } catch {}
      }
      const base = current.session === email ? current : {
        ...blank, cart: current.cart, seen: current.seen,
        progress: guestEntries(current.progress),
        bookmarks: guestEntries(current.bookmarks),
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
    loadRemoteUserState()
      .then((remote) => {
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
        };
        ref.current = next;
        setState(next);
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
      : [...(initial as Book[]), ...s.custom].map(
          (b) => s.overrides[b.slug] || b,
        );
  const books = all(state);
  const add = (slug: string, format: Format, qty = 1) => {
    const s = ref.current;
    const b = all(s).find((b) => b.slug === slug && !b.hidden);
    if (format === "ebook" || b?.preorder) {
      toast.info("Pembelian e-book dan preorder belum tersedia. Pilih buku fisik yang tersedia.");
      return false;
    }
    if (!b || !available(b, format)) {
      toast.error("Format ini sedang tidak tersedia.");
      return false;
    }
    const existing = s.cart.find((l) => l.slug === slug && l.format === format);
    if (format === "fisik" && (existing?.qty || 0) + qty > b.stock) {
      toast.error(`Tersisa ${b.stock} buku dalam stok.`);
      return false;
    }
    update((s) => ({
      ...s,
      cart: existing
        ? s.cart.map((l) =>
            l.slug === slug && l.format === format
              ? { ...l, qty: l.qty + qty }
              : l,
          )
        : [...s.cart, { slug, format, qty }],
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
    void updateAccount((s) => ({
      ...s,
      wish: saved ? s.wish.filter((x) => x !== slug) : [...s.wish, slug],
    })).then(() => toast.success(
      saved ? "Buku dihapus dari wishlist" : "Buku disimpan ke wishlist",
    )).catch((error) => toast.error(error instanceof Error ? error.message : "Wishlist belum tersimpan."));
  };
  const transitionLocks = useRef(new Set<string>());
  const transition = async (id: string, status: OrderStatus, reason = ""): Promise<boolean> => {
    const current = ref.current.orders.find((o) => o.id === id);
    if (!current || transitionLocks.current.has(id)) return false;
    if (current.method === "COD") {
      transitionLocks.current.add(id);
      try {
        await transitionCodOrder(id, current.status, status, reason);
        await Promise.all([refreshOrders(), refreshBooks()]);
        toast.success(`Pesanan: ${status}`);
        return true;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Status gagal disimpan. Muat ulang sebelum mencoba lagi.");
        await refreshOrders();
        return false;
      } finally { transitionLocks.current.delete(id); }
    }
    const allowed: Record<OrderStatus, OrderStatus[]> = {
      "Menunggu pembayaran": [
        "Pembayaran gagal",
        "Diproses",
        "Selesai",
        "Dibatalkan",
      ],
      "Pembayaran gagal": ["Menunggu pembayaran", "Dibatalkan"],
      Diproses: ["Dikirim"],
      Dikirim: ["Selesai"],
      Selesai: ["Retur diajukan"],
      "Retur diajukan": ["Dikembalikan", "Selesai"],
      Dibatalkan: [],
      Dikembalikan: [],
    };
    if (!allowed[current.status].includes(status)) {
      toast.error("Perubahan status tidak valid.");
      return false;
    }
    if (
      status === "Selesai" &&
      current.status === "Menunggu pembayaran" &&
      current.lines.some((l) => l.format === "fisik")
    )
      return false;
    update((s) => {
      const overrides = { ...s.overrides };
      if (status === "Dibatalkan" || status === "Dikembalikan") {
        for (const l of current.lines.filter((l) => l.format === "fisik")) {
          const b = all(s).find((b) => b.slug === l.slug);
          if (b) overrides[b.slug] = { ...b, stock: b.stock + l.qty };
        }
      }
      return {
        ...s,
        overrides,
        orders: s.orders.map((o) =>
          o.id === id
            ? {
                ...o,
                status,
                history: [
                  ...o.history,
                  { status, date: new Date().toISOString() },
                ],
              }
            : o,
        ),
      };
    });
    toast.success(`Pesanan: ${status}`);
    return true;
  };
  return (
    <Context.Provider
      value={{
        state,
        ready,
        accountReady,
        isAdmin,
        ordersReady,
        ordersError,
        refreshOrders,
        books,
        booksReady,
        booksError,
        refreshBooks,
        acceptBooks,
        update,
        updateAccount,
        add,
        wish,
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
