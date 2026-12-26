export type ReadingMoodId =
  | 'akhir-pekan'
  | 'kontemplatif'
  | 'reflektif'
  | 'malam-hujan'
  | 'eksplorasi';

export type BookExcerpt = {
  chapterLabel: string;
  pages: string[];
};

export type ReaderNote = {
  id: string;
  page: number;
  chapter: string;
  quote?: string;
  body: string;
  createdAt: string;
};

export type BookWaitlistEntry = {
  id: string;
  email: string;
  bookSlug: string;
  createdAt: string;
};

export type SocialPlatformId =
  | 'instagram'
  | 'tiktok'
  | 'x'
  | 'youtube'
  | 'facebook'
  | 'threads';

export type StoreSettings = {
  homeBanner: string;
  whatsapp: string;
  email: string;
  hours: string;
  instagram: string;
  tiktok: string;
  x: string;
  youtube: string;
  facebook: string;
  threads: string;
};

export type Book = {
  id?: string;
  slug: string;
  title: string;
  author: string;
  category: string;
  language: string;
  isbn?: string;
  publisher?: string;
  pages?: number;
  year?: string;
  cover: string;
  source: string;
  summary: string;
  price: number;
  originalPrice: number;
  stock: number;
  ebookPrice?: number;
  readable?: boolean;
  readerPath?: string;
  readerText?: string;
  featured?: boolean;
  added: number;
  hidden?: boolean;
  preorder?: boolean;
  releaseDate?: string;
  moods?: ReadingMoodId[];
  firstPageExcerpt?: BookExcerpt;
};
export type Format = 'fisik' | 'ebook';
export type Line = { slug: string; format: Format; qty: number };
export type Profile = { name: string; email: string; phone: string; passwordHash?: string };
export type Address = { id: string; email: string; label: string; name: string; phone: string; city: string; province: string; postal: string; street: string; primary: boolean };
export type OrderLine = Line & { title: string; author: string; cover: string; price: number; readable?: boolean };
export type OrderStatus =
  | 'Menunggu pembayaran'
  | 'Menunggu verifikasi'
  | 'Pembayaran gagal'
  | 'Diproses'
  | 'Dikirim'
  | 'Selesai'
  | 'Dibatalkan'
  | 'Retur diajukan'
  | 'Dikembalikan';
export type Order = {
  id: string;
  dbId?: string;
  email: string;
  name: string;
  date: string;
  lines: OrderLine[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  voucher: string;
  courier: string;
  method: string;
  address?: Address;
  status: OrderStatus;
  history: { status: string; date: string }[];
  note: string;
  returnReason?: string;
  trackingNumber?: string;
  trackingCourier?: string;
  paidAt?: string;
  paymentProvider?: string;
  paymentChannel?: string;
  paymentSessionId?: string;
  paymentUrl?: string;
  paymentExpiresAt?: string;
  paymentSetupError?: string;
};
export type GuestOrder = Order & {
  simulated: true;
};
export type Review = { id: string; bookId?: string; userId?: string; email: string; name: string; slug: string; rating: number; text: string; date: string; hidden?: boolean };
export type Ticket = { id: string; name: string; email: string; topic: string; message: string; status: string };
export type Voucher = {
  id?: string;
  code: string;
  percent: number;
  max: number;
  min: number;
  active: boolean;
  description: string;
  quota?: number | null;
  usedCount?: number;
  expiresAt?: string | null;
};
export type State = {
  version: 2;
  profiles: Profile[];
  session: string | null;
  cart: Line[];
  wish: string[];
  addresses: Address[];
  orders: Order[];
  reviews: Review[];
  overrides: Record<string, Book>;
  custom: Book[];
  tickets: Ticket[];
  vouchers: Voucher[];
  banner: string;
  settings: StoreSettings;
  seen: string[];
  progress: Record<string, number>;
  bookmarks: Record<string, number[]>;
  notes: Record<string, ReaderNote[]>;
  totalPages: Record<string, number>;
  subscribed: string[];
};
