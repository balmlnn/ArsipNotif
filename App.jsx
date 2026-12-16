```react
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  ShieldCheck,
  Sun,
  Moon,
  Search,
  X,
  MessageSquare,
  PackageCheck,
  Wallet,
  Pin,
  Copy,
  Check,
  Trash2,
  Inbox,
  SlidersHorizontal,
  Download,
  Upload,
  AlertTriangle,
  Clock,
  EyeOff,
  Plus,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  HardDrive,
} from 'lucide-react';

// ============================================================================
// KONSTANTA & KUNCI PENYIMPANAN LOKAL (100% LOCALSTORAGE)
// ============================================================================
const STORAGE_KEYS = {
  NOTIFICATIONS: 'arsipnotif_notifications_v1',
  SETTINGS: 'arsipnotif_settings_v1',
  THEME: 'arsipnotif_theme_v1',
};

const DEFAULT_SETTINGS = {
  retention: '30', // '7' | '30' | 'forever'
  ignoreList: ['Sistem Android', 'Baterai', 'Cuaca'],
};

const FILTER_CHIPS = [
  { id: 'all', label: 'Semua' },
  { id: 'chat', label: 'Pesan Chat' },
  { id: 'transaction', label: 'Transaksi & Paket' },
  { id: 'deleted', label: 'Dihapus Pengirim' },
  { id: 'pinned', label: 'Disematkan' },
];

// ============================================================================
// FUNGSI UTILITAS WAKTU, FORMAT, & PENYIMPANAN
// ============================================================================

/**
 * Memformat stempel waktu epoch menjadi format jam:menit (HH:mm) 24-jam
 */
function formatTimeHHMM(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '--:--';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Mengelompokkan tanggal notifikasi menjadi "Hari Ini", "Kemarin", atau tanggal lengkap Indonesia
 */
function getDateGroupLabel(timestamp) {
  const target = new Date(timestamp);
  if (Number.isNaN(target.getTime())) return 'Tanggal Tidak Diketahui';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();

  if (startOfTarget === startOfToday) return 'Hari Ini';
  if (startOfTarget === startOfYesterday) return 'Kemarin';

  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];

  return `${days[target.getDay()]}, ${target.getDate()} ${months[target.getMonth()]} ${target.getFullYear()}`;
}

/**
 * Menerapkan aturan pembersihan otomatis berdasarkan retensi hari.
 * Catatan: Notifikasi yang disematkan (isPinned: true) tidak pernah terhapus otomatis.
 */
function applyRetentionPolicy(items, retention) {
  if (!Array.isArray(items)) return [];
  if (retention === 'forever') return items;

  const days = retention === '7' ? 7 : 30;
  const cutoffTime = Date.now() - days * 24 * 60 * 60 * 1000;

  return items.filter((item) => item.isPinned || item.timestamp >= cutoffTime);
}

/**
 * Menghitung perkiraan ukuran penyimpanan JSON dalam satuan KB
 */
function calculateStorageSizeKB(notifications, settings) {
  try {
    const serialized = JSON.stringify({ notifications, settings });
    const bytes = new TextEncoder().encode(serialized).length;
    return (bytes / 1024).toFixed(1);
  } catch {
    return '0.0';
  }
}

/**
 * Menyalin teks ke papan klip dengan fallback aman untuk lingkungan sandbox/WebView
 */
async function copyTextSafe(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Lanjut ke metode fallback
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const success = document.execCommand('copy');
    document.body.removeChild(textarea);
    return success;
  } catch {
    return false;
  }
}

// ============================================================================
// KOMPONEN TEKS DAPAT DIPERLUAS (> 3 BARIS -> TOMBOL "SELENGKAPNYA")
// ============================================================================
function ExpandableMessage({ text, isDark }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const textRef = useRef(null);

  useEffect(() => {
    const checkOverflow = () => {
      const el = textRef.current;
      if (!el) return;
      if (!isExpanded) {
        setIsOverflowing(el.scrollHeight > el.clientHeight + 2);
      }
    };

    checkOverflow();
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [text, isExpanded]);

  return (
    <div>
      <p
        ref={textRef}
        className={`text-[14px] leading-[1.55] whitespace-pre-line break-words ${
          !isExpanded ? 'line-clamp-3' : ''
        } ${isDark ? 'text-[#E5E7EB]' : 'text-[#1F2937]'}`}
      >
        {text}
      </p>
      {(isOverflowing || isExpanded) && (
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#2563EB] hover:underline focus:outline-none"
        >
          <span>{isExpanded ? 'Sembunyikan' : 'Selengkapnya'}</span>
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      )}
    </div>
  );
}

// ============================================================================
// KOMPONEN KARTU NOTIFIKASI
// ============================================================================
function NotificationCard({
  item,
  isDark,
  onCopy,
  onTogglePin,
  onDelete,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyClick = async () => {
    const ok = await copyTextSafe(item.text);
    if (ok) {
      setCopied(true);
      onCopy?.(item);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const isTransaction = item.category === 'transaction';
  const isDelivery =
    isTransaction &&
    /paket|resi|kurir|j&t|jne|sicepat|anteraja|pengantaran|tiba/i.test(
      `${item.appName} ${item.title} ${item.text}`
    );

  // Tentukan ikon kategori dari lucide-react
  const CategoryIcon = isDelivery
    ? PackageCheck
    : isTransaction
    ? Wallet
    : MessageSquare;

  return (
    <article
      className={`rounded-xl border p-3.5 transition-colors ${
        isDark
          ? 'bg-[#171A21] border-[#262B36]'
          : 'bg-[#FFFFFF] border-[#E5E7EB]'
      } ${
        item.isPinned
          ? isDark
            ? 'border-l-[3px] border-l-[#2563EB]'
            : 'border-l-[3px] border-l-[#2563EB]'
          : ''
      }`}
    >
      {/* Baris Meta Atas: Ikon Kategori, Aplikasi Sumber, Status & Jam */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
              isTransaction
                ? isDark
                  ? 'bg-[#112620] border-[#1B3D33] text-[#059669]'
                  : 'bg-[#ECFDF5] border-[#D1FAE5] text-[#059669]'
                : isDark
                ? 'bg-[#1E232E] border-[#2C3342] text-[#9CA3AF]'
                : 'bg-[#F3F4F6] border-[#E5E7EB] text-[#4B5563]'
            }`}
          >
            <CategoryIcon className="w-3.5 h-3.5" strokeWidth={2} />
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`text-[12px] font-medium truncate ${
                isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
              }`}
            >
              {item.appName}
            </span>

            {isTransaction && (
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border shrink-0 ${
                  isDark
                    ? 'bg-[#112620] border-[#1B3D33] text-[#10B981]'
                    : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
                }`}
              >
                {isDelivery ? 'Paket' : 'Transaksi'}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {item.isPinned && (
            <span
              title="Disematkan"
              className="inline-flex items-center text-[#2563EB]"
            >
              <Pin className="w-3.5 h-3.5" strokeWidth={2.2} />
            </span>
          )}
          <time
            dateTime={new Date(item.timestamp).toISOString()}
            className={`text-[12px] font-medium tabular-nums ${
              isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
            }`}
          >
            {formatTimeHHMM(item.timestamp)}
          </time>
        </div>
      </div>

      {/* Judul / Nama Pengirim */}
      <h3
        className={`text-[15px] font-semibold leading-snug mb-1 ${
          isDark ? 'text-[#F3F4F6]' : 'text-[#111827]'
        }`}
      >
        {item.title}
      </h3>

      {/* Badge Khusus Jika Pesan Dihapus Pengirim */}
      {item.isDeleted && (
        <div className="mb-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
              isDark
                ? 'bg-[#281517] border-[#5C2327] text-[#F87171]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
            Dihapus pengirim • Teks asli aman
          </span>
        </div>
      )}

      {/* Isi Pesan Notifikasi */}
      <ExpandableMessage text={item.text} isDark={isDark} />

      {/* Baris Tombol Aksi Ringkas Kartu */}
      <div
        className={`mt-3 pt-2.5 border-t flex items-center justify-between gap-2 ${
          isDark ? 'border-[#262B36]' : 'border-[#F3F4F6]'
        }`}
      >
        <button
          type="button"
          onClick={handleCopyClick}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
            copied
              ? isDark
                ? 'bg-[#112620] border-[#1B3D33] text-[#10B981]'
                : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
              : isDark
              ? 'bg-[#0F1115] border-[#262B36] text-[#9CA3AF] hover:text-[#F3F4F6]'
              : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#4B5563] hover:text-[#111827]'
          }`}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Tersalin</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Salin Teks</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onTogglePin(item.id)}
            aria-label={item.isPinned ? 'Lepas sematan' : 'Sematkan ke atas'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
              item.isPinned
                ? 'bg-[#2563EB] border-[#2563EB] text-white'
                : isDark
                ? 'bg-[#0F1115] border-[#262B36] text-[#9CA3AF] hover:text-[#F3F4F6]'
                : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
            <span>{item.isPinned ? 'Disematkan' : 'Sematkan'}</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(item.id)}
            aria-label="Hapus notifikasi"
            className={`p-1.5 rounded-lg border transition-colors ${
              isDark
                ? 'bg-[#0F1115] border-[#262B36] text-[#9CA3AF] hover:text-[#F87171] hover:border-[#5C2327]'
                : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#6B7280] hover:text-[#DC2626] hover:border-[#FECACA]'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}

// ============================================================================
// KOMPONEN TAB KELOLA & PRIVASI
// ============================================================================
function ManagePrivacyTab({
  notifications,
  settings,
  isDark,
  onUpdateRetention,
  onAddIgnoreApp,
  onRemoveIgnoreApp,
  onImportNotifications,
  onClearAllHistory,
  onNotifyStatus,
}) {
  const [newIgnoreApp, setNewIgnoreApp] = useState('');
  const [confirmClearStep, setConfirmClearStep] = useState(false);
  const fileInputRef = useRef(null);

  const storageSizeKB = useMemo(
    () => calculateStorageSizeKB(notifications, settings),
    [notifications, settings]
  );

  const pinnedCount = useMemo(
    () => notifications.filter((n) => n.isPinned).length,
    [notifications]
  );

  const deletedCount = useMemo(
    () => notifications.filter((n) => n.isDeleted).length,
    [notifications]
  );

  const handleIgnoreSubmit = (e) => {
    e.preventDefault();
    const cleaned = newIgnoreApp.trim();
    if (!cleaned) return;
    onAddIgnoreApp(cleaned);
    setNewIgnoreApp('');
  };

  const handleExportJSON = () => {
    const payload = {
      app: 'ArsipNotif',
      exportedAt: new Date().toISOString(),
      version: 1,
      settings,
      notifications,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `arsipnotif-cadangan-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onNotifyStatus('Cadangan JSON berhasil diunduh ke perangkat.');
  };

  const handleImportFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(String(event.target?.result || '{}'));
        const importedList = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.notifications)
          ? parsed.notifications
          : null;

        if (!importedList) {
          onNotifyStatus('Format berkas JSON tidak valid.', 'error');
          return;
        }

        const sanitized = importedList
          .filter((item) => item && typeof item.text === 'string')
          .map((item, idx) => ({
            id: String(item.id || `imp-${Date.now()}-${idx}`),
            packageName: String(item.packageName || 'local.imported'),
            appName: String(item.appName || 'Aplikasi Tidak Diketahui'),
            category: item.category === 'transaction' ? 'transaction' : 'chat',
            title: String(item.title || 'Notifikasi'),
            text: String(item.text),
            timestamp: Number(item.timestamp) || Date.now(),
            isDeleted: Boolean(item.isDeleted),
            isPinned: Boolean(item.isPinned),
          }));

        onImportNotifications(sanitized);
        onNotifyStatus(`${sanitized.length} notifikasi berhasil diimpor.`);
      } catch {
        onNotifyStatus('Gagal membaca berkas JSON cadangan.', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const cardClass = `rounded-xl border p-4 ${
    isDark
      ? 'bg-[#171A21] border-[#262B36]'
      : 'bg-[#FFFFFF] border-[#E5E7EB]'
  }`;

  return (
    <div className="px-4 py-4 space-y-4">
      {/* 1. Ringkasan Penyimpanan Lokal */}
      <section className={cardClass}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#2563EB]" />
            <h2
              className={`text-[14px] font-semibold ${
                isDark ? 'text-[#F3F4F6]' : 'text-[#111827]'
              }`}
            >
              Ringkasan Penyimpanan Lokal
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#059669]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
            Offline
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div
            className={`rounded-lg border p-3 ${
              isDark
                ? 'bg-[#0F1115] border-[#262B36]'
                : 'bg-[#F7F7F5] border-[#E5E7EB]'
            }`}
          >
            <div
              className={`text-[11px] mb-1 ${
                isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
              }`}
            >
              Total Notifikasi
            </div>
            <div
              className={`text-[20px] font-semibold tabular-nums ${
                isDark ? 'text-[#F3F4F6]' : 'text-[#111827]'
              }`}
            >
              {notifications.length}
            </div>
          </div>

          <div
            className={`rounded-lg border p-3 ${
              isDark
                ? 'bg-[#0F1115] border-[#262B36]'
                : 'bg-[#F7F7F5] border-[#E5E7EB]'
            }`}
          >
            <div
              className={`text-[11px] mb-1 ${
                isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
              }`}
            >
              Perkiraan Ukuran Data
            </div>
            <div
              className={`text-[20px] font-semibold tabular-nums ${
                isDark ? 'text-[#F3F4F6]' : 'text-[#111827]'
              }`}
            >
              {storageSizeKB} <span className="text-[12px] font-normal">KB</span>
            </div>
          </div>
        </div>

        <div
          className={`mt-2.5 pt-2.5 border-t flex items-center justify-between text-[12px] ${
            isDark
              ? 'border-[#262B36] text-[#9CA3AF]'
              : 'border-[#F3F4F6] text-[#6B7280]'
          }`}
        >
          <span>
            Disematkan:{' '}
            <strong
              className={`tabular-nums font-medium ${
                isDark ? 'text-[#F3F4F6]' : 'text-[#111827]'
              }`}
            >
              {pinnedCount}
            </strong>
          </span>
          <span>
            Dihapus Pengirim:{' '}
            <strong
              className={`tabular-nums font-medium ${
                isDark ? 'text-[#F3F4F6]' : 'text-[#111827]'
              }`}
            >
              {deletedCount}
            </strong>
          </span>
        </div>
      </section>

      {/* 2. Pembersihan Otomatis (Retensi) */}
      <section className={cardClass}>
        <div className="flex items-center gap-2 mb-1.5">
          <Clock className="w-4 h-4 text-[#2563EB]" />
          <h2
            className={`text-[14px] font-semibold ${
              isDark ? 'text-[#F3F4F6]' : 'text-[#111827]'
            }`}
          >
            Pembersihan Otomatis
          </h2>
        </div>
        <p
          className={`text-[12px] leading-relaxed mb-3 ${
            isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
          }`}
        >
          Pilih durasi simpan riwayat notifikasi. Item yang disematkan tidak ikut
          terhapus otomatis.
        </p>

        <div className="grid grid-cols-3 gap-2">
          {[
            { value: '7', label: '7 Hari' },
            { value: '30', label: '30 Hari' },
            { value: 'forever', label: 'Selamanya' },
          ].map((option) => {
            const active = settings.retention === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onUpdateRetention(option.value)}
                className={`py-2 px-2.5 rounded-lg border text-[12px] font-medium transition-colors ${
                  active
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : isDark
                    ? 'bg-[#0F1115] border-[#262B36] text-[#9CA3AF] hover:text-[#F3F4F6]'
                    : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#374151] hover:text-[#111827]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Daftar Abaikan Aplikasi (Ignore List) */}
      <section className={cardClass}>
        <div className="flex items-center gap-2 mb-1.5">
          <EyeOff className="w-4 h-4 text-[#2563EB]" />
          <h2
            className={`text-[14px] font-semibold ${
              isDark ? 'text-[#F3F4F6]' : 'text-[#111827]'
            }`}
          >
            Daftar Abaikan Aplikasi
          </h2>
        </div>
        <p
          className={`text-[12px] leading-relaxed mb-3 ${
            isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
          }`}
        >
          Notifikasi dari aplikasi di bawah ini akan dilewati dan tidak dicatat
          ke arsip lokal.
        </p>

        <form onSubmit={handleIgnoreSubmit} className="flex gap-2 mb-3">
          <input
            type="text"
            value={newIgnoreApp}
            onChange={(e) => setNewIgnoreApp(e.target.value)}
            placeholder="Tambah nama aplikasi..."
            className={`flex-1 rounded-lg border px-3 py-2 text-[13px] focus:outline-none focus:border-[#2563EB] ${
              isDark
                ? 'bg-[#0F1115] border-[#262B36] text-[#F3F4F6] placeholder-[#6B7280]'
                : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#111827] placeholder-[#9CA3AF]'
            }`}
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium px-3 py-2 shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </form>

        {settings.ignoreList.length === 0 ? (
          <p
            className={`text-[12px] italic ${
              isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
            }`}
          >
            Belum ada aplikasi yang diabaikan.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {settings.ignoreList.map((app) => (
              <span
                key={app}
                className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-md border text-[12px] ${
                  isDark
                    ? 'bg-[#0F1115] border-[#262B36] text-[#E5E7EB]'
                    : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#1F2937]'
                }`}
              >
                <span>{app}</span>
                <button
                  type="button"
                  onClick={() => onRemoveIgnoreApp(app)}
                  aria-label={`Hapus ${app} dari daftar abaikan`}
                  className={`p-0.5 rounded hover:text-[#DC2626] ${
                    isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 4. Cadangan Offline (Ekspor & Impor JSON) */}
      <section className={cardClass}>
        <h2
          className={`text-[14px] font-semibold mb-1.5 ${
            isDark ? 'text-[#F3F4F6]' : 'text-[#111827]'
          }`}
        >
          Cadangan & Pemulihan Offline
        </h2>
        <p
          className={`text-[12px] leading-relaxed mb-3 ${
            isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
          }`}
        >
          Seluruh arsip hanya tersimpan di perangkat ini. Unduh cadangan JSON
          secara berkala untuk penyimpanan mandiri.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportJSON}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-[12px] font-medium transition-colors ${
              isDark
                ? 'bg-[#0F1115] border-[#262B36] text-[#F3F4F6] hover:border-[#2563EB]'
                : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#111827] hover:border-[#2563EB]'
            }`}
          >
            <Download className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Ekspor JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-[12px] font-medium transition-colors ${
              isDark
                ? 'bg-[#0F1115] border-[#262B36] text-[#F3F4F6] hover:border-[#2563EB]'
                : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#111827] hover:border-[#2563EB]'
            }`}
          >
            <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Impor JSON</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFileChange}
            className="hidden"
          />
        </div>
      </section>

      {/* 5. Kosongkan Semua Riwayat (Konfirmasi Ganda Tanpa window.confirm) */}
      <section
        className={`rounded-xl border p-4 ${
          isDark
            ? 'bg-[#171A21] border-[#3B2326]'
            : 'bg-[#FFFFFF] border-[#FECACA]'
        }`}
      >
        <div className="flex items-center gap-2 mb-1.5">
          <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
          <h2
            className={`text-[14px] font-semibold ${
              isDark ? 'text-[#F3F4F6]' : 'text-[#111827]'
            }`}
          >
            Hapus Seluruh Data Lokal
          </h2>
        </div>
        <p
          className={`text-[12px] leading-relaxed mb-3 ${
            isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
          }`}
        >
          Menghapus seluruh catatan notifikasi (termasuk yang disematkan) dari
          penyimpanan lokal peramban secara permanen.
        </p>

        {!confirmClearStep ? (
          <button
            type="button"
            onClick={() => setConfirmClearStep(true)}
            disabled={notifications.length === 0}
            className={`w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-[12px] font-medium transition-colors ${
              notifications.length === 0
                ? 'opacity-50 cursor-not-allowed border-[#E5E7EB] text-[#9CA3AF]'
                : isDark
                ? 'bg-[#281517] border-[#5C2327] text-[#F87171] hover:bg-[#361B1E]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626] hover:bg-[#FEE2E2]'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Kosongkan Semua Riwayat</span>
          </button>
        ) : (
          <div
            className={`rounded-lg border p-3 ${
              isDark
                ? 'bg-[#281517] border-[#5C2327]'
                : 'bg-[#FEF2F2] border-[#FECACA]'
            }`}
          >
            <p
              className={`text-[12px] font-medium mb-2.5 ${
                isDark ? 'text-[#FCA5A5]' : 'text-[#991B1B]'
              }`}
            >
              Konfirmasi kedua: Tindakan ini tidak dapat dibatalkan. Lanjutkan
              menghapus {notifications.length} item?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearStep(false)}
                className={`py-2 px-3 rounded-lg border text-[12px] font-medium ${
                  isDark
                    ? 'bg-[#171A21] border-[#262B36] text-[#F3F4F6]'
                    : 'bg-[#FFFFFF] border-[#E5E7EB] text-[#374151]'
                }`}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllHistory();
                  setConfirmClearStep(false);
                }}
                className="py-2 px-3 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[12px] font-medium"
              >
                Ya, Hapus Semua
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

// ============================================================================
// KOMPONEN UTAMA APLIKASI: ARSIPNOTIF
// ============================================================================
export default function App() {
  // Tema: Terang (default) atau Gelap
  const [isDark, setIsDark] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.THEME) === 'dark';
    } catch {
      return false;
    }
  });

  // Pengaturan lokal (retensi & daftar abaikan)
  const [settings, setSettings] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          retention: parsed.retention || DEFAULT_SETTINGS.retention,
          ignoreList: Array.isArray(parsed.ignoreList)
            ? parsed.ignoreList
            : DEFAULT_SETTINGS.ignoreList,
        };
      }
    } catch {
      // Gunakan default
    }
    return DEFAULT_SETTINGS;
  });

  // Daftar notifikasi tersimpan di localStorage
  const [notifications, setNotifications] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {
      // Fallback kosong
    }
    return [];
  });

  // Navigasi & Filter UI
  const [activeTab, setActiveTab] = useState('archive'); // 'archive' | 'manage'
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [statusBanner, setStatusBanner] = useState(null); // { text, type }

  // Simpan referensi terbaru settings agar jembatan window selalu sinkron
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Sinkronisasi tema ke localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
    } catch {
      // Abaikan jika storage penuh
    }
  }, [isDark]);

  // Sinkronisasi pengaturan ke localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // Abaikan
    }
  }, [settings]);

  // Sinkronisasi daftar notifikasi ke localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.NOTIFICATIONS,
        JSON.stringify(notifications)
      );
    } catch {
      // Abaikan
    }
  }, [notifications]);

  // Menampilkan pemberitahuan status singkat di dalam antarmuka
  const showStatus = useCallback((text, type = 'info') => {
    setStatusBanner({ text, type });
  }, []);

  useEffect(() => {
    if (!statusBanner) return;
    const timer = setTimeout(() => setStatusBanner(null), 2600);
    return () => clearTimeout(timer);
  }, [statusBanner]);

  // ==========================================================================
  // PENDAFTARAN JEMBATAN ANDROID NATIVE PADA OBJEK GLOBAL WINDOW
  // ==========================================================================
  useEffect(() => {
    /**
     * Menerima notifikasi baru dari Android NotificationListenerService
     * Format data: { id, packageName, appName, category, title, text, timestamp, isDeleted }
     */
    window.onNativeNotification = (data) => {
      if (!data || typeof data !== 'object') return false;

      const currentSettings = settingsRef.current;
      const incomingApp = String(data.appName || 'Aplikasi').trim();

      // Cek apakah aplikasi masuk dalam Daftar Abaikan (Ignore List)
      const isIgnored = currentSettings.ignoreList.some(
        (ignored) => ignored.trim().toLowerCase() === incomingApp.toLowerCase()
      );

      if (isIgnored) {
        showStatus(`Diabaikan sesuai filter aplikasi: ${incomingApp}`);
        return false;
      }

      const rawCategory = String(data.category || 'chat').toLowerCase();
      const normalizedCategory =
        rawCategory === 'transaction' ||
        rawCategory === 'transaksi' ||
        rawCategory === 'paket' ||
        rawCategory === 'delivery'
          ? 'transaction'
          : 'chat';

      const normalizedItem = {
        id: String(
          data.id ||
            `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        ),
        packageName: String(data.packageName || 'android.notification'),
        appName: incomingApp,
        category: normalizedCategory,
        title: String(data.title || incomingApp),
        text: String(data.text || ''),
        timestamp:
          typeof data.timestamp === 'number'
            ? data.timestamp
            : Date.parse(data.timestamp) || Date.now(),
        isDeleted: Boolean(data.isDeleted),
        isPinned: Boolean(data.isPinned),
      };

      setNotifications((prev) => {
        const existsIndex = prev.findIndex((n) => n.id === normalizedItem.id);
        let updated;
        if (existsIndex >= 0) {
          updated = [...prev];
          updated[existsIndex] = {
            ...updated[existsIndex],
            ...normalizedItem,
            // Pertahankan teks asli jika update menandai pesan dihapus dengan teks kosong
            text: normalizedItem.text || updated[existsIndex].text,
          };
        } else {
          updated = [normalizedItem, ...prev];
        }

        // Urutkan terbaru ke terlama & terapkan retensi otomatis
        updated.sort((a, b) => b.timestamp - a.timestamp);
        return applyRetentionPolicy(updated, currentSettings.retention);
      });

      showStatus(`Tersimpan dari ${incomingApp}`);
      return true;
    };

    /**
     * Menandai notifikasi telah ditarik/dihapus pengirim sambil menjaga teks aslinya
     */
    window.markNotificationDeleted = (id) => {
      if (!id) return false;
      const targetId = String(id);
      let found = false;

      setNotifications((prev) =>
        prev.map((item) => {
          if (item.id === targetId) {
            found = true;
            return { ...item, isDeleted: true };
          }
          return item;
        })
      );

      if (found) {
        showStatus('Pesan ditandai dihapus pengirim. Teks asli tetap aman.');
      }
      return found;
    };

    return () => {
      delete window.onNativeNotification;
      delete window.markNotificationDeleted;
    };
  }, [showStatus]);

  // ==========================================================================
  // HANDLER AKSI PENGGUNA
  // ==========================================================================
  const handleTogglePin = (id) => {
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isPinned: !item.isPinned } : item
      )
    );
  };

  const handleDeleteSingle = (id) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
    showStatus('Satu notifikasi dihapus dari arsip.');
  };

  const handleUpdateRetention = (newRetention) => {
    setSettings((prev) => ({ ...prev, retention: newRetention }));
    setNotifications((prev) => applyRetentionPolicy(prev, newRetention));
    showStatus('Aturan pembersihan otomatis diperbarui.');
  };

  const handleAddIgnoreApp = (appName) => {
    setSettings((prev) => {
      const exists = prev.ignoreList.some(
        (item) => item.toLowerCase() === appName.toLowerCase()
      );
      if (exists) return prev;
      return { ...prev, ignoreList: [...prev.ignoreList, appName] };
    });
    showStatus(`"${appName}" ditambahkan ke daftar abaikan.`);
  };

  const handleRemoveIgnoreApp = (appName) => {
    setSettings((prev) => ({
      ...prev,
      ignoreList: prev.ignoreList.filter((item) => item !== appName),
    }));
  };

  const handleImportNotifications = (importedList) => {
    setNotifications((prev) => {
      const map = new Map();
      prev.forEach((item) => map.set(item.id, item));
      importedList.forEach((item) => map.set(item.id, item));
      const merged = Array.from(map.values()).sort(
        (a, b) => b.timestamp - a.timestamp
      );
      return applyRetentionPolicy(merged, settings.retention);
    });
  };

  const handleClearAllHistory = () => {
    setNotifications([]);
    showStatus('Seluruh riwayat notifikasi telah dikosongkan.');
  };

  // ==========================================================================
  // PENYARINGAN & PENGELOMPOKAN KRONOLOGIS DAFTAR NOTIFIKASI
  // ==========================================================================
  const filterCounts = useMemo(() => {
    return {
      all: notifications.length,
      chat: notifications.filter((n) => n.category === 'chat').length,
      transaction: notifications.filter((n) => n.category === 'transaction')
        .length,
      deleted: notifications.filter((n) => n.isDeleted).length,
      pinned: notifications.filter((n) => n.isPinned).length,
    };
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return notifications.filter((item) => {
      if (activeFilter === 'chat' && item.category !== 'chat') return false;
      if (activeFilter === 'transaction' && item.category !== 'transaction')
        return false;
      if (activeFilter === 'deleted' && !item.isDeleted) return false;
      if (activeFilter === 'pinned' && !item.isPinned) return false;

      if (!query) return true;

      return (
        item.text.toLowerCase().includes(query) ||
        item.title.toLowerCase().includes(query) ||
        item.appName.toLowerCase().includes(query)
      );
    });
  }, [notifications, activeFilter, searchQuery]);

  // Pisahkan item yang disematkan ke atas (kecuali saat sedang di tab filter 'pinned' sendiri)
  const { pinnedTopItems, groupedChronological } = useMemo(() => {
    const sorted = [...filteredNotifications].sort(
      (a, b) => b.timestamp - a.timestamp
    );

    const pinned =
      activeFilter === 'pinned' ? [] : sorted.filter((item) => item.isPinned);
    const regular =
      activeFilter === 'pinned' ? sorted : sorted.filter((item) => !item.isPinned);

    const groups = [];
    const groupMap = new Map();

    regular.forEach((item) => {
      const label = getDateGroupLabel(item.timestamp);
      if (!groupMap.has(label)) {
        const groupObj = { label, items: [] };
        groupMap.set(label, groupObj);
        groups.push(groupObj);
      }
      groupMap.get(label).items.push(item);
    });

    return { pinnedTopItems: pinned, groupedChronological: groups };
  }, [filteredNotifications, activeFilter]);

  // ==========================================================================
  // RENDER ANTARMUKA MOBILE-FIRST (MAX-W-MD TERPUSAT)
  // ==========================================================================
  return (
    <div
      className={`min-h-screen w-full transition-colors ${
        isDark ? 'bg-[#0F1115] text-[#F3F4F6]' : 'bg-[#F7F7F5] text-[#111827]'
      }`}
    >
      {/* Gaya utilitas untuk menyembunyikan scrollbar horizontal pada chip filter */}
      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      {/* Kontainer Utama Terpusat max-w-md (optimal 360px - 430px) */}
      <div
        className={`mx-auto w-full max-w-md min-h-screen flex flex-col border-x ${
          isDark
            ? 'bg-[#0F1115] border-[#262B36]'
            : 'bg-[#F7F7F5] border-[#E5E7EB]'
        }`}
      >
        {/* ==================================================================
            HEADER RINGKAS & KONTROL UTAMA
           ================================================================== */}
        <header
          className={`sticky top-0 z-20 border-b px-4 pt-3.5 pb-3 ${
            isDark
              ? 'bg-[#171A21] border-[#262B36]'
              : 'bg-[#FFFFFF] border-[#E5E7EB]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-[#0F1115] border-[#262B36] text-[#2563EB]'
                    : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#2563EB]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" strokeWidth={2.2} />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-[16px] font-semibold tracking-tight truncate">
                    ArsipNotif
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${
                      isDark
                        ? 'bg-[#112620] border-[#1B3D33] text-[#10B981]'
                        : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
                    100% Lokal
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                aria-label={
                  isDark ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'
                }
                className={`p-2 rounded-lg border transition-colors ${
                  isDark
                    ? 'bg-[#0F1115] border-[#262B36] text-[#9CA3AF] hover:text-[#F3F4F6]'
                    : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {isDark ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Pencarian Instan & Filter Cepat (Hanya tampil di Tab Arsip) */}
          {activeTab === 'archive' && (
            <div className="mt-3 space-y-2.5">
              {/* Kolom Pencarian Instan */}
              <div className="relative">
                <Search
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                    isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
                  }`}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari pesan, pengirim, atau aplikasi..."
                  className={`w-full rounded-lg border pl-9 pr-8 py-2 text-[13px] transition-colors focus:outline-none focus:border-[#2563EB] ${
                    isDark
                      ? 'bg-[#0F1115] border-[#262B36] text-[#F3F4F6] placeholder-[#6B7280]'
                      : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#111827] placeholder-[#9CA3AF]'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus kata kunci pencarian"
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded ${
                      isDark
                        ? 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Baris Chip Filter Horizontal */}
              <div
                role="tablist"
                aria-label="Filter kategori notifikasi"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
              >
                {FILTER_CHIPS.map((chip) => {
                  const isSelected = activeFilter === chip.id;
                  const count = filterCounts[chip.id] ?? 0;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveFilter(chip.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium border whitespace-nowrap shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : isDark
                          ? 'bg-[#0F1115] border-[#262B36] text-[#9CA3AF] hover:text-[#F3F4F6]'
                          : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#4B5563] hover:text-[#111827]'
                      }`}
                    >
                      <span>{chip.label}</span>
                      <span
                        className={`text-[11px] tabular-nums ${
                          isSelected
                            ? 'text-white/90'
                            : isDark
                            ? 'text-[#6B7280]'
                            : 'text-[#9CA3AF]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </header>

        {/* ==================================================================
            BANNER UMPAN BALIK STATUS SINGKAT
           ================================================================== */}
        {statusBanner && (
          <div
            role="status"
            className={`px-4 py-2 border-b flex items-center justify-between gap-2 text-[12px] ${
              statusBanner.type === 'error'
                ? isDark
                  ? 'bg-[#281517] border-[#5C2327] text-[#F87171]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                : isDark
                ? 'bg-[#171A21] border-[#262B36] text-[#E5E7EB]'
                : 'bg-[#FFFFFF] border-[#E5E7EB] text-[#111827]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
              <span className="truncate">{statusBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-[#9CA3AF] hover:text-[#6B7280] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* ==================================================================
            KONTEN UTAMA (TAB ARSIP ATAU TAB KELOLA & PRIVASI)
           ================================================================== */}
        <main className="flex-1 pb-20">
          {activeTab === 'archive' ? (
            <div className="px-4 py-4">
              {filteredNotifications.length === 0 ? (
                /* Keadaan Kosong (Empty State) Bersih & Fungsional */
                <div
                  className={`rounded-xl border px-5 py-10 text-center ${
                    isDark
                      ? 'bg-[#171A21] border-[#262B36]'
                      : 'bg-[#FFFFFF] border-[#E5E7EB]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl border mx-auto mb-3 flex items-center justify-center ${
                      isDark
                        ? 'bg-[#0F1115] border-[#262B36] text-[#9CA3AF]'
                        : 'bg-[#F7F7F5] border-[#E5E7EB] text-[#6B7280]'
                    }`}
                  >
                    <Inbox className="w-5 h-5" />
                  </div>
                  <h2 className="text-[14px] font-semibold mb-1">
                    {searchQuery || activeFilter !== 'all'
                      ? 'Tidak ada notifikasi yang cocok'
                      : 'Belum ada arsip notifikasi'}
                  </h2>
                  <p
                    className={`text-[12px] leading-relaxed max-w-xs mx-auto ${
                      searchQuery || activeFilter !== 'all' ? 'mb-4' : ''
                    } ${isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'}`}
                  >
                    {searchQuery || activeFilter !== 'all'
                      ? 'Coba ubah kata kunci pencarian atau pilih filter kategori lainnya.'
                      : 'Notifikasi masuk dari perangkat akan tercatat otomatis di sini secara lokal.'}
                  </p>
                  {(searchQuery || activeFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setActiveFilter('all');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-[12px] font-medium"
                    >
                      Atur Ulang Filter
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Bagian Disematkan di Atas */}
                  {pinnedTopItems.length > 0 && (
                    <section aria-label="Notifikasi Disematkan">
                      <div className="flex items-center justify-between mb-2">
                        <h2
                          className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                            isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
                          }`}
                        >
                          <Pin className="w-3 h-3 text-[#2563EB]" />
                          <span>Disematkan</span>
                        </h2>
                        <span
                          className={`text-[11px] tabular-nums ${
                            isDark ? 'text-[#6B7280]' : 'text-[#9CA3AF]'
                          }`}
                        >
                          {pinnedTopItems.length}
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {pinnedTopItems.map((item) => (
                          <NotificationCard
                            key={item.id}
                            item={item}
                            isDark={isDark}
                            onTogglePin={handleTogglePin}
                            onDelete={handleDeleteSingle}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Kelompok Kronologis Berdasarkan Tanggal */}
                  {groupedChronological.map((group) => (
                    <section key={group.label} aria-label={group.label}>
                      <div className="flex items-center justify-between mb-2">
                        <h2
                          className={`text-[11px] font-semibold uppercase tracking-wider ${
                            isDark ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
                          }`}
                        >
                          {group.label}
                        </h2>
                        <span
                          className={`text-[11px] tabular-nums ${
                            isDark ? 'text-[#6B7280]' : 'text-[#9CA3AF]'
                          }`}
                        >
                          {group.items.length}
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {group.items.map((item) => (
                          <NotificationCard
                            key={item.id}
                            item={item}
                            isDark={isDark}
                            onTogglePin={handleTogglePin}
                            onDelete={handleDeleteSingle}
                          />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <ManagePrivacyTab
              notifications={notifications}
              settings={settings}
              isDark={isDark}
              onUpdateRetention={handleUpdateRetention}
              onAddIgnoreApp={handleAddIgnoreApp}
              onRemoveIgnoreApp={handleRemoveIgnoreApp}
              onImportNotifications={handleImportNotifications}
              onClearAllHistory={handleClearAllHistory}
              onNotifyStatus={showStatus}
            />
          )}
        </main>

        {/* ==================================================================
            NAVIGASI BAWAH SEDERHANA (2 TAB: ARSIP & KELOLA & PRIVASI)
           ================================================================== */}
        <nav
          aria-label="Navigasi utama"
          className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-20 border-t px-4 py-2 ${
            isDark
              ? 'bg-[#171A21] border-[#262B36]'
              : 'bg-[#FFFFFF] border-[#E5E7EB]'
          }`}
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('archive')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                activeTab === 'archive'
                  ? isDark
                    ? 'bg-[#1E2638] text-[#60A5FA]'
                    : 'bg-[#EFF6FF] text-[#2563EB]'
                  : isDark
                  ? 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              <Inbox className="w-4 h-4" />
              <span>Arsip</span>
              <span
                className={`text-[11px] tabular-nums px-1.5 py-0.2 rounded ${
                  activeTab === 'archive'
                    ? isDark
                      ? 'bg-[#2563EB]/20 text-[#93C5FD]'
                      : 'bg-[#DBEAFE] text-[#1D4ED8]'
                    : isDark
                    ? 'bg-[#0F1115] text-[#6B7280]'
                    : 'bg-[#F3F4F6] text-[#6B7280]'
                }`}
              >
                {notifications.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('manage')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                activeTab === 'manage'
                  ? isDark
                    ? 'bg-[#1E2638] text-[#60A5FA]'
                    : 'bg-[#EFF6FF] text-[#2563EB]'
                  : isDark
                  ? 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Kelola & Privasi</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
```
