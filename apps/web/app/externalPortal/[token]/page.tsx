"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { logEvent } from "@/lib/client/logger";
import {
  Upload, CheckCircle2, FileText, X, ChevronDown, ChevronUp,
  AlertCircle, Send, Lock, Shield, MailCheck, RefreshCw, XCircle, Clock,
} from "lucide-react";

const ACCEPTED = ".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.png,.jpg,.jpeg";
const RESEND_COOLDOWN = 30;

function decodeJwtExp(jwt: string): number | null {
  try {
    const payload = jwt.split(".")[1];
    const padding = 4 - (payload.length % 4);
    const padded = padding !== 4 ? payload + "=".repeat(padding) : payload;
    const decoded = JSON.parse(atob(padded.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof decoded.exp === "number" ? decoded.exp : null;
  } catch {
    return null;
  }
}

function getInitials(name: string): string {
  return (
    name
      .replace(/[^A-Za-z ]/g, "")
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "CO"
  );
}

function validateFileName(name: string): string | null {
  const s3Name = name.trim().replace(/ +/g, "_");
  if (!s3Name || !/^[a-zA-Z0-9_.\-]+$/.test(s3Name)) {
    return "File name can only contain letters, numbers, spaces, hyphens, underscores, and dots. Please rename the file and try again.";
  }
  return null;
}

interface DocItem {
  id: string;
  doc_name: string;
  description: string | null;
  required: boolean;
  status: string;
  remark: string | null;
  file_name: string | null;
  ss_uri: string | null;
  staging_id: string | null;
  staging_file_name: string | null;
  staging_uri: string | null;
  staging_uploaded_at: string | null;
  scanStatus?: 'scanning' | 'clean';
}

interface LinkInfo {
  lakeId: string;
  lakeName: string;
  facilityId: string;
  expiry: string;
  companyName: string;
  tenantName: string;
}

function StatusBadge({ doc }: { doc: DocItem }) {
  if (doc.staging_id && doc.scanStatus === 'scanning') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-500 border border-indigo-200">
        <div className="w-3 h-3 border border-indigo-400 border-t-transparent rounded-full animate-spin" />
        Scanning…
      </span>
    );
  }
  if (doc.staging_id) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-gold-100 text-gold-600 border border-gold-200">
        <Clock className="w-3.5 h-3.5" />
        Staged
      </span>
    );
  }
  if (doc.status === "uploaded") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-forest-50 text-forest-600 border border-forest-100">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Submitted
      </span>
    );
  }
  if (doc.status === "approved") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-600 border border-indigo-100">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Approved
      </span>
    );
  }
  if (doc.status === "sent_back") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-oxblood-50 text-oxblood-500 border border-oxblood-100">
        <AlertCircle className="w-3.5 h-3.5" />
        Revision Requested
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-canvas-100 text-canvas-500 border border-canvas-200">
      <Clock className="w-3.5 h-3.5" />
      Pending
    </span>
  );
}

