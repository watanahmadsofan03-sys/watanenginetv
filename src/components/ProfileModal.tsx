import { useState } from 'react';
import { Bookmark, Check, Globe, Heart, History, LogIn, LogOut, Palette, Plus, Server, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AccentTheme, ActiveView, AppLang, UserProfile } from '../types';
import type { Translations } from '../lib/i18n';
import { isAdminUser } from '../lib/cloudStore';

interface ProfileModalProps {
  open: boolean;
  t: Translations;
  lang: AppLang;
  accent: AccentTheme;
  authUser: User | null;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  onClose: () => void;
  onSelectProfile: (id: string) => void;
  onAddProfile: (name: string, color: string) => void;
  onChangeAccent: (accent: AccentTheme) => void;
  onChangeLang: (lang: AppLang) => void;
  onNavigate: (view: ActiveView) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenServers?: () => void;
}

const ACCENTS: Array<{ id: AccentTheme; hex: string; label: string }> = [
  { id: 'red', hex: '#e50914', label: 'Crimson' },
  { id: 'violet', hex: '#8b5cf6', label: 'Violet' },
  { id: 'sky', hex: '#0ea5e9', label: 'Sky' },
  { id: 'amber', hex: '#f59e0b', label: 'Amber' },
];

const PROFILE_COLORS = ['#e50914', '#8b5cf6', '#0ea5e9', '#f59e0b', '#10b981'];

export function ProfileModal({
  open,
  t,
  lang,
  accent,
  authUser,
  profiles,
  activeProfile,
  onClose,
  onSelectProfile,
  onAddProfile,
  onChangeAccent,
  onChangeLang,
  onNavigate,
  onSignIn,
  onSignOut,
  onOpenServers,
}: ProfileModalProps) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PROFILE_COLORS[0]);

  if (!open) return null;
  const isAr = lang === 'ar';

  const handleCreate = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddProfile(trimmed, newColor);
    setNewName('');
    setAdding(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md bg-[#121215] border border-white/12 rounded-2xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">{t.switchProfile}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/16 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Google Account Card */}
        <div className="mb-5 p-3.5 rounded-xl bg-[#09090b] border border-white/10 flex items-center justify-between gap-3">
          {authUser ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover ring-1 ring-white/20 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-accent text-white font-bold flex items-center justify-center shrink-0">
                    {(authUser.displayName || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{authUser.displayName || 'Google User'}</p>
                  <p className="text-xs text-[#9ca3af] truncate">{authUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignOut();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#f87171] hover:bg-white/8 rounded-lg cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isAr ? 'خروج' : 'Sign Out'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignIn();
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-white bg-accent hover:bg-accent-hover rounded-lg cursor-pointer transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>{isAr ? 'تسجيل الدخول بحساب جوجل للمزامنة' : 'Sign in with Google to sync'}</span>
            </button>
          )}
        </div>

        {/* Profile Switcher (for guest/local quick lists) */}
        {!authUser && (
          <div className="flex flex-wrap gap-3 mb-5">
            {profiles.map((p) => {
              const active = p.id === activeProfile.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectProfile(p.id);
                    onClose();
                  }}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer"
                >
                  <span
                    style={{ backgroundColor: p.color }}
                    className={`w-12 h-12 rounded-xl flex items-center justify-center text-lg font-extrabold text-white transition-all ${
                      active ? 'ring-2 ring-white scale-105' : 'opacity-70 group-hover:opacity-100'
                    }`}
                  >
                    {p.initial}
                  </span>
                  <span className={`text-xs font-medium ${active ? 'text-white' : 'text-[#9ca3af]'}`}>{p.name}</span>
                </button>
              );
            })}

            {profiles.length < 5 && !adding && (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="flex flex-col items-center gap-1.5 cursor-pointer group"
              >
                <span className="w-12 h-12 rounded-xl border border-dashed border-white/25 group-hover:border-white/60 flex items-center justify-center text-[#9ca3af] group-hover:text-white">
                  <Plus className="w-5 h-5" />
                </span>
                <span className="text-xs text-[#9ca3af]">{t.addProfile}</span>
              </button>
            )}
          </div>
        )}

        {adding && !authUser && (
          <div className="mb-5 p-3 rounded-xl bg-[#09090b] border border-white/10 flex flex-col gap-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t.profileName}
              maxLength={14}
              className="w-full px-3 py-2 text-sm bg-[#121215] border border-white/12 rounded-lg text-white focus:outline-none focus:ring-2 ring-accent"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {PROFILE_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNewColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full cursor-pointer ${newColor === hex ? 'ring-2 ring-white' : 'opacity-65'}`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={handleCreate}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-lg cursor-pointer"
              >
                {t.create}
              </button>
            </div>
          </div>
        )}

        {/* Quick links */}
        <div className="grid grid-cols-3 gap-2 mb-5 border-t border-white/10 pt-4">
          {[
            { id: 'mylist' as ActiveView, label: t.navMyList, Icon: Bookmark },
            { id: 'liked' as ActiveView, label: t.navLiked, Icon: Heart },
            { id: 'history' as ActiveView, label: t.navHistory, Icon: History },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                onNavigate(id);
                onClose();
              }}
              className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-[#e5e5e5] transition-colors cursor-pointer"
            >
              <Icon className="w-4 h-4 text-accent" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Owner Private Servers Dashboard Button */}
        {isAdminUser(authUser) && onOpenServers && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenServers();
            }}
            className="w-full mb-5 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-accent/15 hover:bg-accent/25 border border-accent/40 text-sm font-bold text-white cursor-pointer transition-colors"
          >
            <Server className="w-4 h-4 text-accent" />
            <span>{isAr ? 'إدارة السيرفرات الخاصة والمكتبة' : 'Manage Private Servers & Library'}</span>
          </button>
        )}

        {/* Accent Theme */}
        <div className="flex items-center justify-between gap-4 py-3 border-t border-white/10">
          <div className="flex items-center gap-2 text-sm text-[#e5e5e5]">
            <Palette className="w-4 h-4 text-[#9ca3af]" />
            <span>{t.accentTheme}</span>
          </div>
          <div className="flex items-center gap-2">
            {ACCENTS.map((item) => {
              const active = accent === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeAccent(item.id)}
                  title={item.label}
                  style={{ backgroundColor: item.hex }}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                    active ? 'scale-110 ring-2 ring-white' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Language Toggle */}
        <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/10">
          <div className="flex items-center gap-2 text-sm text-[#e5e5e5]">
            <Globe className="w-4 h-4 text-[#9ca3af]" />
            <span>{t.language}</span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#09090b] rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => onChangeLang('ar')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                lang === 'ar' ? 'bg-accent text-white' : 'text-[#9ca3af] hover:text-white'
              }`}
            >
              العربية
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                lang === 'en' ? 'bg-accent text-white' : 'text-[#9ca3af] hover:text-white'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
