"use client";

import { useState, type ChangeEvent } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  InlineAlert,
  Input,
  Label,
} from "@arclivo/ui";
import { ShieldCheck, Trash2, Upload } from "lucide-react";
import type { StudioSchoolBranding } from "./types";

interface BrandingAndSignatureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branding: StudioSchoolBranding;
  canManageSettings: boolean;
  onBrandingUpdated: (next: StudioSchoolBranding) => void;
}

export function BrandingAndSignatureDialog({
  open,
  onOpenChange,
  branding,
  canManageSettings,
  onBrandingUpdated,
}: BrandingAndSignatureDialogProps) {
  const [primaryColorHex, setPrimaryColorHex] = useState(branding.primaryColorHex);
  const [secondaryColorHex, setSecondaryColorHex] = useState(branding.secondaryColorHex);
  const [accentColorHex, setAccentColorHex] = useState(branding.accentColorHex);
  const [signatoryName, setSignatoryName] = useState(branding.signatoryName);
  const [signatoryTitle, setSignatoryTitle] = useState(branding.signatoryTitle);
  const [saving, setSaving] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<"signature" | "seal" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSaveSettings = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/school/students/documents/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primaryColorHex,
          secondaryColorHex,
          accentColorHex,
          signatoryName,
          signatoryTitle,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setErrorMsg(json?.error?.message ?? "Failed to update document branding.");
        return;
      }
      onBrandingUpdated(json.data);
      setSuccessMsg("School document branding and signatory metadata saved.");
    } catch {
      setErrorMsg("Network error while saving branding preferences.");
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAsset = async (kind: "signature" | "seal", e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setUploadingKind(kind);
    try {
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("file", file);
      const res = await fetch("/api/v1/school/students/documents/branding/asset", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setErrorMsg(json?.error?.message ?? `Failed to upload ${kind} asset.`);
        return;
      }
      onBrandingUpdated(json.data.branding);
      setSuccessMsg(
        kind === "signature"
          ? "Authorized principal signature uploaded cleanly to private school storage."
          : "Authorized school seal uploaded cleanly to private school storage.",
      );
    } catch {
      setErrorMsg(`Network error while uploading ${kind} asset.`);
    } finally {
      setUploadingKind(null);
      e.target.value = "";
    }
  };

  const handleClearAsset = async (kind: "signature" | "seal") => {
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/school/students/documents/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          kind === "signature" ? { clearSignatureAsset: true } : { clearSealAsset: true },
        ),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        onBrandingUpdated(json.data);
        setSuccessMsg(`Removed private ${kind} reference cleanly.`);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" />
            <span>School Document Branding & Authorized Signatory</span>
          </DialogTitle>
          <DialogDescription>
            Configure school palette, principal signature, and institutional seal for {branding.schoolName}. Signature and seal files remain strictly in private tenant storage.
          </DialogDescription>
        </DialogHeader>

        {!canManageSettings ? (
          <InlineAlert
            variant="warning"
            message="You have read access to studio previews, but modifying official school branding, signatures, or seals requires School Settings permission."
          />
        ) : null}
        {errorMsg ? <InlineAlert variant="error" message={errorMsg} /> : null}
        {successMsg ? <InlineAlert variant="success" message={successMsg} /> : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="studio-signatory-name">Signatory Name</Label>
            <Input
              id="studio-signatory-name"
              value={signatoryName}
              onChange={(e) => setSignatoryName(e.target.value)}
              disabled={!canManageSettings}
              placeholder="e.g. Dr. Meera Deshmukh"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="studio-signatory-title">Signatory Designation</Label>
            <Input
              id="studio-signatory-title"
              value={signatoryTitle}
              onChange={(e) => setSignatoryTitle(e.target.value)}
              disabled={!canManageSettings}
              placeholder="Principal"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Primary Color</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={primaryColorHex}
                onChange={(e) => setPrimaryColorHex(e.target.value)}
                disabled={!canManageSettings}
                className="h-9 w-10 cursor-pointer rounded border border-border bg-transparent p-0.5"
              />
              <Input
                value={primaryColorHex}
                onChange={(e) => setPrimaryColorHex(e.target.value)}
                disabled={!canManageSettings}
                className="font-mono text-xs"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Secondary Color</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={secondaryColorHex}
                onChange={(e) => setSecondaryColorHex(e.target.value)}
                disabled={!canManageSettings}
                className="h-9 w-10 cursor-pointer rounded border border-border bg-transparent p-0.5"
              />
              <Input
                value={secondaryColorHex}
                onChange={(e) => setSecondaryColorHex(e.target.value)}
                disabled={!canManageSettings}
                className="font-mono text-xs"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Accent Gold / Highlight</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={accentColorHex}
                onChange={(e) => setAccentColorHex(e.target.value)}
                disabled={!canManageSettings}
                className="h-9 w-10 cursor-pointer rounded border border-border bg-transparent p-0.5"
              />
              <Input
                value={accentColorHex}
                onChange={(e) => setAccentColorHex(e.target.value)}
                disabled={!canManageSettings}
                className="font-mono text-xs"
              />
            </div>
          </div>
        </div>

        {/* Private Signature & Seal Uploaders */}
        <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-border p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Principal Signature (Transparent PNG)</span>
              {branding.hasSignature && canManageSettings ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => handleClearAsset("signature")}
                  className="h-6 px-2 text-xs text-destructive"
                >
                  <Trash2 className="mr-1 size-3" /> Clear
                </Button>
              ) : null}
            </div>
            <div className="flex h-20 items-center justify-center rounded-md border border-dashed border-border bg-white p-2">
              {branding.signatureDataUri ? (
                /* Data URI preview of private authorized school asset */
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={branding.signatureDataUri}
                  alt="Authorized school signature"
                  className="max-h-16 max-w-full object-contain"
                />
              ) : (
                <span className="text-[11px] text-slate-500">No signature uploaded (unsigned)</span>
              )}
            </div>
            {canManageSettings ? (
              <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium hover:bg-muted">
                <Upload className="size-3.5" />
                <span>{uploadingKind === "signature" ? "Uploading..." : "Upload Signature Image"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={uploadingKind !== null}
                  onChange={(e) => handleUploadAsset("signature", e)}
                />
              </label>
            ) : null}
          </div>

          <div className="space-y-2 rounded-lg border border-border p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">School Official Seal (Transparent PNG)</span>
              {branding.hasSeal && canManageSettings ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => handleClearAsset("seal")}
                  className="h-6 px-2 text-xs text-destructive"
                >
                  <Trash2 className="mr-1 size-3" /> Clear
                </Button>
              ) : null}
            </div>
            <div className="flex h-20 items-center justify-center rounded-md border border-dashed border-border bg-white p-2">
              {branding.sealDataUri ? (
                /* Data URI preview of private authorized school asset */
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={branding.sealDataUri}
                  alt="Authorized school seal"
                  className="max-h-16 max-w-full object-contain"
                />
              ) : (
                <span className="text-[11px] text-slate-500">Vector institutional seal fallback active</span>
              )}
            </div>
            {canManageSettings ? (
              <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium hover:bg-muted">
                <Upload className="size-3.5" />
                <span>{uploadingKind === "seal" ? "Uploading..." : "Upload Seal Image"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={uploadingKind !== null}
                  onChange={(e) => handleUploadAsset("seal", e)}
                />
              </label>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {canManageSettings ? (
            <Button type="button" loading={saving} onClick={handleSaveSettings}>
              Save Branding Preferences
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
