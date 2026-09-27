'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Bookmark, ArrowLeft, ArrowRight } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { useStore } from './provider';
import { Button, Input, Go, PageHead, Blank, Cover, Pick, Crumbs } from './shared';
import { cleanReaderText } from '@/lib/store/reader-text';
import { isPaid } from '@/lib/store/logic';
const FREE = 'pride-and-prejudice';
export function DigitalShelf() { const { state, books } = useStore(); const [q, setQ] = useState(''); const owned = [...new Set(state.orders.filter(o => o.email === state.session && isPaid(o)).flatMap(o => o.lines.filter(l => l.format === 'ebook').map(l => l.slug)))]; return <div className="wrap"><Crumbs items={[["Rak digital", ""]]}/><PageHead title="Rak digital" eyebrow="SELALU ADA HALAMAN BERIKUTNYA" description="Koleksi pembelian digital dan bacaan klasik gratis."/><section className="free-reader-banner"><BookOpen size={38}/><div><p className="eyebrow">BACA GRATIS · KLASIK DOMAIN PUBLIK</p><h2>Pride and Prejudice</h2><p>Jane Austen · English · Teks lengkap dari Project Gutenberg</p></div><Go href={`/baca/${FREE}`}>Baca sekarang <ArrowRight size={16}/></Go></section><div className="section-head"><h2>E-book milikmu</h2><Input className="shelf-search" value={q} onChange={e => setQ(e.target.value)} aria-label="Cari di rak digital" placeholder="Cari judul di rak"/></div>{!state.session ? <Blank title="Masuk untuk membuka koleksimu" text="Pembelian e-book belum tersedia. Bacaan klasik gratis tetap bisa dibaca tanpa masuk." href="/masuk?next=/rak-digital" cta="Masuk"/> : owned.length ? <><div className="shelf-grid">{owned.map(slug => books.find(b => b.slug === slug)).filter(b => b && b.title.toLowerCase().includes(q.toLowerCase())).map(b => <article className="panel" key={b!.slug}><Cover book={b!}/><h3>{b!.title}</h3><p className="muted">{b!.author}</p><span className="small-tag">Pembelian demo</span><Go href={`/baca/${b!.slug}`}>Buka akses digital</Go></article>)}</div>{!owned.some(slug => books.find(b => b.slug === slug)?.title.toLowerCase().includes(q.toLowerCase())) && <p className="notice">Tidak ada judul yang cocok. Coba kata pencarian lain.</p>}</> : <Blank title="Belum ada e-book yang dibeli" text="Pembelian e-book belum tersedia. Nikmati Pride and Prejudice gratis melalui reader." href="/katalog?format=ebook" cta="Jelajahi e-book"/>}</div>; }
export function Reader({ slug }: {
    slug: string;
}) { const { state, update, books } = useStore(); const book = books.find(b => b.slug === slug); const owns = state.orders.some(o => o.email === state.session && isPaid(o) && o.lines.some(l => l.slug === slug && l.format === 'ebook')); const key = `${state.session || 'guest'}:${slug}`; const [freePages, setFreePages] = useState<{
    chapter: string;
    text: string;
}[]>([]); const [error, setError] = useState(''); const [retry, setRetry] = useState(0); const [size, setSize] = useState(19); const [theme, setTheme] = useState('light'); const [q, setQ] = useState(''); const page = state.progress[key] || 0; const bookmarks = state.bookmarks[key] || [];
 const readerText = book?.readerText;
 const bookTitle = book?.title;
 const bookPages = useMemo(() => {
    if (!readerText || !owns) return [];
        const paragraphs = readerText.split(/\n\s*\n/).filter(Boolean);
        const chunks: {
            chapter: string;
            text: string;
        }[] = [];
        let buf: string[] = [];
        let count = 0;
        for (const p of paragraphs) {
            if (count + p.split(/\s+/).length > 450 && buf.length) {
                chunks.push({ chapter: bookTitle || '', text: buf.join('\n\n') });
                buf = [];
                count = 0;
            }
            buf.push(p);
            count += p.split(/\s+/).length;
        }
        if (buf.length)
            chunks.push({ chapter: bookTitle || '', text: buf.join('\n\n') });
        return chunks;
 }, [readerText, bookTitle, owns]);
 const pages = slug === FREE ? freePages : bookPages;
 useEffect(() => { if (slug !== FREE) return; const ctrl = new AbortController(); fetch('/reader/pride-and-prejudice.json', { signal: ctrl.signal }).then(r => { if (!r.ok)
    throw Error('Bacaan tidak dapat dimuat.'); return r.json(); }).then(data => setFreePages(data.map((p: {chapter:string;text:string}) => ({...p,text:cleanReaderText(p.text)})))).catch(e => { if (e.name !== 'AbortError')
    setError('Bacaan tidak dapat dimuat. Coba lagi.'); }); return () => ctrl.abort(); }, [slug, retry]); const goto = (n: number) => { update(s => ({ ...s, progress: { ...s.progress, [key]: Math.max(0, Math.min(pages.length - 1, n)) } })); window.scrollTo({ top: 0, behavior: 'smooth' }); }; if (slug !== FREE && (!book?.readerText || !owns)) {
    const b = books.find(b => b.slug === slug);
    const owned = state.orders.some(o => o.email === state.session && isPaid(o) && o.lines.some(l => l.slug === slug && l.format === 'ebook'));
    return <div className="wrap"><Crumbs items={[["Rak digital", "/rak-digital"], [b?.title || 'Akses buku', ""]]}/><Blank title={owned ? `${b?.title || 'Buku'} — akses demo` : 'E-book belum ada di rakmu'} text={owned ? 'Pembelian digital telah tercatat. Naskah berhak cipta tidak disertakan dalam demo ini. Coba fitur reader lengkap menggunakan Pride and Prejudice.' : 'Pembelian e-book belum tersedia. Buka rak digital untuk bacaan klasik gratis.'} href={owned ? `/baca/${FREE}` : '/katalog?format=ebook'} cta={owned ? 'Coba reader klasik' : 'Jelajahi e-book'}/></div>;
} if (error)
    return <div className="wrap panel"><p role="alert">{error}</p><Button onClick={() => { setError(''); setRetry(v => v + 1); }}>Coba lagi</Button></div>; if (!pages.length)
    return <div className="wrap loading-state" role="status">Membuka bacaan…</div>; const current = Math.min(page, pages.length - 1); const chapters = pages.map((p, i) => ({ title: p.chapter, index: i })).filter((p, i) => i === 0 || pages[i - 1].chapter !== p.title); const matches = q.trim().length >= 3 ? pages.map((p, i) => ({ p, i })).filter(({ p }) => p.text.toLowerCase().includes(q.toLowerCase())) : []; return <div className={`reader reader-${theme}`}><div className="reader-top wrap"><Link href="/rak-digital" className="text-link"><ArrowLeft size={17}/> Rak digital</Link><div><strong>{slug === FREE ? 'Pride and Prejudice' : book?.title}</strong><small>{slug === FREE ? 'Jane Austen' : book?.author}</small></div><button className="icon-button" aria-label="Simpan bookmark" aria-pressed={bookmarks.includes(current)} onClick={() => update(s => ({ ...s, bookmarks: { ...s.bookmarks, [key]: bookmarks.includes(current) ? bookmarks.filter(n => n !== current) : [...bookmarks, current] } }))}><Bookmark fill={bookmarks.includes(current) ? 'currentColor' : 'none'}/></button></div><div className="reader-layout wrap"><aside><label>Daftar isi<Pick label="Daftar isi" value={String(chapters.filter(c => c.index <= current).at(-1)?.index || 0)} onChange={v => goto(Number(v))} options={chapters.map(c => [String(c.index), c.title])}/></label><label>Ukuran huruf<div className="button-row"><Button variant="outline" aria-label="Perkecil huruf" disabled={size <= 16} onClick={() => setSize(s => s - 1)}>A−</Button><span>{size}px</span><Button variant="outline" aria-label="Perbesar huruf" disabled={size >= 28} onClick={() => setSize(s => s + 1)}>A+</Button></div></label><label>Tema baca<Pick value={theme} onChange={setTheme} label="Tema baca" options={[["light", "Putih"], ["paper", "Kertas"], ["dark", "Malam"]]}/></label><label>Cari dalam buku<Input value={q} onChange={e => setQ(e.target.value)} placeholder="Minimal 3 karakter"/></label>{q.length >= 3 && <div className="reader-results"><p>{matches.length} halaman cocok</p>{matches.slice(0, 20).map(({ p, i }) => <button key={i} onClick={() => goto(i)}>{p.chapter} · Hal. {i + 1}</button>)}</div>}<h3>Bookmark ({bookmarks.length})</h3>{bookmarks.length ? [...bookmarks].sort((a, b) => a - b).map(n => <button className="bookmark-link" onClick={() => goto(n)} key={n}>Halaman {n + 1}<Bookmark size={14}/></button>) : <p className="muted small">Tekan ikon bookmark untuk menyimpan halaman.</p>}<a className="source-link" href={slug === FREE ? "https://www.gutenberg.org/ebooks/1342" : book?.source} target="_blank" rel="noreferrer">Sumber bacaan ↗</a>{slug === FREE && <a className="source-link" href="/reader/pride-and-prejudice.txt" download>Unduh teks & lisensi</a>}</aside><article className="reading-page" style={{ fontSize: size }}><p className="eyebrow">{slug === FREE ? "JANE AUSTEN" : book?.author}</p><h1>{pages[current].chapter}</h1>{pages[current].text.split('\n\n').map((p, i) => <p key={i}>{q.length >= 3 ? p.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig')).map((part, j) => part.toLowerCase() === q.toLowerCase() ? <mark key={j}>{part}</mark> : part) : p}</p>)}<div className="reader-pager"><Button variant="outline" disabled={current === 0} onClick={() => goto(current - 1)}><ArrowLeft size={16}/> Sebelumnya</Button><span>{current + 1} / {pages.length}</span><Button disabled={current === pages.length - 1} onClick={() => goto(current + 1)}>Berikutnya <ArrowRight size={16}/></Button></div><Progress value={Math.round((current + 1) / pages.length * 100)} aria-label="Progres membaca"/><p className="muted small center">{Math.round((current + 1) / pages.length * 100)}% dibaca · Progres tersimpan di perangkat ini</p></article></div></div>; }
