import { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Film,
  HardDrive,
  Loader2,
  Play,
  Plus,
  Server,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppLang, CustomMediaEntry, MediaKind, PrivateServer } from '../types';
import { deleteCustomMedia, saveCustomMedia } from '../lib/cloudStore';
import { MediaImage } from './MediaImage';

interface PrivateServersModalProps {
  open: boolean;
  lang: AppLang;
  authUser: User | null;
  entries: CustomMediaEntry[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onPlayEntry: (entry: CustomMediaEntry) => void;
}

const RULES_SNIPPET = `    match /custom_media/{mediaId} {
      allow get, list: if true;
      allow create, update: if isValidId(mediaId)
        && isAdmin()
        && incoming().keys().hasAll(['ownerId', 'title', 'kind', 'servers', 'updatedAt'])
        && incoming().title is string && incoming().title.size() >= 1 && incoming().title.size() <= 200
        && incoming().kind is string && incoming().kind in ['movie', 'series', 'anime']
        && incoming().servers is list && incoming().servers.size() >= 1 && incoming().servers.size() <= 12
        && incoming().updatedAt == request.time;
      allow delete: if isValidId(mediaId) && isAdmin();
    }`;

function makeEmptyServer(index: number): PrivateServer {
  return {
    id: `srv_${Date.now().toString(36)}_${index}`,
    name: `WATAN Server ${index}`,
    quality: '4K / 1080p',
    type: 'hls',
    url: '',
  };
}

export function PrivateServersModal({
  open,
  lang,
  authUser,
  entries,
  onClose,
  onRefresh,
  onPlayEntry,
}: PrivateServersModalProps) {
  const [tab, setTab] = useState<'library' | 'form' | 'guide'>('library');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<MediaKind>('movie');
  const [year, setYear] = useState('2026');
  const [rating, setRating] = useState('8.5');
  const [genre, setGenre] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [backdropUrl, setBackdropUrl] = useState('');
  const [description, setDescription] = useState('');
  const [servers, setServers] = useState<PrivateServer[]>([makeEmptyServer(1)]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [copiedRules, setCopiedRules] = useState(false);

  if (!open) return null;
  const isAr = lang === 'ar';

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setKind('movie');
    setYear('2026');
    setRating('8.5');
    setGenre('');
    setPosterUrl('');
    setBackdropUrl('');
    setDescription('');
    setServers([makeEmptyServer(1)]);
    setError(null);
    setSuccess(null);
  };

  const startEdit = (entry: CustomMediaEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setKind(entry.kind);
    setYear(entry.year === '—' ? '' : entry.year);
    setRating(entry.rating != null ? String(entry.rating) : '');
    setGenre(entry.genre);
    setPosterUrl(entry.posterUrl);
    setBackdropUrl(entry.backdropUrl);
    setDescription(entry.description);
    setServers(entry.servers.length > 0 ? entry.servers : [makeEmptyServer(1)]);
    setError(null);
    setSuccess(null);
    setTab('form');
  };

  const updateServer = (idx: number, patch: Partial<PrivateServer>) => {
    setServers((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const addServerRow = () => {
    if (servers.length >= 12) return;
    setServers((prev) => [...prev, makeEmptyServer(prev.length + 1)]);
  };

  const removeServerRow = (idx: number) => {
    setServers((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const handleSave = async () => {
    if (!authUser) {
      setError(isAr ? 'سجّل دخولك أولاً بحساب المالك.' : 'Please sign in first.');
      return;
    }
    if (!title.trim()) {
      setError(isAr ? 'اكتب اسم الفيلم أو المسلسل.' : 'Please enter a title.');
      return;
    }
    const validServers = servers.filter((s) => s.url.trim().startsWith('http'));
    if (validServers.length === 0) {
      setError(
        isAr
          ? 'أضف رابط سيرفر واحد على الأقل يبدأ بـ https://'
          : 'Add at least one valid server URL starting with https://'
      );
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const parsedRating = rating.trim() ? Number(rating) : null;
      await saveCustomMedia(
        authUser,
        {
          title: title.trim(),
          description: description.trim(),
          kind,
          year: year.trim() || '—',
          rating: parsedRating != null && Number.isFinite(parsedRating) ? parsedRating : null,
          genre: genre.trim(),
          posterUrl: posterUrl.trim(),
          backdropUrl: backdropUrl.trim() || posterUrl.trim(),
          servers: validServers,
        },
        editingId || undefined
      );
      await onRefresh();
      setSuccess(
        isAr
          ? 'تم حفظ العمل وربط السيرفرات بنجاح! سيظهر الآن للجميع في الرئيسية.'
          : 'Saved and linked successfully! It is now live on the Home page.'
      );
      resetForm();
      setTab('library');
    } catch (err) {
      const msg = (err as Error).message || '';
      setError(
        msg.toLowerCase().includes('permission')
          ? isAr
            ? 'تم رفض الكتابة من Firestore — تأكد من نشر قواعد custom_media المحدثة في Firebase Console (موجودة في تبويب الدليل).'
            : 'Firestore denied write access — publish the updated custom_media rules in Firebase Console (see Guide tab).'
          : msg || (isAr ? 'تعذر الحفظ.' : 'Failed to save.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: CustomMediaEntry) => {
    setError(null);
    try {
      await deleteCustomMedia(entry.id);
      await onRefresh();
    } catch (err) {
      setError((err as Error).message || (isAr ? 'تعذر الحذف.' : 'Failed to delete.'));
    }
  };

  const copySnippet = () => {
    navigator.clipboard?.writeText(RULES_SNIPPET).catch(() => {});
    setCopiedRules(true);
    window.setTimeout(() => setCopiedRules(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="nf-modal-in w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl bg-[#0e0e13] border border-white/14 shadow-[0_32px_96px_rgba(0,0,0,0.9)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4 bg-[#121218]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-accent/18 border border-accent/40 text-accent flex items-center justify-center shrink-0">
              <Server className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold text-white truncate">
                {isAr ? 'إدارة السيرفرات الخاصة' : 'Private Servers Manager'}
              </h2>
              <p className="text-xs text-[#9ca3af] truncate">
                {isAr
                  ? 'أضف أفلامك ومسلسلاتك واربط سيرفراتك الخاصة مباشرة بـ WATAN TV'
                  : 'Add your own titles and link private streaming servers directly to WATAN TV'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-9 h-9 rounded-full bg-white/8 hover:bg-white/16 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 py-3 border-b border-white/8 flex flex-wrap items-center gap-2 bg-[#0c0c10]">
          {[
            { id: 'library' as const, label: isAr ? `مكتبتي (${entries.length})` : `My Library (${entries.length})`, Icon: Film },
            { id: 'form' as const, label: editingId ? (isAr ? 'تعديل العمل' : 'Edit Title') : (isAr ? 'إضافة فيلم / سيرفر' : 'Add Title / Server'), Icon: Plus },
            { id: 'guide' as const, label: isAr ? 'كيف أرفع الملفات على سيرفر؟' : 'Hosting Guide', Icon: HardDrive },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (id === 'form' && tab !== 'form' && !editingId) resetForm();
                setTab(id);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === id
                  ? 'bg-accent text-white shadow-[0_6px_18px_-4px_var(--nf-accent-glow)]'
                  : 'bg-white/5 text-[#b3b3bc] hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-500/35 bg-red-950/50 px-4 py-3 text-xs text-red-100 leading-relaxed">
              {error}
            </div>
          )}
          {success && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/45 px-4 py-3 text-xs text-emerald-100 leading-relaxed">
              {success}
            </div>
          )}

          {/* TAB 1: Library */}
          {tab === 'library' && (
            <>
              {entries.length === 0 ? (
                <div className="text-center py-14 rounded-2xl border border-dashed border-white/15 bg-white/[0.02]">
                  <Server className="w-10 h-10 text-accent/70 mx-auto mb-3" />
                  <p className="text-sm font-bold text-white mb-1">
                    {isAr ? 'لا توجد أفلام على سيرفراتك الخاصة بعد' : 'No private titles added yet'}
                  </p>
                  <p className="text-xs text-[#9ca3af] max-w-md mx-auto mb-5">
                    {isAr
                      ? 'ارفع ملف الفيديو على Cloudflare R2 أو Bunny Stream أو أي سيرفر خاص، ثم الصق الرابط هنا ليظهر للجميع فوراً.'
                      : 'Host your videos on Cloudflare R2, Bunny Stream, or your own VPS, then paste the links here to publish instantly.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setTab('form');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isAr ? 'إضافة أول فيلم الآن' : 'Add Your First Title'}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 flex gap-3.5 items-center"
                    >
                      <div className="w-16 aspect-[2/3] rounded-lg overflow-hidden bg-[#18181f] shrink-0">
                        <MediaImage src={entry.posterUrl} alt={entry.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">{entry.title}</p>
                        <p className="text-[11px] text-[#9ca3af] mt-0.5 tabular-nums">
                          {entry.kind.toUpperCase()} · {entry.year} · {entry.servers.length}{' '}
                          {isAr ? 'سيرفر' : 'server(s)'}
                        </p>
                        <div className="mt-2.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onPlayEntry(entry);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>{isAr ? 'تشغيل' : 'Play'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(entry)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/16 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{isAr ? 'تعديل' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(entry)}
                            aria-label={isAr ? 'حذف' : 'Delete'}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-[#f87171] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* TAB 2: Add / Edit Form */}
          {tab === 'form' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold text-[#d4d4d8]">
                    {isAr ? 'اسم الفيلم / المسلسل *' : 'Title *'}
                  </span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={isAr ? 'مثال: Spider-Man أو مسلسل الاختيار' : 'e.g. Interstellar'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161d] border border-white/12 text-sm text-white focus:outline-none focus:border-accent"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#d4d4d8]">{isAr ? 'النوع' : 'Type'}</span>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as MediaKind)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161d] border border-white/12 text-sm text-white focus:outline-none focus:border-accent"
                  >
                    <option value="movie">{isAr ? 'فيلم' : 'Movie'}</option>
                    <option value="series">{isAr ? 'مسلسل' : 'Series'}</option>
                    <option value="anime">{isAr ? 'أنمي' : 'Anime'}</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#d4d4d8]">{isAr ? 'السنة' : 'Year'}</span>
                    <input
                      type="text"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      placeholder="2026"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#16161d] border border-white/12 text-sm text-white focus:outline-none focus:border-accent tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#d4d4d8]">{isAr ? 'التقييم' : 'Rating'}</span>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      step="0.1"
                      value={rating}
                      onChange={(e) => setRating(e.target.value)}
                      placeholder="8.5"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#16161d] border border-white/12 text-sm text-white focus:outline-none focus:border-accent tabular-nums"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#d4d4d8]">{isAr ? 'التصنيف' : 'Genre'}</span>
                  <input
                    type="text"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder={isAr ? 'أكشن / دراما / خيال علمي' : 'Action / Drama / Sci-Fi'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161d] border border-white/12 text-sm text-white focus:outline-none focus:border-accent"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#d4d4d8]">{isAr ? 'رابط البوستر (صورة عمودية)' : 'Poster URL'}</span>
                  <input
                    type="url"
                    dir="ltr"
                    value={posterUrl}
                    onChange={(e) => setPosterUrl(e.target.value)}
                    placeholder="https://.../poster.jpg"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161d] border border-white/12 text-sm text-white focus:outline-none focus:border-accent"
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold text-[#d4d4d8]">{isAr ? 'رابط الخلفية العريضة (اختياري)' : 'Backdrop URL (optional)'}</span>
                  <input
                    type="url"
                    dir="ltr"
                    value={backdropUrl}
                    onChange={(e) => setBackdropUrl(e.target.value)}
                    placeholder="https://.../backdrop.jpg"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161d] border border-white/12 text-sm text-white focus:outline-none focus:border-accent"
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold text-[#d4d4d8]">{isAr ? 'القصة / الوصف' : 'Description'}</span>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161d] border border-white/12 text-sm text-white focus:outline-none focus:border-accent resize-none"
                  />
                </label>
              </div>

              {/* Dynamic Multi-Server Links */}
              <div className="pt-3 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Server className="w-4 h-4 text-accent" />
                    <span>{isAr ? 'سيرفرات المشاهدة الخاصة' : 'Private Streaming Servers'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={addServerRow}
                    disabled={servers.length >= 12}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إضافة سيرفر' : 'Add Server'}</span>
                  </button>
                </div>

                {servers.map((srv, idx) => (
                  <div
                    key={srv.id}
                    className="rounded-xl border border-white/10 bg-[#14141b] p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                  >
                    <input
                      type="text"
                      value={srv.name}
                      onChange={(e) => updateServer(idx, { name: e.target.value })}
                      placeholder="WATAN Server 1"
                      className="sm:col-span-3 px-3 py-2 rounded-lg bg-[#0d0d12] border border-white/10 text-xs text-white focus:outline-none focus:border-accent"
                    />
                    <input
                      type="text"
                      value={srv.quality}
                      onChange={(e) => updateServer(idx, { quality: e.target.value })}
                      placeholder="4K / 1080p"
                      className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0d0d12] border border-white/10 text-xs text-white focus:outline-none focus:border-accent"
                    />
                    <select
                      value={srv.type}
                      onChange={(e) => updateServer(idx, { type: e.target.value as 'direct' | 'hls' | 'embed' })}
                      className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-[#0d0d12] border border-white/10 text-xs text-white focus:outline-none focus:border-accent"
                    >
                      <option value="hls">{isAr ? 'HLS (.m3u8) 4K' : 'HLS (.m3u8) 4K'}</option>
                      <option value="direct">{isAr ? 'رابط MP4 مباشر' : 'Direct MP4'}</option>
                      <option value="embed">{isAr ? 'مشغل Embed' : 'Embed Player'}</option>
                    </select>
                    <input
                      type="url"
                      dir="ltr"
                      value={srv.url}
                      onChange={(e) => updateServer(idx, { url: e.target.value })}
                      placeholder="https://your-cdn.com/movie.m3u8 or .mp4"
                      className="sm:col-span-4 px-3 py-2 rounded-lg bg-[#0d0d12] border border-white/10 text-xs text-white focus:outline-none focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={() => removeServerRow(idx)}
                      disabled={servers.length <= 1}
                      className="sm:col-span-1 h-9 rounded-lg bg-white/5 hover:bg-red-500/20 text-[#f87171] flex items-center justify-center cursor-pointer disabled:opacity-30"
                      aria-label={isAr ? 'حذف السيرفر' : 'Remove server'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setTab('library');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-white cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="nf-cta-luxe inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingId ? (isAr ? 'تحديث العمل' : 'Update Title') : (isAr ? 'حفظ ونشر على الموقع' : 'Save & Publish')}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: Practical Self-Hosting Guide */}
          {tab === 'guide' && (
            <div className="space-y-4 text-sm text-[#d4d4dc] leading-relaxed">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-2.5">
                <h3 className="text-base font-bold text-white">
                  {isAr ? 'أفضل طريقة لبناء سيرفر أفلام سريع ومجاني/رخيص:' : 'Best ways to host your own video files:'}
                </h3>
                <ul className="space-y-2 text-xs sm:text-sm text-[#b4b4be] list-disc list-inside">
                  <li>
                    <strong className="text-white">Cloudflare R2:</strong>{' '}
                    {isAr
                      ? 'تخزين ملفات MP4 مع باندويث مجاني بالكامل (0$ رسوم نقل بيانات) و10GB مجانية شهرياً — انسخ الرابط العام والصقه كـ Direct MP4.'
                      : 'Zero egress fees with 10GB free storage — upload MP4s, enable public URL, paste as Direct MP4.'}
                  </li>
                  <li>
                    <strong className="text-white">Bunny.net Stream (4K HLS):</strong>{' '}
                    {isAr
                      ? 'يحوّل الفيديو تلقائياً إلى جودات متعددة (4K / 1080p / 720p) بصيغة .m3u8 — اختر نوع السيرفر HLS (.m3u8) والصق رابط playlist.m3u8 ليعمل بتبديل جودة فوري داخل مشغل WATAN TV.'
                      : 'Auto-transcodes videos to adaptive 4K/1080p/720p HLS (.m3u8) — choose HLS (.m3u8) and paste the playlist.m3u8 URL for instant in-player quality switching.'}
                  </li>
                  <li>
                    <strong className="text-white">VPS + Nginx / Jellyfin:</strong>{' '}
                    {isAr
                      ? 'ارفع ملفات MP4 أو HLS (.m3u8) على سيرفر VPS خاص بك وقدمها عبر HTTPS مباشر مع تفعيل CORS وRange Requests.'
                      : 'Serve MP4 or HLS (.m3u8) files from your own VPS over HTTPS with CORS and HTTP Range Requests enabled.'}
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-accent/25 bg-accent/5 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-white">
                    {isAr
                      ? 'تحديث قواعد Firestore لتفعيل الحفظ:'
                      : 'Add this rule inside Firestore Rules to enable publishing:'}
                  </h4>
                  <button
                    type="button"
                    onClick={copySnippet}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                  >
                    {copiedRules ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRules ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
                  </button>
                </div>
                <pre
                  dir="ltr"
                  className="text-[11px] bg-[#070709] border border-white/10 rounded-xl p-3 overflow-x-auto text-[#d4d4d8] font-mono"
                >
                  {RULES_SNIPPET}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