function DocRow({
  doc,
  index,
  portalJwt,
  companyName,
  token,
  onUpdated,
}: {
  doc: DocItem;
  index: number;
  portalJwt: string;
  companyName: string;
  token: string;
  onUpdated: (updated: DocItem) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const canUpload = !doc.staging_id && (doc.status === "pending" || doc.status === "sent_back");
  const canReplace = !!doc.staging_id;
  const isUploaded = !!(doc.staging_id || doc.status === "uploaded" || doc.status === "approved");

  const handleFile = async (file: File) => {
    const nameError = validateFileName(file.name);
    if (nameError) {
      logEvent({ action: "PORTAL_FILE_VALIDATION_FAILED", userType: "EXTERNAL", token, documentId: doc.id, fileName: file.name, reason: "invalid_filename" });
      setError(nameError);
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      logEvent({ action: "PORTAL_FILE_VALIDATION_FAILED", userType: "EXTERNAL", token, documentId: doc.id, fileName: file.name, reason: "file_too_large", fileSize: file.size });
      setError("File exceeds 50 MB limit.");
      return;
    }
    setUploading(true);
    setError(null);
    logEvent({ action: "PORTAL_UPLOAD_STARTED", userType: "EXTERNAL", token, documentId: doc.id, fileName: file.name, fileSize: file.size });
    try {
      const displayName = file.name.trim();
      const s3FileName = displayName.replace(/ +/g, "_");

      // Step 1: get presigned URL + pre-generated staging doc ID
      const startRes = await fetch("/api/irl/portal/me/upload/start", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${portalJwt}` },
        body: JSON.stringify({ document_id: doc.id, file_name: s3FileName, content_type: file.type, file_size: file.size }),
      });
      if (!startRes.ok) {
        const d = await startRes.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${startRes.status}`);
      }
      const { response: { uploadUrl, stagingDocId } } = await startRes.json();

      // Step 2: PUT directly to S3
      const s3Res = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!s3Res.ok) throw new Error("S3 upload failed");

      // Step 3: confirm the upload (staging doc is already persisted; this just validates it)
      const confirmRes = await fetch("/api/irl/portal/me/upload/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${portalJwt}` },
        body: JSON.stringify({ staging_doc_id: stagingDocId }),
      });
      if (!confirmRes.ok) {
        const d = await confirmRes.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${confirmRes.status}`);
      }
      logEvent({ action: "PORTAL_UPLOAD_SUCCESS", userType: "EXTERNAL", token, documentId: doc.id, fileName: file.name });
      // Mark as scanning — the useEffect below will poll until GuardDuty clears it.
      onUpdated({ ...doc, staging_id: stagingDocId, staging_file_name: displayName, scanStatus: 'scanning' });
    } catch (e: unknown) {
      const errMsg = e instanceof Error ? e.message : "Upload failed. Try again.";
      logEvent({ action: "PORTAL_UPLOAD_ERROR", userType: "EXTERNAL", level: "warn", token, documentId: doc.id, error: errMsg });
      setError(errMsg);
    } finally {
      setUploading(false);
    }
  };

  // Poll scan-status after each fresh upload until GuardDuty clears (or rejects) the file.
  useEffect(() => {
    if (!doc.staging_id || doc.scanStatus !== 'scanning') return;
    const stagingDocId = doc.staging_id;
    const displayName = doc.staging_file_name;
    let active = true;
    let attempts = 0;
    const MAX_ATTEMPTS = 20; // 20 × 3 s ≈ 60 s

    (async () => {
      while (active && attempts < MAX_ATTEMPTS) {
        await new Promise<void>((r) => setTimeout(r, 3000));
        if (!active) break;
        attempts++;
        try {
          const res = await fetch(`/api/irl/staging/${stagingDocId}/scan-status`, {
            headers: { Authorization: `Bearer ${portalJwt}` },
          });
          if (!res.ok) break;
          const data = await res.json();
          const scanResult: string = data.response?.status ?? 'pending';
          if (scanResult === 'clean' || scanResult === 'promoted') {
            onUpdated({ ...doc, staging_id: stagingDocId, staging_file_name: displayName, scanStatus: 'clean' });
            logEvent({ action: "PORTAL_SCAN_CLEAN", userType: "EXTERNAL", token, documentId: doc.id });
            break;
          }
          if (scanResult === 'rejected') {
            onUpdated({ ...doc, staging_id: null, staging_file_name: null, scanStatus: undefined });
            setError("File was rejected by virus scan. Please upload a different file.");
            logEvent({ action: "PORTAL_SCAN_REJECTED", userType: "EXTERNAL", level: "warn", token, documentId: doc.id });
            break;
          }
          // pending — keep polling
        } catch {
          break;
        }
      }
    })();

    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.staging_id, doc.scanStatus]);

  const currentFileName = doc.staging_id ? doc.staging_file_name : doc.file_name;

  return (
    <div className={`rounded-xl border transition-all ${isUploaded ? "border-indigo-200 bg-indigo-50/30" : "border-canvas-200 bg-white hover:border-canvas-300"}`}>
      <div className="flex items-center gap-4 p-4">
        {/* Number / check circle */}
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${
          isUploaded ? "bg-indigo-500 text-white" : "bg-canvas-100 text-canvas-500"
        }`}>
          {isUploaded ? <CheckCircle2 className="w-4 h-4" /> : index + 1}
        </div>

        {/* Doc info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-canvas-900 leading-tight">{doc.doc_name}</p>
            {doc.required && (
              <span className="text-[10px] font-bold text-canvas-500 bg-canvas-50 border border-canvas-200 px-1.5 py-0.5 rounded-full shrink-0">
                Required
              </span>
            )}
          </div>

          {currentFileName ? (
            <div className="flex items-center gap-2 mt-1">
              <FileText className="w-3 h-3 text-indigo-500 shrink-0" />
              <span className="text-xs text-indigo-600 font-medium truncate">
                {doc.staging_id ? `Staged — ${currentFileName}` : currentFileName}
              </span>
            </div>
          ) : (
            !isUploaded && (
              <button
                onClick={() => setExpanded((v) => !v)}
                className="flex items-center gap-1 text-xs text-canvas-400 mt-0.5 hover:text-canvas-500 transition-colors text-left"
              >
                <span className="flex-1 truncate">
                  {doc.description || "Click to expand"}
                </span>
                {expanded ? <ChevronUp className="w-3 h-3 shrink-0" /> : <ChevronDown className="w-3 h-3 shrink-0" />}
              </button>
            )
          )}

          {doc.status === "uploaded" && !doc.staging_id && (
            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-600 text-[11px] font-semibold">
              Uploaded by {companyName ? `${companyName} Team` : "Team"}
            </span>
          )}

          {doc.status === "sent_back" && doc.remark && (
            <div className="mt-2 flex items-start gap-1.5 px-2.5 py-2 rounded-lg bg-gold-50 border border-gold-200">
              <AlertCircle className="w-3.5 h-3.5 text-gold-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-gold-600 mb-0.5">Revision note</p>
                <p className="text-[12px] text-gold-600">{doc.remark}</p>
              </div>
            </div>
          )}

          {error && (
            <p className="text-[11px] text-oxblood-500 mt-1 flex items-center gap-1">
              <XCircle className="w-3.5 h-3.5 shrink-0" />
              {error}
            </p>
          )}
        </div>

        {/* Right: status + action */}
        <div className="flex items-center gap-2 shrink-0">
          <StatusBadge doc={doc} />
          {(canUpload || canReplace) && (
            <>
              <button
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploading ? "Uploading…" : canReplace ? "Replace" : doc.status === "sent_back" ? "Re-upload" : "Upload"}
              </button>
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    logEvent({ action: "PORTAL_FILE_SELECTED", userType: "EXTERNAL", token, documentId: doc.id, fileName: f.name, fileSize: f.size });
                    handleFile(f);
                  }
                  e.target.value = "";
                }}
              />
            </>
          )}
        </div>
      </div>

      {/* Expandable drag-drop zone */}
      {expanded && !isUploaded && (
        <div className="px-4 pb-4">
          <div className="pl-12">
            <div
              className="border-2 border-dashed border-canvas-200 rounded-xl p-5 flex flex-col items-center gap-2 cursor-pointer hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors"
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="w-6 h-6 text-canvas-400" />
              <p className="text-sm font-medium text-canvas-500">Click to upload or drag &amp; drop</p>
              <p className="text-xs text-canvas-400">PDF, Excel, Word, CSV, PPT, PNG — max 50 MB</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OtpInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-2.5 justify-center mb-1">
      {Array.from({ length: 6 }).map((_, i) => {
        const filled = !!value[i];
        return (
          <input
            key={i}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={value[i] || ""}
            onChange={(e) => {
              const digit = e.target.value.replace(/\D/g, "").slice(-1);
              const arr = value.split("").slice(0, 6);
              while (arr.length < 6) arr.push("");
              arr[i] = digit;
              onChange(arr.join(""));
              if (digit && i < 5) {
                const inputs = e.target.parentElement?.querySelectorAll("input");
                (inputs?.[i + 1] as HTMLInputElement)?.focus();
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !value[i] && i > 0) {
                const inputs = (e.target as HTMLElement).parentElement?.querySelectorAll("input");
                (inputs?.[i - 1] as HTMLInputElement)?.focus();
              }
            }}
            onPaste={(e) => {
              if (i !== 0) return;
              const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
              if (pasted.length === 6) { e.preventDefault(); onChange(pasted); }
            }}
            className={[
              "w-11 h-[52px] text-center text-[22px] font-bold rounded-xl border-2 transition-all duration-150 focus:outline-none",
              filled
                ? "border-indigo-950 text-indigo-950 bg-indigo-50"
                : "border-canvas-200 text-canvas-900 bg-canvas-50 focus:border-indigo-950 focus:bg-white focus:ring-2 focus:ring-indigo-100",
            ].join(" ")}
          />
        );
      })}
    </div>
  );
}

