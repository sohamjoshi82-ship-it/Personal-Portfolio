import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileJson,
  Upload,
  X,
} from 'lucide-react';

interface ShareBackupModalProps {
  open: boolean;
  onClose: () => void;
  shareUrl: string;
  candidateName: string;
  candidateHeadline: string;
  pinnedCount: number;
  visitorMode: boolean;
  onEnterVisitorPreview: () => void;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => void;
  backupMessage?: string | null;
}

export const ShareBackupModal: React.FC<ShareBackupModalProps> = ({
  open,
  onClose,
  shareUrl,
  candidateName,
  candidateHeadline,
  pinnedCount,
  visitorMode,
  onEnterVisitorPreview,
  onExportBackup,
  onImportBackupFile,
  backupMessage,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !shareUrl) return;
    let cancelled = false;
    setQrError(null);
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrError('Could not render QR code for this URL.');
      });
    return () => {
      cancelled = true;
    };
  }, [open, shareUrl]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.history.replaceState(null, '', shareUrl);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    const slug = candidateName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'portfolio';
    link.href = qrDataUrl;
    link.download = `${slug}-3d-portfolio-qr.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onImportBackupFile(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share QR card and JSON backup"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 p-4"
    >
      <div className="w-full max-w-[440px] rounded-xl border border-slate-300/90 bg-[#f6f3ee] p-5 shadow-2xl dark:border-slate-700/85 dark:bg-[#0e1522]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#b47c38] dark:text-[#e09a48]">
              Share &amp; Portability
            </p>
            <h2 className="font-display mt-0.5 text-lg font-semibold text-zinc-950 dark:text-white">
              Recruiter QR Card
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-200 hover:text-zinc-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Printable/Scannable QR Card */}
        <div className="mt-4 flex flex-col items-center rounded-xl border border-zinc-200 bg-white p-4 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code linking to ${candidateName}'s 3D portfolio`}
              className="h-44 w-44 rounded-lg border border-zinc-200 bg-white p-1"
            />
          ) : qrError ? (
            <div className="flex h-44 w-44 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
              {qrError}
            </div>
          ) : (
            <div className="flex h-44 w-44 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
              Generating QR...
            </div>
          )}

          <p className="font-display mt-3 text-sm font-semibold text-zinc-950 dark:text-white">
            {candidateName}
          </p>
          {candidateHeadline && (
            <p className="mt-0.5 max-w-[300px] truncate text-xs text-zinc-600 dark:text-slate-400">
              {candidateHeadline}
            </p>
          )}
          <p className="font-mono-tabular mt-1 text-[10px] text-zinc-500 dark:text-slate-500">
            Locked visitor mode
            {pinnedCount > 0 ? ` · ${pinnedCount} pinned repo${pinnedCount === 1 ? '' : 's'}` : ''}
          </p>
        </div>

        {/* URL readout + quick actions */}
        <div className="mt-3 flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label="Shareable portfolio URL"
            className="font-mono-tabular min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] text-zinc-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          />
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 dark:bg-[#e09a48] dark:text-[#0d1117] dark:hover:bg-[#ebb16a]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadQr}
            disabled={!qrDataUrl}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download QR PNG</span>
          </button>
          {!visitorMode && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEnterVisitorPreview();
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Preview Visitor View</span>
            </button>
          )}
        </div>

        {/* Backup & Restore section */}
        {!visitorMode && (
          <div className="mt-4 border-t border-zinc-200/80 pt-3 dark:border-slate-800">
            <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-zinc-500 dark:text-slate-400">
              Full Portfolio Backup (JSON)
            </p>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export Backup</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Import Backup</span>
              </button>
            </div>
            {backupMessage && (
              <p className="mt-2 text-xs text-zinc-600 dark:text-slate-300">{backupMessage}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
