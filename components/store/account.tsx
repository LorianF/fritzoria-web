"use client";
import { uid } from "@/lib/store/logic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Turnstile } from "@marsidev/react-turnstile";
import {
  UserRound,
  MapPin,
  Package,
  BookOpen,
  Heart,
  Bell,
  Settings,
  LogOut,
  Plus,
  LayoutDashboard,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Progress } from "@/components/ui/progress";
import { useStore } from "./provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button, Input, Go, PageHead, Crumbs, Blank } from "./shared";
import { isPaid, money } from "@/lib/store/logic";
import {
  clampReadingGoal,
  computeReadingStats,
  DEFAULT_READING_GOAL,
  READING_GOAL_STORAGE_KEY,
} from "@/lib/store/reading-goal";
import type { Address } from "@/lib/store/types";
export function Confirm({
  children,
  title,
  text,
  action,
}: {
  children: ReactNode;
  title: string;
  text: string;
  action: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={action}>Ya, lanjutkan</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
export function AddressEditor({
  open,
  onClose,
  address,
}: {
  open: boolean;
  onClose: () => void;
  address?: Address;
}) {
  const { state, updateAccount } = useStore();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="address-dialog">
        <DialogHeader>
          <DialogTitle>{address ? "Ubah alamat" : "Tambah alamat"}</DialogTitle>
          <DialogDescription>
            Alamat ini tersimpan aman di akun Supabase Anda.
          </DialogDescription>
        </DialogHeader>
        <form
          key={address?.id || "new"}
          className="form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const v = (k: string) => String(fd.get(k) || "").trim();
            if (!state.session) return;
            const data: Address = {
              id: address?.id || uid(),
              email: state.session,
              label: v("label"),
              name: v("name"),
              phone: v("phone"),
              city: v("city"),
              province: v("province"),
              postal: v("postal"),
              street: v("street"),
              primary:
                fd.get("primary") === "on" ||
                !state.addresses.some((a) => a.email === state.session),
            };
            if (
              !data.label ||
              !data.name ||
              !data.city ||
              !data.province ||
              data.street.length < 8
            ) {
              setError("Lengkapi alamat dengan data yang valid.");
              return;
            }
            if (!/^\+?[0-9\s-]{9,16}$/.test(data.phone)) {
              setError("Nomor telepon harus 9–16 karakter angka.");
              return;
            }
            if (!/^\d{5}$/.test(data.postal)) {
              setError("Kode pos harus 5 digit.");
              return;
            }
            setBusy(true);
            setError("");
            try {
              await updateAccount((s) => ({
                ...s,
                addresses: [
                  ...s.addresses
                    .filter((a) => a.id !== data.id)
                    .map((a) =>
                      a.email === s.session && data.primary
                        ? { ...a, primary: false }
                        : a,
                    ),
                  data,
                ],
              }));
              toast.success("Alamat tersimpan.");
              onClose();
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : "Alamat belum tersimpan. Coba lagi.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {[
            ["label", "Label alamat", "Rumah"],
            ["name", "Nama penerima", "Nama penerima"],
            ["phone", "Nomor telepon", "081234567890"],
            ["province", "Provinsi", "Jawa Tengah"],
            ["city", "Kota / kabupaten", "Semarang"],
            ["postal", "Kode pos", "50275"],
          ].map(([n, l, p]) => (
            <label key={n}>
              {l}
              <Input
                name={n}
                required
                maxLength={n === "postal" ? 5 : 100}
                defaultValue={(address?.[n as keyof Address] as string) || ""}
                placeholder={p}
              />
            </label>
          ))}
          <label className="span-two">
            Alamat lengkap
            <textarea
              required
              name="street"
              minLength={8}
              defaultValue={address?.street || ""}
              placeholder="Jalan, nomor rumah, kecamatan, dan patokan"
            />
          </label>
          <label className="check-label span-two">
            <input
              name="primary"
              type="checkbox"
              defaultChecked={address?.primary}
            />{" "}
            Jadikan alamat utama
          </label>
          {error && (
            <p className="form-error span-two" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" className="span-two" disabled={busy}>
            {busy ? "Menyimpan…" : "Simpan alamat"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function Auth({ mode = "masuk", turnstileSiteKey }: { mode?: string; turnstileSiteKey?: string }) {
  const { update } = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const register = mode === "daftar";
  const reset = mode === "lupa-sandi";
  const raw = params.get("next") || "/akun";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/akun";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (turnstileSiteKey && !captchaToken) {
      setError("Selesaikan pemeriksaan keamanan terlebih dahulu.");
      return;
    }
    setBusy(true);
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email")).trim().toLowerCase();
    const password = String(data.get("password") || "");
    const name = String(data.get("name") || "").trim();
    try {
      const supabase = getSupabaseBrowserClient();
      if (reset) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/atur-ulang-sandi`,
          captchaToken: captchaToken || undefined,
        });
        if (error) throw error;
        setResetSent(true);
        return;
      }
      if (register) {
        if (!name) throw Error("Isi nama terlebih dahulu.");
        const { data: result, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name }, captchaToken: captchaToken || undefined },
        });
        if (error) throw error;
        if (result.session) {
          update((s) => ({
            ...s,
            profiles: s.profiles.some((p) => p.email === email)
              ? s.profiles
              : [...s.profiles, { name, email, phone: "" }],
            session: email,
          }));
          toast.success("Akun berhasil dibuat.");
          router.push(next);
        } else {
          toast.success("Periksa email untuk mengonfirmasi akun.");
          router.push("/masuk");
        }
        return;
      }
      const { data: result, error } = await supabase.auth.signInWithPassword({
        email,
        password,
        options: { captchaToken: captchaToken || undefined },
      });
      if (error) throw error;
      const displayName = String(
        result.user.user_metadata?.name || email.split("@")[0],
      );
      update((s) => ({
        ...s,
        profiles: s.profiles.some((p) => p.email === email)
          ? s.profiles
          : [...s.profiles, { name: displayName, email, phone: "" }],
        session: email,
      }));
      toast.success("Selamat datang kembali.");
      router.push(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tidak dapat masuk.");
      if (turnstileSiteKey) {
        setCaptchaToken("");
        setCaptchaKey((value) => value + 1);
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="wrap auth-layout">
      <div className="auth-story">
        <h1>
          Rak pribadi untuk
          <br />
          cerita-ceritamu.
        </h1>
        <p>
          Simpan pilihanmu, ikuti pesanan, dan lanjutkan membaca dari tempat
          terakhir.
        </p>
        <BookOpen size={60} />
      </div>
      <div className="auth-form">
        <h2>
          {reset
            ? "Atur ulang sandi"
            : register
              ? "Buat akun pembaca"
              : "Masuk ke Fritzoria"}
        </h2>
        <p className="muted">
          Akun diamankan oleh Supabase dan dapat digunakan kembali di perangkat
          lain.
        </p>
        {resetSent ? (
          <div className="notice" role="status">
            Jika email tersebut terdaftar, tautan pemulihan akan dikirim. Periksa
            kotak masuk dan folder spam.
          </div>
        ) : (
          <form onSubmit={submit}>
            {register && (
              <label>
                Nama lengkap
                <Input
                  name="name"
                  required
                  maxLength={80}
                  autoComplete="name"
                />
              </label>
            )}
            <label>
              Email
              <Input name="email" type="email" required autoComplete="email" />
            </label>
            {!reset && (
              <label>
                Sandi
                <Input
                  name="password"
                  type="password"
                  minLength={register ? 12 : 8}
                  required
                  autoComplete={register ? "new-password" : "current-password"}
                  placeholder={register ? "Minimal 12 karakter" : "Sandi akun"}
                />
              </label>
            )}
            {register && (
              <label className="check-label">
                <input type="checkbox" required /> Saya menyetujui syarat
                penggunaan dan kebijakan privasi.
              </label>
            )}
            {turnstileSiteKey && (
              <Turnstile
                key={captchaKey}
                siteKey={turnstileSiteKey}
                onSuccess={setCaptchaToken}
                onExpire={() => setCaptchaToken("")}
                onError={() => {
                  setCaptchaToken("");
                  setError("Pemeriksaan keamanan gagal dimuat. Coba muat ulang halaman.");
                }}
                options={{ theme: "light", language: "id" }}
              />
            )}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="wide"
              disabled={busy || Boolean(turnstileSiteKey && !captchaToken)}
            >
              {busy
                ? "Memproses…"
                : reset
                  ? "Kirim tautan pemulihan"
                  : register
                    ? "Daftar"
                    : "Masuk"}
            </Button>
          </form>
        )}
        {!reset && (
          <Link className="text-link" href="/lupa-sandi">
            Lupa sandi?
          </Link>
        )}
        <div className="or">
          <span>atau</span>
        </div>
        <Button
          variant="outline"
          className="wide"
          onClick={() => {
            router.push("/katalog");
          }}
        >
          Jelajahi tanpa akun
        </Button>
        <p className="muted center">
          {register ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
          <Link
            href={
              register ? `/masuk?next=${encodeURIComponent(next)}` : `/daftar?next=${encodeURIComponent(next)}`
            }
            className="text-link"
          >
            {register ? "Masuk" : "Daftar"}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function UpdatePassword() {
  const router = useRouter();
  const [linkError] = useState(() => {
    if (typeof window === "undefined") return "";
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    return hash.get("error_code") === "otp_expired"
      ? "Tautan pemulihan sudah kedaluwarsa atau pernah digunakan. Minta tautan baru, lalu buka hanya email yang paling baru."
      : hash.get("error")
        ? "Tautan pemulihan tidak dapat digunakan. Minta tautan baru dan coba lagi."
        : "";
  });
  const [status, setStatus] = useState<"checking" | "ready" | "invalid">(
    "checking",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const recoveryAccessToken =
      hashParams.get("type") === "recovery"
        ? hashParams.get("access_token")
        : null;
    const code = new URLSearchParams(window.location.search).get("code");
    const supabase = getSupabaseBrowserClient();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && event === "PASSWORD_RECOVERY" && session) setStatus("ready");
    });

    async function verifyRecovery() {
      try {
        if (code) {
          const { error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
          window.history.replaceState({}, "", "/atur-ulang-sandi");
          if (active) setStatus("ready");
          return;
        }
        if (recoveryAccessToken) {
          const { data, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) throw sessionError;
          if (active) {
            setStatus(
              data.session?.access_token === recoveryAccessToken
                ? "ready"
                : "invalid",
            );
          }
          return;
        }
        if (active) setStatus("invalid");
      } catch {
        if (active) setStatus("invalid");
      }
    }
    void verifyRecovery();
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const password = String(data.get("password") || "");
    const confirmation = String(data.get("passwordConfirmation") || "");
    if (password.length < 12) {
      setError("Sandi baru minimal 12 karakter.");
      return;
    }
    if (password !== confirmation) {
      setError("Konfirmasi sandi belum sama.");
      return;
    }
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      await supabase.auth.signOut({ scope: "local" });
      toast.success("Sandi berhasil diperbarui. Silakan masuk kembali.");
      router.replace("/masuk?reset=berhasil");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Sandi tidak dapat diperbarui. Minta tautan baru dan coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap auth-layout">
      <div className="auth-story">
        <h1>Buat sandi baru yang aman.</h1>
        <p>Tautan pemulihan hanya dapat digunakan melalui email yang dikirim Supabase.</p>
        <BookOpen size={60} />
      </div>
      <div className="auth-form">
        <h2>Atur ulang sandi</h2>
        {status === "checking" && (
          <p className="notice" role="status">Memeriksa tautan pemulihan…</p>
        )}
        {status === "invalid" && (
          <>
            <p className="form-error" role="alert">
              {linkError || "Tautan pemulihan tidak valid atau sudah kedaluwarsa."}
            </p>
            <Go href="/lupa-sandi">Minta tautan baru</Go>
          </>
        )}
        {status === "ready" && (
          <form onSubmit={submit}>
            <label>
              Sandi baru
              <Input
                name="password"
                type="password"
                minLength={12}
                required
                autoComplete="new-password"
                placeholder="Minimal 12 karakter"
              />
            </label>
            <label>
              Ulangi sandi baru
              <Input
                name="passwordConfirmation"
                type="password"
                minLength={12}
                required
                autoComplete="new-password"
              />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <Button type="submit" className="wide" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan sandi baru"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
const menu = [
  ["Ringkasan", "/akun", UserRound],
  ["Pesanan saya", "/pesanan", Package],
  ["Pembayaran Mode Tes", "/pesanan-simulasi", Package],
  ["Daftar alamat", "/akun/alamat", MapPin],
  ["Wishlist", "/wishlist", Heart],
  ["Rak digital", "/rak-digital", BookOpen],
  ["Notifikasi", "/akun/notifikasi", Bell],
  ["Pengaturan", "/akun/pengaturan", Settings],
] as const;
export function Account({ section = "ringkasan" }: { section?: string }) {
  const { state, books, update, updateAccount, isAdmin } = useStore();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [address, setAddress] = useState<Address | undefined>();
  const [goalTarget, setGoalTarget] = useState(DEFAULT_READING_GOAL);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(READING_GOAL_STORAGE_KEY);
      if (raw) {
        const clamped = clampReadingGoal(Number(raw));
        if (clamped !== DEFAULT_READING_GOAL) {
          queueMicrotask(() => setGoalTarget(clamped));
        }
      }
    } catch {
      /* ignore storage errors */
    }
  }, []);
  const profile = state.profiles.find((p) => p.email === state.session);
  if (!profile)
    return (
      <div className="wrap">
        <Blank
          pageTitle
          title="Masuk ke akun Anda"
          text="Masuk untuk menyimpan profil, alamat, dan pesanan di akunmu."
          href="/masuk"
          cta="Masuk ke akun"
        />
      </div>
    );
  const orders = state.orders.filter((o) => o.email === profile.email);
  const addresses = state.addresses.filter((a) => a.email === profile.email);
  const ownedEbookSlugs = [
    ...new Set(
      orders
        .filter(isPaid)
        .flatMap((o) =>
          o.lines.filter((l) => l.format === "ebook").map((l) => l.slug),
        ),
    ),
  ];
  const readingStats = computeReadingStats(
    books,
    state,
    ownedEbookSlugs,
    goalTarget,
  );
  const notifications = orders
    .flatMap((o) =>
      o.history.map((h, i) => ({
        key: `${o.id}-${i}-${h.date}`,
        orderId: o.id,
        status: h.status,
        date: h.date,
        method: o.method,
      })),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="wrap">
      <Crumbs
        items={[
          ["Akun", "/akun"],
          [section === "ringkasan" ? "Ringkasan" : section, ""],
        ]}
      />
      <div className="account-layout">
        <aside className="account-sidebar">
          <div className="profile-badge">
            <span>{profile.name[0].toUpperCase()}</span>
            <strong>{profile.name}</strong>
            <small>{profile.email}</small>
          </div>
          <nav>
            {menu.map(([t, h, I]) => (
              <Link key={h} href={h}>
                <I size={18} />
                {t}
              </Link>
            ))}
            {isAdmin && (
              <Link href="/admin">
                <LayoutDashboard size={18} />
                Studio admin
              </Link>
            )}
            <button
              onClick={() => {
                update((s) => ({ ...s, session: null }));
                router.push("/");
                toast.success("Berhasil keluar.");
              }}
            >
              <LogOut size={18} /> Keluar
            </button>
          </nav>
        </aside>
        <section>
          <PageHead
            title={
              section === "alamat"
                ? "Daftar alamat"
                : section === "pengaturan"
                  ? "Pengaturan akun"
                  : section === "notifikasi"
                    ? "Notifikasi"
                    : `Halo, ${profile.name.split(" ")[0]}.`
            }
            description={
              section === "ringkasan"
                ? "Semua perjalanan membacamu dimulai di sini."
                : undefined
            }
          />
          {section === "ringkasan" && (
            <>
              <div className="stat-grid">
                <Link href="/pesanan">
                  <Package />
                  <strong>{orders.length}</strong>
                  <span>Pesanan</span>
                </Link>
                <Link href="/wishlist">
                  <Heart />
                  <strong>{state.wish.length}</strong>
                  <span>Wishlist</span>
                </Link>
                <Link href="/rak-digital">
                  <BookOpen />
                  <strong>
                    {
                      new Set(
                        orders
                          .filter(isPaid)
                          .flatMap((o) =>
                            o.lines
                              .filter((l) => l.format === "ebook")
                              .map((l) => l.slug),
                          ),
                      ).size
                    }
                  </strong>
                  <span>E-book dibeli</span>
                </Link>
              </div>
              <div className="panel">
                <h2>Pesanan terakhir</h2>
                {orders.length ? (
                  <>
                    <p>
                      {orders[0].id} · {orders[0].status}
                    </p>
                    <p>{money(orders[0].total)}</p>
                    <Go href={`/pesanan/${orders[0].id}`} outline>
                      Lihat pesanan
                    </Go>
                  </>
                ) : (
                  <p className="muted">
                    Belum ada pesanan. Temukan buku pertamamu di katalog.
                  </p>
                )}
              </div>
              <div className="panel">
                <h2>Aktivitas membaca</h2>
                {readingStats.recentItem ? (
                  <>
                    <p>
                      <strong>{readingStats.recentItem.title}</strong> ·{" "}
                      {readingStats.recentItem.author}
                    </p>
                    <div className="reading-goal-progress" style={{ marginBottom: 14 }}>
                      {readingStats.recentItem.percent !== null && (
                        <Progress
                          value={readingStats.recentItem.percent}
                          aria-label={`Progres membaca ${readingStats.recentItem.title}`}
                        />
                      )}
                      <div className="reading-goal-progress-meta">
                        <span>
                          {readingStats.recentItem.percent !== null
                            ? `${readingStats.recentItem.percent}% (Hal. ${readingStats.recentItem.currentPage + 1} / ${readingStats.recentItem.totalPages})`
                            : `Halaman ${readingStats.recentItem.currentPage + 1}`}
                        </span>
                        <span>
                          Target {readingStats.year}: {readingStats.completedCount}/
                          {readingStats.target} selesai
                        </span>
                      </div>
                    </div>
                    <div className="button-row">
                      <Go href={`/baca/${readingStats.recentItem.slug}`}>
                        Lanjutkan membaca
                      </Go>
                      <Go href="/rak-digital" outline>
                        Rak digital
                      </Go>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="muted">
                      Belum ada progres membaca tercatat. Target tahunan Anda{" "}
                      {readingStats.target} buku.
                    </p>
                    <div className="button-row">
                      <Go href="/baca/pride-and-prejudice">
                        Baca klasik gratis
                      </Go>
                      <Go href="/rak-digital" outline>
                        Buka rak digital
                      </Go>
                    </div>
                  </>
                )}
              </div>
              <Go href="/katalog">Cari bacaan berikutnya</Go>
              {isAdmin && (
                <Go href="/admin" outline>
                  Buka Studio admin <LayoutDashboard size={16} />
                </Go>
              )}
            </>
          )}
          {section === "alamat" && (
            <>
              <Button
                onClick={() => {
                  setAddress(undefined);
                  setEditing(true);
                }}
              >
                <Plus size={16} /> Tambah alamat
              </Button>
              <div className="addresses">
                {addresses.map((a) => (
                  <div className="panel" key={a.id}>
                    <div className="section-head">
                      <strong>{a.label}</strong>
                      {a.primary && <span className="small-tag">Utama</span>}
                    </div>
                    <p>
                      {a.name} · {a.phone}
                    </p>
                    <p className="muted">
                      {a.street}
                      <br />
                      {a.city}, {a.province} {a.postal}
                    </p>
                    <div className="button-row">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setAddress(a);
                          setEditing(true);
                        }}
                      >
                        Ubah
                      </Button>
                      {!a.primary && (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            void updateAccount((s) => ({
                              ...s,
                              addresses: s.addresses.map((x) =>
                                x.email === s.session
                                  ? { ...x, primary: x.id === a.id }
                                  : x,
                              ),
                            })).then(() => toast.success("Alamat utama diperbarui."))
                              .catch((cause) => toast.error(cause instanceof Error ? cause.message : "Alamat utama belum tersimpan."));
                          }}
                        >
                          Jadikan utama
                        </Button>
                      )}
                      <Confirm
                        title="Hapus alamat?"
                        text="Alamat pada pesanan sebelumnya tetap tersimpan."
                        action={() => {
                          void updateAccount((s) => ({
                            ...s,
                            addresses: s.addresses.filter((x) => x.id !== a.id),
                          })).then(() => toast.success("Alamat dihapus."))
                            .catch((cause) => toast.error(cause instanceof Error ? cause.message : "Alamat belum terhapus."));
                        }}
                      >
                        <Button variant="ghost">Hapus</Button>
                      </Confirm>
                    </div>
                  </div>
                ))}
              </div>
              {!addresses.length && (
                <p className="muted">Belum ada alamat tersimpan.</p>
              )}
              <AddressEditor
                open={editing}
                onClose={() => setEditing(false)}
                address={address}
              />
            </>
          )}
          {section === "pengaturan" && (
            <>
              <form
                className="panel form-stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  if (!String(f.get("name") || "").trim()) {
                    toast.error("Nama tidak boleh kosong.");
                    return;
                  }
                  try {
                    await updateAccount((s) => ({
                      ...s,
                      profiles: s.profiles.map((p) =>
                        p.email === profile.email
                          ? {
                              ...p,
                              name: String(f.get("name")).trim(),
                              phone: String(f.get("phone")).trim(),
                            }
                          : p,
                      ),
                    }));
                    toast.success("Profil diperbarui.");
                  } catch (cause) {
                    toast.error(cause instanceof Error ? cause.message : "Profil belum tersimpan.");
                  }
                }}
              >
                <h2>Profil pembaca</h2>
                <label>
                  Nama
                  <Input
                    name="name"
                    required
                    minLength={1}
                    maxLength={80}
                    defaultValue={profile.name}
                  />
                </label>
                <label>
                  Email
                  <Input value={profile.email} readOnly />
                </label>
                <label>
                  Telepon
                  <Input
                    name="phone"
                    defaultValue={profile.phone}
                    pattern="[+0-9 -]{9,16}"
                    placeholder="Opsional"
                  />
                </label>
                <Button type="submit">Simpan profil</Button>
              </form>
              <div className="panel">
                <h2>Sandi akun</h2>
                <p>Kami akan mengirim tautan pemulihan ke email akunmu.</p>
                <Go outline href="/lupa-sandi">
                  Atur ulang sandi
                </Go>
              </div>
            </>
          )}
          {section === "notifikasi" && (
            <div className="notifications">
              {notifications.length ? (
                notifications.map((n) => (
                  <Link
                    href={`/pesanan/${n.orderId}`}
                    key={n.key}
                    className="panel"
                  >
                    <Bell size={20} />
                    <div>
                      <strong>
                        {n.orderId}: {n.status}
                      </strong>
                      <p className="muted">
                        {new Date(n.date).toLocaleString("id-ID")} · {n.method}
                      </p>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="muted">
                  Belum ada notifikasi. Perubahan status pesanan akan tampil di
                  sini.
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