function EntryOtpScreen({
  token,
  onVerified,
}: {
  token: string;
  onVerified: (jwt: string) => void;
}) {
  const [step, setStep] = useState<"send" | "verify">("send");
  const [otp, setOtp] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [recipient, setRecipient] = useState<{ name: string | null; maskedEmail: string } | null>(null);

  useEffect(() => {
    fetch(`/api/irl/portal/${token}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.response?.maskedEmail) {
          setRecipient({ name: data.response.borrowerName ?? null, maskedEmail: data.response.maskedEmail });
        }
      })
      .catch(() => {});
  }, [token]);

  const startCooldown = useCallback(() => {
    setResendCooldown(RESEND_COOLDOWN);
    const iv = setInterval(() => {
      setResendCooldown((c) => {
        if (c <= 1) { clearInterval(iv); return 0; }
        return c - 1;
      });
    }, 1000);
  }, []);

  const sendOtp = useCallback(async () => {
    setLoading(true);
    setError(null);
    logEvent({ action: "PORTAL_ENTRY_OTP_REQUESTED", userType: "EXTERNAL", token });
    try {
      const res = await fetch("/api/irl/portal/entry-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${res.status}`);
      }
      const data = await res.json();
      setRecipient({ name: data.response?.name ?? null, maskedEmail: data.response?.maskedEmail ?? "" });
      setStep("verify");
      startCooldown();
      logEvent({ action: "PORTAL_ENTRY_OTP_SENT", userType: "EXTERNAL", token });
    } catch (e: unknown) {
      const errMsg = e instanceof Error ? e.message : "This link is unavailable.";
      logEvent({ action: "PORTAL_ENTRY_OTP_SEND_FAILED", userType: "EXTERNAL", level: "warn", token, error: errMsg });
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  }, [token, startCooldown]);

  const verifyOtp = async () => {
    if (otp.replace(/\s/g, "").length < 6) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/irl/portal/entry-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, otp }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? "Verification failed.");
      }
      const data = await res.json();
      logEvent({ action: "PORTAL_ENTRY_OTP_VERIFIED", userType: "EXTERNAL", token });
      onVerified(data.response.portal_token);
    } catch (e: unknown) {
      const errMsg = e instanceof Error ? e.message : "Verification failed.";
      logEvent({ action: "PORTAL_ENTRY_OTP_VERIFY_FAILED", userType: "EXTERNAL", level: "warn", token, error: errMsg });
      setError(errMsg);
      setOtp("");
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      setLoading(false);
    }
  };

  const otpReady = otp.replace(/\s/g, "").length === 6;

  return (
    <div className="w-full max-w-[420px]">
      <div className="bg-white rounded-3xl shadow-lg border border-canvas-200 overflow-hidden">
        {/* Thin gradient top bar */}
        <div className="h-1.5 bg-gradient-to-r from-indigo-950 via-indigo-800 to-indigo-950" />

        <div className="px-8 pt-8 pb-7 flex flex-col items-center text-center">
          {/* Lock icon with check badge */}
          <div className="relative mb-5">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-50 to-indigo-100 flex items-center justify-center shadow-sm">
              <Lock className="w-7 h-7 text-indigo-950" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-indigo-950 flex items-center justify-center">
              <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 10 10">
                <path d="M2 5l2.5 2.5L8 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          <h2 className="text-[20px] font-bold text-indigo-950 tracking-tight mb-1">Verify your identity</h2>

          {step === "send" ? (
            <>
              <p className="text-[13px] text-canvas-500 leading-relaxed max-w-[280px]">
                Click below to receive a 6-digit code on your registered email address.
              </p>

              {recipient && (
                <div className="mt-3 flex flex-col items-center gap-0.5">
                  {recipient.name && (
                    <p className="text-[14px] font-semibold text-indigo-950">{recipient.name}</p>
                  )}
                  <p className="text-[12px] text-canvas-500">{recipient.maskedEmail}</p>
                </div>
              )}

              {error && (
                <div className="mt-4 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-oxblood-50 border border-oxblood-100 w-full">
                  <XCircle className="w-4 h-4 text-oxblood-500 shrink-0" />
                  <p className="text-[12px] text-oxblood-500 text-left">{error}</p>
                </div>
              )}

              <button
                onClick={sendOtp}
                disabled={loading}
                className="mt-6 w-full h-11 flex items-center justify-center gap-2 text-[14px] font-semibold text-white bg-indigo-950 rounded-xl hover:bg-indigo-800 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <MailCheck className="w-4 h-4" />
                    Send OTP to my email
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <p className="text-[13px] text-canvas-500 leading-relaxed max-w-[280px]">
                Enter the 6-digit code sent to your registered email
              </p>

              <div className="mt-4 mb-2 flex flex-col items-center gap-1.5 w-full">
                {recipient?.name && (
                  <p className="text-[14px] font-semibold text-indigo-950">{recipient.name}</p>
                )}
                <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-50 border border-indigo-100">
                  <svg className="w-3.5 h-3.5 text-indigo-950 shrink-0" fill="none" viewBox="0 0 16 16">
                    <path d="M2 4l6 5 6-5M2 4h12v9H2V4z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="text-[13px] font-semibold text-indigo-950">
                    {recipient?.maskedEmail || "your registered email"}
                  </span>
                </div>
              </div>

              <div className="w-full mt-3" style={shake ? { animation: "shake 0.4s ease-in-out" } : undefined}>
                <OtpInput value={otp} onChange={setOtp} />
                <p className="text-[11px] text-canvas-400 mt-2">Valid for 10 minutes</p>
              </div>

              {error && (
                <div className="mt-3 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-oxblood-50 border border-oxblood-100 w-full">
                  <XCircle className="w-4 h-4 text-oxblood-500 shrink-0" />
                  <p className="text-[12px] text-oxblood-500 text-left">{error}</p>
                </div>
              )}

              <button
                onClick={verifyOtp}
                disabled={!otpReady || loading}
                className="mt-5 w-full h-11 flex items-center justify-center gap-2 text-[14px] font-semibold text-white bg-indigo-950 rounded-xl hover:bg-indigo-800 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Shield className="w-4 h-4" />
                    Open Document Portal
                  </>
                )}
              </button>

              <div className="mt-4 flex items-center gap-1.5">
                <span className="text-[12px] text-canvas-400">Didn&apos;t receive it?</span>
                {resendCooldown > 0 ? (
                  <span className="flex items-center gap-1 text-[12px] text-canvas-400">
                    Resend in
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-canvas-100 text-[11px] font-bold text-indigo-950">
                      {resendCooldown}
                    </span>
                  </span>
                ) : (
                  <button
                    onClick={sendOtp}
                    disabled={loading}
                    className="flex items-center gap-1 text-[12px] font-semibold text-indigo-950 hover:text-indigo-800 disabled:text-canvas-400 disabled:cursor-not-allowed transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Resend OTP
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-6px); }
          40% { transform: translateX(6px); }
          60% { transform: translateX(-4px); }
          80% { transform: translateX(4px); }
        }
      `}</style>
    </div>
  );
}

function SubmitModal({
  portalJwt,
  stagedDocs,
  onClose,
  onSubmitted,
}: {
  portalJwt: string;
  stagedDocs: DocItem[];
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [step, setStep] = useState<"confirm" | "otp">("confirm");
  const [otp, setOtp] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recipient, setRecipient] = useState<{ name: string | null; maskedEmail: string } | null>(null);
  const authHeader = { Authorization: `Bearer ${portalJwt}` };

  const startCooldown = useCallback(() => {
    setResendCooldown(RESEND_COOLDOWN);
    const iv = setInterval(() => {
      setResendCooldown((c) => {
        if (c <= 1) { clearInterval(iv); return 0; }
        return c - 1;
      });
    }, 1000);
  }, []);

  const sendOtp = async () => {
    setLoading(true);
    setError(null);
    logEvent({ action: "PORTAL_SUBMIT_OTP_REQUESTED", userType: "EXTERNAL", docsCount: stagedDocs.length });
    try {
      const res = await fetch("/api/irl/portal/me/otp/send", {
        method: "POST",
        headers: authHeader,
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${res.status}`);
      }
      const data = await res.json();
      setRecipient({ name: data.response?.name ?? null, maskedEmail: data.response?.maskedEmail ?? "" });
      setStep("otp");
      startCooldown();
      logEvent({ action: "PORTAL_SUBMIT_OTP_SENT", userType: "EXTERNAL" });
    } catch (e: unknown) {
      const errMsg = e instanceof Error ? e.message : "Failed to send OTP.";
      logEvent({ action: "PORTAL_SUBMIT_OTP_SEND_FAILED", userType: "EXTERNAL", level: "warn", error: errMsg });
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (otp.length < 6) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/irl/portal/me/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader },
        body: JSON.stringify({ otp }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? "Verification failed.");
      }
      logEvent({ action: "PORTAL_SUBMITTED", userType: "EXTERNAL", docsCount: stagedDocs.length });
      onSubmitted();
      onClose();
    } catch (e: unknown) {
      const errMsg = e instanceof Error ? e.message : "Verification failed.";
      logEvent({ action: "PORTAL_SUBMIT_OTP_VERIFY_FAILED", userType: "EXTERNAL", level: "warn", error: errMsg });
      setError(errMsg);
      setOtp("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-xl w-full max-w-[460px] p-6">
        <div className="flex items-start justify-between mb-5">
          <div>
            <h3 className="text-[17px] font-bold text-indigo-950">
              {step === "confirm" ? "Submit Documents" : "Verify OTP"}
            </h3>
            <p className="text-[12px] text-canvas-500 mt-0.5">
              {step === "confirm"
                ? "The following files will be sent for evaluation."
                : "Enter the 6-digit OTP sent to your registered email"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-canvas-400 hover:bg-canvas-100 shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === "confirm" && (
          <>
            <ul className="flex flex-col gap-2 mb-5 max-h-[240px] overflow-y-auto">
              {stagedDocs.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-canvas-50 border border-canvas-200">
                  <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-indigo-800 truncate">{d.doc_name}</p>
                    {d.staging_file_name && (
                      <p className="text-[11px] text-canvas-400 truncate">{d.staging_file_name}</p>
                    )}
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-forest-500 shrink-0" />
                </li>
              ))}
            </ul>
            {error && <p className="mb-3 text-[12px] text-oxblood-500">{error}</p>}
            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 text-[13px] font-semibold text-canvas-500 border border-canvas-200 rounded-lg hover:bg-canvas-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={sendOtp}
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 text-[13px] font-semibold text-white bg-indigo-950 rounded-lg hover:bg-indigo-800 disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4" />
                {loading ? "Sending OTP…" : "Confirm & Get OTP"}
              </button>
            </div>
          </>
        )}

        {step === "otp" && (
          <>
            <div className="text-center mb-2">
              {recipient?.name && (
                <p className="text-[14px] font-semibold text-indigo-800 mb-0.5">{recipient.name}</p>
              )}
              <p className="text-[13px] text-canvas-500">
                OTP sent to{" "}
                <span className="font-semibold text-indigo-950">
                  {recipient?.maskedEmail || "your registered email"}
                </span>
              </p>
              <p className="text-[11px] text-canvas-400 mt-0.5">Valid for 10 minutes</p>
            </div>
            <OtpInput value={otp} onChange={setOtp} />
            {error && <p className="mb-3 text-[12px] text-oxblood-500 text-center">{error}</p>}
            <button
              onClick={verifyOtp}
              disabled={otp.replace(/\s/g, "").length < 6 || loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 text-[13px] font-semibold text-white bg-indigo-950 rounded-lg hover:bg-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed mb-3 transition-colors"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Verify &amp; Submit
                </>
              )}
            </button>
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => { setOtp(""); sendOtp(); }}
                disabled={resendCooldown > 0 || loading}
                className="flex items-center gap-1.5 text-[12px] font-semibold text-indigo-950 hover:text-indigo-800 disabled:text-canvas-400 disabled:cursor-not-allowed transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function PortalPage({ params }: { params: { token: string } }) {
  const { token } = params;
  const SESSION_KEY = `irl_portal_jwt_${token}`;

  const [initializing, setInitializing] = useState(true);
  const [entryVerified, setEntryVerified] = useState(false);
  const [portalJwt, setPortalJwt] = useState<string | null>(null);
  const [entryGateError, setEntryGateError] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState<string | null>(null);

  const [linkInfo, setLinkInfo] = useState<LinkInfo | null>(null);
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);

  const loadPortal = useCallback(async (jwt: string) => {
    setLoading(true);
    setError(null);
    try {
      const infoRes = await fetch(`/api/irl/portal/${token}`);
      if (!infoRes.ok) {
        const d = await infoRes.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${infoRes.status}`);
      }
      const infoJson = await infoRes.json();
      setLinkInfo(infoJson.response);

      const docsRes = await fetch("/api/irl/portal/me/documents", {
        headers: { Authorization: `Bearer ${jwt}` },
      });
      if (!docsRes.ok) {
        const d = await docsRes.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${docsRes.status}`);
      }
      const docsJson = await docsRes.json();
      setDocs(docsJson.response ?? []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load checklist.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (stored) {
      const exp = decodeJwtExp(stored);
      if (exp && exp > Math.floor(Date.now() / 1000)) {
        setPortalJwt(stored);
        setEntryVerified(true);
        loadPortal(stored);
        setInitializing(false);
        return;
      }
      sessionStorage.removeItem(SESSION_KEY);
    }
    setInitializing(false);
  }, [SESSION_KEY, loadPortal]);

  useEffect(() => {
    fetch(`/api/irl/portal/${token}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (data?.response?.tenantName) setTenantName(data.response.tenantName); })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!portalJwt) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") loadPortal(portalJwt);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [portalJwt, loadPortal]);

  const handleEntryVerified = (jwt: string) => {
    sessionStorage.setItem(SESSION_KEY, jwt);
    setPortalJwt(jwt);
    setEntryVerified(true);
    loadPortal(jwt);
    logEvent({ action: "PORTAL_PAGE_VIEWED", userType: "EXTERNAL", token });
  };

  const handleDocUpdated = (updated: DocItem) => {
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  };

  const handleSubmitted = () => {
    if (portalJwt) loadPortal(portalJwt);
  };

  const stagedDocs = docs.filter((d) => d.staging_id);
  const scanningDocs = stagedDocs.filter((d) => d.scanStatus === 'scanning');
  const canSubmit = stagedDocs.length > 0 && scanningDocs.length === 0;
  const submittedCount = docs.filter((d) => (d.status === "uploaded" || d.status === "approved") && !d.staging_id).length;
  const total = docs.length;
  const pct = total > 0 ? Math.round((submittedCount / total) * 100) : 0;

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas-50">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas-50">
      {/* Sticky header bar */}
      <div className="bg-white border-b border-canvas-200 sticky top-0 z-20">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold shadow-sm">
              {(tenantName ?? linkInfo?.tenantName)?.[0]?.toUpperCase() ?? "·"}
            </div>
            <div>
              <p className="text-sm font-bold text-canvas-900 leading-tight">
                {tenantName ?? linkInfo?.tenantName ?? "Document Room"} — Information Request List (IRL)
              </p>
              <p className="text-xs text-canvas-400">Secure upload portal · encrypted document transfer</p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-indigo-600 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-full font-medium">
            <Shield className="w-3.5 h-3.5" /> Encrypted &amp; Secure
          </div>
        </div>
      </div>

      {/* Entry OTP gate */}
      {!entryVerified && (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-65px)] px-4 py-8">
          {entryGateError ? (
            <div className="w-full max-w-sm overflow-hidden rounded-2xl shadow-2xl bg-white">
              <div className="bg-gradient-to-r from-oxblood-500 to-oxblood-600 px-7 py-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center mx-auto mb-3">
                  <Lock className="w-7 h-7 text-white" />
                </div>
                <h2 className="text-lg font-bold text-white">Link Unavailable</h2>
                <p className="text-sm text-white/75 mt-1">{entryGateError}</p>
              </div>
            </div>
          ) : (
            <EntryOtpScreen token={token} onVerified={handleEntryVerified} />
          )}
          <p className="mt-4 text-center text-xs text-canvas-400">
            Secured · Document Room
          </p>
        </div>
      )}

      {/* Main portal content */}
      {entryVerified && (
        <div className="px-6 py-8">
          {loading && (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-canvas-400">Loading document checklist…</p>
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center justify-center py-24 gap-3 text-center">
              <AlertCircle className="w-10 h-10 text-oxblood-500" />
              <p className="text-base font-bold text-canvas-900">Something went wrong</p>
              <p className="text-sm text-canvas-400 max-w-sm">{error}</p>
            </div>
          )}

          {!loading && !error && linkInfo && (
            <>
              {/* Company banner */}
              <div className="relative rounded-xl bg-indigo-950 p-6 text-white mb-6 overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gold-500" />
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-md bg-white/10 backdrop-blur-sm flex items-center justify-center text-white text-lg font-bold border border-white/20 shrink-0">
                    {getInitials(linkInfo.companyName)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-[10px] font-bold text-gold-300 uppercase tracking-[0.22em]">
                        {linkInfo.lakeName}
                      </p>
                      <span className="text-white/30">·</span>
                      <p className="text-[10px] font-semibold text-white/60 uppercase tracking-widest">
                        Document Request for
                      </p>
                    </div>
                    <h1 className="font-editorial text-2xl leading-tight">{linkInfo.companyName}</h1>
                    <p className="text-sm text-white/70 mt-1">
                      SPOC: {linkInfo.tenantName || "Deal Team"} &nbsp;·&nbsp; Expires{" "}
                      {new Date(linkInfo.expiry).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <button
                    onClick={() => loadPortal(portalJwt!)}
                    title="Refresh document list"
                    className="shrink-0 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Instructions */}
              <div className="bg-canvas-50 border border-canvas-200 rounded-xl p-4 mb-6 flex gap-3">
                <AlertCircle className="w-4 h-4 text-canvas-500 shrink-0 mt-0.5" />
                <div className="text-sm text-canvas-800">
                  <p className="font-semibold mb-0.5">Please upload all required documents below</p>
                  <p className="text-canvas-500 text-xs">
                    Upload documents and click <span className="font-semibold">Submit</span> to send them for review.
                    You can submit in batches — come back later to upload the remaining ones.
                  </p>
                </div>
              </div>

              {/* Progress */}
              <div className="bg-white border border-canvas-200 rounded-xl p-4 mb-6 flex items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-canvas-700">
                      {submittedCount} of {total} documents submitted
                    </span>
                    <span className="font-mono text-canvas-400">{pct}%</span>
                  </div>
                  <div className="h-2 bg-canvas-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {stagedDocs.length > 0 && scanningDocs.length > 0 && (
                    <p className="text-xs text-indigo-500 mt-1.5 font-medium flex items-center gap-1.5">
                      <span className="w-3 h-3 border border-indigo-400 border-t-transparent rounded-full animate-spin inline-block shrink-0" />
                      Scanning {scanningDocs.length} file{scanningDocs.length > 1 ? "s" : ""} for viruses…
                    </p>
                  )}
                  {stagedDocs.length > 0 && scanningDocs.length === 0 && (
                    <p className="text-xs text-gold-500 mt-1.5 font-medium">
                      {stagedDocs.length} file{stagedDocs.length > 1 ? "s" : ""} ready to submit — remaining can be sent in a later batch
                    </p>
                  )}
                </div>
                {submittedCount === total && total > 0 && (
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-forest-500 bg-forest-50 border border-forest-100 px-2.5 py-1 rounded-full shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" /> All docs submitted
                  </span>
                )}
              </div>

              {/* Document list */}
              {docs.length === 0 ? (
                <p className="py-10 text-center text-sm text-canvas-400">No documents requested.</p>
              ) : (
                <div className="space-y-3 mb-6">
                  {docs.map((doc, i) => (
                    <DocRow
                      key={doc.id}
                      doc={doc}
                      index={i}
                      portalJwt={portalJwt!}
                      companyName={linkInfo.tenantName ?? ""}
                      token={token}
                      onUpdated={handleDocUpdated}
                    />
                  ))}
                </div>
              )}

              {/* Submit card */}
              <div className="bg-white border border-canvas-200 rounded-2xl p-6">
                {stagedDocs.length === 0 && (
                  <div className="flex items-start gap-2.5 mb-4 p-3 bg-canvas-50 border border-canvas-200 rounded-xl">
                    <AlertCircle className="w-4 h-4 text-canvas-500 shrink-0 mt-0.5" />
                    <p className="text-xs text-canvas-700">
                      Upload documents above, then click Submit to send them for review.
                    </p>
                  </div>
                )}
                {stagedDocs.length > 0 && scanningDocs.length > 0 && (
                  <div className="flex items-start gap-2.5 mb-4 p-3 bg-indigo-50 border border-indigo-200 rounded-xl">
                    <div className="w-4 h-4 border border-indigo-400 border-t-transparent rounded-full animate-spin shrink-0 mt-0.5" />
                    <p className="text-xs text-indigo-700">
                      Scanning uploaded files for viruses. Submit will unlock once complete.
                    </p>
                  </div>
                )}
                <button
                  onClick={() => {
                    if (!canSubmit) return;
                    setSubmitOpen(true);
                    logEvent({ action: "PORTAL_SUBMIT_MODAL_OPENED", userType: "EXTERNAL", token, docsCount: stagedDocs.length });
                  }}
                  disabled={!canSubmit}
                  className={`w-full flex items-center justify-center gap-2.5 py-4 text-sm font-bold rounded-xl transition-all ${
                    canSubmit
                      ? "bg-canvas-900 text-white hover:bg-canvas-800 shadow-lg hover:shadow-xl"
                      : "bg-canvas-100 text-canvas-400 cursor-not-allowed"
                  }`}
                >
                  <Send className="w-4 h-4" />
                  {canSubmit
                    ? `Submit ${stagedDocs.length} document${stagedDocs.length > 1 ? "s" : ""} to ${linkInfo.tenantName || "Deal Team"}`
                    : scanningDocs.length > 0
                      ? "Scanning files…"
                      : `Submit All Documents to ${linkInfo.tenantName || "Deal Team"}`}
                </button>
                <p className="text-xs text-center text-canvas-400 mt-3">
                  By submitting, you confirm that all uploaded documents are accurate and up to date. {linkInfo.tenantName || "The deal team"} will review them in confidence.
                </p>
              </div>
            </>
          )}
        </div>
      )}

      {submitOpen && portalJwt && (
        <SubmitModal
          portalJwt={portalJwt}
          stagedDocs={stagedDocs}
          onClose={() => setSubmitOpen(false)}
          onSubmitted={handleSubmitted}
        />
      )}
    </div>
  );
}
