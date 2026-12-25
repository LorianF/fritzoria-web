import { createClient } from "@supabase/supabase-js";
import { cleanReaderText } from "@/lib/store/reader-text";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

const timedFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    signal: init?.signal
      ? AbortSignal.any([init.signal, AbortSignal.timeout(10000)])
      : AbortSignal.timeout(10000),
  });

function splitManuscript(title: string, text: string) {
  const cleaned = cleanReaderText(text.replace(/\r\n/g, "\n"));
  const paragraphs = cleaned.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const chunks: { chapter: string; text: string }[] = [];
  let buf: string[] = [];
  let count = 0;
  let sectionIndex = 1;
  for (const p of paragraphs) {
    const words = p.split(/\s+/).length;
    if (count + words > 420 && buf.length) {
      chunks.push({ chapter: `${title}, Bagian ${sectionIndex++}`, text: buf.join("\n\n") });
      buf = [];
      count = 0;
    }
    buf.push(p);
    count += words;
  }
  if (buf.length) {
    chunks.push({ chapter: `${title}, Bagian ${sectionIndex}`, text: buf.join("\n\n") });
  }
  return chunks;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 200) {
    return Response.json({ error: "Judul buku tidak valid." }, { status: 400, headers });
  }

  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) {
    return Response.json({ error: "Masuk untuk membuka e-book milik Anda." }, { status: 401, headers });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const pubKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !pubKey || !serviceKey) {
    return Response.json({ error: "Layanan reader privat belum dikonfigurasi." }, { status: 503, headers });
  }

  const authClient = createClient(url, pubKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: timedFetch,
    },
  });
  let userData;
  let authError;
  try {
    ({ data: userData, error: authError } = await authClient.auth.getUser(token));
  } catch {
    return Response.json({ error: "Layanan autentikasi sedang lambat. Coba lagi." }, { status: 503, headers });
  }
  if (authError || !userData.user) {
    return Response.json({ error: "Sesi tidak valid. Silakan masuk kembali." }, { status: 401, headers });
  }

  const userId = userData.user.id;
  const adminDb = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: timedFetch },
  });

  try {
    const { data: allowed, error: rateError } = await adminDb.rpc("consume_server_rate_limit", {
      p_scope: "ebook_reader_read",
      p_key: userId,
      p_limit: 60,
      p_window_seconds: 600,
    });
    if (rateError) {
      return Response.json({ error: "Pembatas keamanan reader belum tersedia." }, { status: 503, headers });
    }
    if (!allowed) {
      return Response.json(
        { error: "Terlalu banyak permintaan membuka e-book. Tunggu sebentar lalu coba lagi." },
        { status: 429, headers },
      );
    }
  } catch {
    return Response.json({ error: "Pembatas keamanan reader belum tersedia." }, { status: 503, headers });
  }

  let bookRes;
  let profileRes;
  try {
    [bookRes, profileRes] = await Promise.all([
      adminDb
        .from("books")
        .select("id,slug,title,author,reader_path,hidden")
        .eq("slug", slug)
        .maybeSingle(),
      adminDb.from("profiles").select("role").eq("id", userId).maybeSingle(),
    ]);
  } catch {
    return Response.json({ error: "Naskah digital sedang tidak dapat diperiksa." }, { status: 503, headers });
  }

  if (bookRes.error || !bookRes.data || !bookRes.data.reader_path) {
    return Response.json(
      { error: "Naskah digital belum tersedia untuk buku ini." },
      { status: 404, headers },
    );
  }

  const isAdmin = profileRes.data?.role === "admin";
  if (!isAdmin) {
    let paidOrders;
    let orderErr;
    try {
      ({ data: paidOrders, error: orderErr } = await adminDb
        .from("orders")
        .select("id,payment_method,status,order_items!inner(slug,format)")
        .eq("user_id", userId)
        .eq("order_items.slug", slug)
        .eq("order_items.format", "ebook"));
    } catch {
      return Response.json({ error: "Hak akses tidak dapat diperiksa." }, { status: 503, headers });
    }
    if (orderErr) {
      return Response.json({ error: "Hak akses tidak dapat diperiksa." }, { status: 503, headers });
    }
    const owns = (paidOrders || []).some((o) =>
      o.payment_method === "COD"
        ? ["Selesai", "Retur diajukan"].includes(o.status)
        : ["Diproses", "Dikirim", "Selesai", "Retur diajukan"].includes(o.status),
    );
    if (!owns) {
      return Response.json(
        { error: "Anda belum memiliki akses e-book ini." },
        { status: 403, headers },
      );
    }
  }

  let fileBlob;
  let downloadError;
  try {
    ({ data: fileBlob, error: downloadError } = await adminDb.storage
      .from("ebook-manuscripts")
      .download(bookRes.data.reader_path));
  } catch {
    return Response.json(
      { error: "Naskah digital tidak dapat dimuat dari penyimpanan." },
      { status: 502, headers },
    );
  }

  if (downloadError || !fileBlob) {
    return Response.json(
      { error: "Naskah digital tidak dapat dimuat dari penyimpanan." },
      { status: 502, headers },
    );
  }

  const text = await fileBlob.text();
  return Response.json(
    {
      title: bookRes.data.title,
      author: bookRes.data.author,
      pages: splitManuscript(bookRes.data.title, text),
    },
    { headers },
  );
}
