'use client';

import React, { useEffect, useState } from 'react';
import {
  Cloud,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Copy,
  RefreshCw,
  Unplug,
  Loader2,
  Plus,
} from 'lucide-react';
import type { ProviderStatusInfo, ParsedCloudLink } from '@/lib/cloud/providers';
import type { PublicSourceConnection } from '@/types/reel-gen';

interface ProviderWithRedirect extends ProviderStatusInfo {
  redirectUri?: string | null;
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-4 w-4">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function CloudDrivesPage() {
  const [providers, setProviders] = useState<ProviderWithRedirect[]>([]);
  const [connections, setConnections] = useState<PublicSourceConnection[]>([]);
  const [session, setSession] = useState<{ email: string } | null>(null);
  const [driveFiles, setDriveFiles] = useState<
    Array<{ id: string; name: string; mimeType: string; size: number | null; modifiedTime: string | null; webViewLink: string | null }>
  >([]);
  const [driveAccount, setDriveAccount] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveLoading, setDriveLoading] = useState(false);
  const [linksInput, setLinksInput] = useState('');
  const [validationResult, setValidationResult] = useState<{
    valid: ParsedCloudLink[];
    invalid: ParsedCloudLink[];
  } | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [connectSuccess, setConnectSuccess] = useState<string | null>(null);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [driveFolderLink, setDriveFolderLink] = useState('');
  const [importingFolder, setImportingFolder] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importErr, setImportErr] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState<string | null>(null);

  const loadState = () => {
    fetch('/api/state')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.providers)) setProviders(d.providers);
        if (Array.isArray(d.connections)) setConnections(d.connections);
      })
      .catch(() => {});
  };

  const loadDrive = async () => {
    setDriveLoading(true);
    setDriveError(null);
    try {
      const res = await fetch('/api/cloud/google/files?limit=12');
      const data = await res.json();
      if (!res.ok) {
        setDriveError(data.error || 'Could not read your Drive.');
        setDriveFiles([]);
        return;
      }
      setDriveAccount(data.account || null);
      setDriveFiles(Array.isArray(data.files) ? data.files : []);
    } catch (err: any) {
      setDriveError(err?.message || 'Could not read your Drive.');
    } finally {
      setDriveLoading(false);
    }
  };

  useEffect(() => {
    loadState();
    fetch('/api/auth/session')
      .then((r) => r.json())
      .then((d) => {
        if (d.authenticated && d.user) setSession(d.user);
      })
      .catch(() => {});
    try {
      const params = new URLSearchParams(window.location.search);
      const connected = params.get('connected');
      const account = params.get('account');
      const err = params.get('error');
      if (connected) {
        setConnectSuccess(
          `Connected ${connected.replace('_', ' ')}${account ? ` as ${account}` : ''}.`
        );
      }
      if (err) {
        setConnectError(err);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleValidate = async () => {
    const res = await fetch('/api/cloud/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ links: linksInput }),
    });
    const data = await res.json();
    setValidationResult({ valid: data.valid || [], invalid: data.invalid || [] });
  };

  const handleAddFromDrive = async () => {
    setImportErr(null);
    setImportMsg(null);
    setImportingFolder(true);
    try {
      const res = await fetch('/api/media/import-drive', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ folderUrl: driveFolderLink.trim() }),
      });
      const data = (await res.json()) as { error?: string; added?: number; skipped?: number };
      if (!res.ok) {
        setImportErr(data.error || 'Could not add files from this drive.');
        return;
      }
      setImportMsg(
        `Added ${data.added ?? 0} file(s) to your footage${data.skipped ? `, ${data.skipped} already added` : ''}. They are on the Create page.`
      );
    } catch {
      setImportErr('Could not reach Drive. Try again.');
    } finally {
      setImportingFolder(false);
    }
  };

  const handleConnect = async (providerId: string) => {
    setConnectError(null);
    setConnectSuccess(null);
    setConnectingId(providerId);
    try {
      const res = await fetch('/api/cloud/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId }),
      });
      const data = await res.json();
      if (res.ok && data.authorizeUrl) {
        window.location.href = data.authorizeUrl;
        return;
      }
      if (res.ok && data.connected) {
        setConnectSuccess(`Connected ${providerId.replace('_', ' ')} successfully.`);
        loadState();
        return;
      }
      setConnectError(data.error || 'OAuth setup is required before connecting.');
    } catch (err: any) {
      setConnectError(err?.message || 'Could not start platform sign-in.');
    } finally {
      setConnectingId(null);
    }
  };

  const handleDisconnect = async (connectionId: string, providerName: string) => {
    setConnectError(null);
    setConnectSuccess(null);
    const res = await fetch('/api/cloud/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId }),
    });
    if (res.ok) {
      setConnectSuccess(`Disconnected ${providerName}.`);
      loadState();
    } else {
      const d = await res.json().catch(() => ({}));
      setConnectError(d.error || 'Failed to disconnect drive.');
    }
  };

  const copyRedirectUri = async (uri: string) => {
    try {
      await navigator.clipboard.writeText(uri);
      setCopiedUri(uri);
      setTimeout(() => setCopiedUri(null), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cloud Drives</h1>
        <p className="mt-1 text-sm text-[#A6AFC0]">
          Sign in with your cloud storage platforms to link drives and import complete folders via official OAuth 2.0 + PKCE.
        </p>
      </div>

      {!session && (
        <div className="rounded-2xl border border-[#9A83FF]/40 bg-[#1D1A2E] p-5 space-y-3">
          <h2 className="text-sm font-semibold">Sign in with Google to connect your Drive</h2>
          <p className="text-xs text-[#C7CDD9]">
            One click signs you in and links Google Drive, so Reel Gen can read the folders you already keep your footage in.
            Nothing is copied or uploaded until you start a project.
          </p>
          <a
            href="/api/auth/google/start?next=/drives"
            style={{ color: '#1F2430' }}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold hover:bg-[#F1F1F4]"
          >
            <GoogleMark />
            Continue with Google
          </a>
        </div>
      )}

      {connectSuccess && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{connectSuccess}</span>
        </div>
      )}

      {connectError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
          <span>{connectError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {providers.map((p) => {
          const activeConn = connections.find((c) => c.provider === p.id && c.status === 'connected');
          const isBusy = connectingId === p.id;

          return (
            <div
              key={p.id}
              className="rounded-2xl border border-[#303441] bg-[#171A23] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Cloud className="h-4 w-4 text-[#9A83FF]" />
                    {p.name}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      activeConn
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : p.configured
                          ? 'bg-[#2E284B] text-[#E3DCFF] border border-[#9A83FF]/40'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {activeConn ? 'Connected' : p.configured ? 'OAuth Ready' : 'Setup Required'}
                  </span>
                </div>

                {activeConn ? (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-100 space-y-0.5">
                    <p className="font-semibold truncate">
                      {activeConn.accountEmail || activeConn.accountLabel || 'Authorized account'}
                    </p>
                    <p className="text-[10px] text-emerald-200/80">
                      Encrypted OAuth tokens active · Updated {new Date(activeConn.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#A6AFC0]">
                    {p.configured
                      ? `${p.name} sign-in is configured. Use the Google button above or the button below to connect.`
                      : p.setupInstruction}
                  </p>
                )}

                <div className="flex flex-wrap gap-1 pt-0.5">
                  {p.supportedCapabilities.map((cap) => (
                    <span key={cap} className="rounded bg-[#222633] px-2 py-0.5 text-[10px] text-[#C7CDD9]">
                      {cap}
                    </span>
                  ))}
                </div>

                {p.redirectUri && !activeConn && (
                  <div className="rounded-lg border border-[#303441] bg-[#0E1118] p-2 space-y-1">
                    <div className="flex items-center justify-between gap-1 text-[10px] text-[#A6AFC0]">
                      <span>OAuth Redirect URI</span>
                      <button
                        type="button"
                        onClick={() => copyRedirectUri(p.redirectUri!)}
                        className="inline-flex items-center gap-1 text-[#C7BAFF] hover:underline"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedUri === p.redirectUri ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <code className="block truncate text-[10px] text-[#D7CDFF]">{p.redirectUri}</code>
                  </div>
                )}
              </div>

              {activeConn && p.id === 'google_drive' && (
                <div className="rounded-xl border border-[#9A83FF]/40 bg-[#1B1F2A] p-3 space-y-2">
                  <p className="text-xs font-semibold text-[#E6E1FF]">Add footage from this drive</p>
                  <input
                    value={driveFolderLink}
                    onChange={(e) => setDriveFolderLink(e.target.value)}
                    placeholder="Paste a Drive folder link, or leave blank for My Drive"
                    className="w-full rounded-lg border border-[#3B4052] bg-[#0B0D12] px-2.5 py-1.5 text-[11px] text-[#F5F5F8] placeholder:text-[#6E778C] focus:border-[#9A83FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={importingFolder}
                    onClick={() => void handleAddFromDrive()}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9A83FF] hover:bg-[#AE9BFF] disabled:opacity-50 py-2 text-xs font-bold text-[#0F0B20]"
                  >
                    {importingFolder ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                    {importingFolder ? 'Adding files…' : 'Add files from this folder'}
                  </button>
                  {importMsg && (
                    <p className="text-[11px] text-emerald-300 flex items-start gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{importMsg}</span>
                    </p>
                  )}
                  {importErr && (
                    <p className="text-[11px] text-amber-300 flex items-start gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{importErr}</span>
                    </p>
                  )}
                  <p className="text-[10px] text-[#A6AFC0]">
                    Files stay in your Drive. reel-gen reads them from there.
                  </p>
                </div>
              )}

              {activeConn ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleConnect(p.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#3B4052] bg-[#222633] hover:bg-[#2C3142] py-2 text-xs font-semibold"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                    Reconnect
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDisconnect(activeConn.id, p.name)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-200"
                  >
                    <Unplug className="h-3.5 w-3.5" />
                    Disconnect
                  </button>
                </div>
              ) : p.configured ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleConnect(p.id)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#9A83FF] hover:bg-[#AE9BFF] disabled:opacity-50 py-2 text-xs font-bold text-[#0F0B20]"
                >
                  {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Sign in with {p.name}
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="rounded-lg border border-[#303441] bg-[#11141C] p-2.5 text-[11px] text-[#A6AFC0]">
                    Missing server env: <span className="font-mono text-amber-300">{p.missingEnvVars.join(', ')}</span>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleConnect(p.id)}
                    className="w-full rounded-xl border border-[#3B4052] bg-[#222633] hover:bg-[#2C3142] py-2 text-xs font-semibold text-[#D5D9E6]"
                  >
                    Sign in with {p.name}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {connections.some((c) => c.provider === 'google_drive' && c.status === 'connected') && (
        <section className="rounded-2xl border border-[#303441] bg-[#171A23] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Your Google Drive</h2>
            <button
              type="button"
              onClick={loadDrive}
              disabled={driveLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B4052] bg-[#222633] hover:bg-[#2C3142] px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${driveLoading ? 'animate-spin' : ''}`} />
              Load recent files
            </button>
          </div>
          <p className="text-xs text-[#A6AFC0]">
            {driveAccount ? `Signed in as ${driveAccount}. ` : ''}Read-only access through Google OAuth; the newest files appear here.
          </p>
          {driveError && <p className="text-xs text-amber-300">{driveError}</p>}
          {driveFiles.length > 0 && (
            <ul className="divide-y divide-[#2A2E3A] rounded-xl border border-[#303441] bg-[#11141C]">
              {driveFiles.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="truncate text-[#E7E9F0]">{f.name}</span>
                  <span className="shrink-0 text-[10px] text-[#6E778C]">
                    {f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString() : f.mimeType.split('.').pop()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-[#303441] bg-[#171A23] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#9A83FF]" />
          <h2 className="text-sm font-semibold">Validate Cloud Folder Links (SSRF &amp; Allowlist Guard)</h2>
        </div>
        <textarea
          rows={3}
          value={linksInput}
          onChange={(e) => setLinksInput(e.target.value)}
          placeholder="Paste Google Drive, OneDrive, SharePoint, Dropbox, Box, or S3 folder links — one per line"
          className="w-full rounded-xl border border-[#3B4052] bg-[#0B0D12] px-3 py-2 text-xs focus:border-[#9A83FF] focus:outline-none"
        />
        <button
          type="button"
          onClick={handleValidate}
          className="rounded-xl bg-[#222633] hover:bg-[#2C3142] border border-[#3B4052] px-4 py-2 text-xs font-semibold"
        >
          Validate Links
        </button>

        {validationResult && (
          <div className="space-y-2 pt-2 text-xs">
            {validationResult.valid.map((v) => (
              <div key={v.originalUrl} className="flex items-center gap-2 text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {v.provider} · Folder ID: <code className="text-emerald-200">{v.folderId || 'detected'}</code>
                </span>
              </div>
            ))}
            {validationResult.invalid.map((inv) => (
              <div key={inv.originalUrl} className="flex items-center gap-2 text-rose-300">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>
                  Blocked: {inv.originalUrl} ({inv.reason})
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-start gap-2 rounded-xl border border-[#303441] bg-[#11141C] p-3 text-xs text-[#A6AFC0]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
          <span>
            Reel Gen never scrapes unauthenticated drives or fakes connected status. Google sign-in and the Drive connection use Google OAuth with read-only scope; the server holds the tokens encrypted.
          </span>
        </div>
      </section>
    </div>
  );
}
