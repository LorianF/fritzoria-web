'use client';
import { Suspense, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Shell, Blank, LoadingState } from './shared';
import { Home, Catalog, Product, Authors } from './catalog';
import { useStore } from './provider';

const routeFallback = () => <LoadingState title="Menyiapkan halaman" rows={3} />;

const Account = dynamic(() => import('./account').then((m) => m.Account), {
  loading: routeFallback,
});
const Auth = dynamic(() => import('./account').then((m) => m.Auth), {
  loading: routeFallback,
});
const UpdatePassword = dynamic(
  () => import('./account').then((m) => m.UpdatePassword),
  { loading: routeFallback },
);
const Cart = dynamic(() => import('./commerce').then((m) => m.Cart), {
  loading: routeFallback,
});
const Checkout = dynamic(() => import('./commerce').then((m) => m.Checkout), {
  loading: routeFallback,
});
const Orders = dynamic(() => import('./commerce').then((m) => m.Orders), {
  loading: routeFallback,
});
const OrderDetail = dynamic(
  () => import('./commerce').then((m) => m.OrderDetail),
  { loading: routeFallback },
);
const DigitalShelf = dynamic(
  () => import('./reader').then((m) => m.DigitalShelf),
  { loading: routeFallback },
);
const Reader = dynamic(() => import('./reader').then((m) => m.Reader), {
  loading: routeFallback,
});
const Info = dynamic(() => import('./info').then((m) => m.Info), {
  loading: routeFallback,
});
const Help = dynamic(() => import('./info').then((m) => m.Help), {
  loading: routeFallback,
});
const Contact = dynamic(() => import('./info').then((m) => m.Contact), {
  loading: routeFallback,
});
const Promos = dynamic(() => import('./info').then((m) => m.Promos), {
  loading: routeFallback,
});
const Sources = dynamic(() => import('./info').then((m) => m.Sources), {
  loading: routeFallback,
});
const TrackOrder = dynamic(
  () => import('./track-order').then((m) => m.TrackOrder),
  { loading: routeFallback },
);
const Admin = dynamic(() => import('./admin').then((m) => m.Admin), {
  ssr: false,
  loading: () => <p className="loading-state">Memuat Studio admin…</p>,
});

function decodePathSegment(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function Routed({
  path,
  turnstileSiteKey,
}: {
  path: string[];
  turnstileSiteKey?: string;
}) {
  const { books } = useStore();
  const router = useRouter();
  const [root = '', rawId = ''] = path;
  const id = decodePathSegment(rawId);

  useEffect(() => {
    const book = root === 'buku' ? books.find((b) => b.slug === id) : undefined;
    const title = book
      ? `${book.title}, ${book.author}`
      : root === 'penulis' && id
        ? `Penulis: ${id}`
        : root
          ? root.replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase())
          : 'Toko Buku Fisik & Digital';
    document.title = `${title || 'Halaman tidak ditemukan'} | Fritzoria`;
  }, [root, id, books]);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const recovery = hash.get('type') === 'recovery';
    const recoveryError = Boolean(hash.get('error') || hash.get('error_code'));
    if (root !== 'atur-ulang-sandi' && (recovery || recoveryError)) {
      router.replace(`/atur-ulang-sandi${window.location.hash}`);
    }
  }, [root, router]);

  if (root === 'admin') return <Admin section={id} />;

  let page;
  if (!root) page = <Home />;
  else if (root === 'katalog') page = <Catalog />;
  else if (root === 'buku' && id && path.length === 2)
    page = <Product key={id} slug={id} />;
  else if (root === 'wishlist') page = <Catalog wish />;
  else if (root === 'penulis') page = id ? <Catalog author={id} /> : <Authors />;
  else if (root === 'keranjang') page = <Cart />;
  else if (root === 'checkout') page = <Checkout />;
  else if (root === 'pesanan')
    page = id ? <OrderDetail id={id} /> : <Orders />;
  else if (root === 'pembayaran' && id)
    page = <OrderDetail id={id} payment />;
  else if (root === 'invoice' && id) page = <OrderDetail id={id} invoice />;
  else if (root === 'akun') page = <Account section={id || 'ringkasan'} />;
  else if (['masuk', 'daftar', 'lupa-sandi'].includes(root))
    page = <Auth key={root} mode={root} turnstileSiteKey={turnstileSiteKey} />;
  else if (root === 'atur-ulang-sandi') page = <UpdatePassword />;
  else if (root === 'rak-digital') page = <DigitalShelf />;
  else if (root === 'baca' && id) page = <Reader key={id} slug={id} />;
  else if (root === 'promo') page = <Promos />;
  else if (root === 'lacak') page = <TrackOrder />;
  else if (root === 'bantuan') page = <Help />;
  else if (root === 'kontak') page = <Contact />;
  else if (root === 'sumber') page = <Sources />;
  else if (
    [
      'tentang',
      'pengiriman',
      'pembayaran',
      'pengembalian',
      'privasi',
      'syarat',
    ].includes(root)
  )
    page = <Info page={root} />;
  else
    page = (
      <div className="wrap">
        <Blank
          title="Halaman tidak ditemukan"
          text="Alamat ini belum tersedia. Kembali ke rak buku Fritzoria."
        />
      </div>
    );
  return <Shell>{page}</Shell>;
}

export default function Storefront({
  path,
  turnstileSiteKey,
}: {
  path: string[];
  turnstileSiteKey?: string;
}) {
  return (
    <Suspense
      fallback={
        <div className="loading-state" role="status">
          Memuat Fritzoria…
        </div>
      }
    >
      <Routed path={path} turnstileSiteKey={turnstileSiteKey} />
    </Suspense>
  );
}
