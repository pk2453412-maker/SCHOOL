"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Crop,
  Edit3,
  FileText,
  FolderOpen,
  Grid,
  Image as ImageIcon,
  Layers,
  List,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
} from "@arclivo/ui";
import type { EnrichedMediaAssetItem } from "@/server/school/website-media-v2.service";

const FOLDERS = [
  { id: "all", label: "All Media" },
  { id: "banners", label: "Hero Banners" },
  { id: "gallery", label: "Campus & Gallery" },
  { id: "branding", label: "Logos & Branding" },
  { id: "website", label: "General Pages" },
  { id: "downloads", label: "Brochures & Downloads" },
  { id: "disclosures", label: "Mandatory Disclosures" },
  { id: "videos", label: "Videos" },
] as const;

const ASPECT_PRESETS = [
  { id: "free", label: "Original Aspect", ratio: null },
  { id: "16:9", label: "16:9 Hero Banner", ratio: 16 / 9 },
  { id: "4:3", label: "4:3 Campus Card", ratio: 4 / 3 },
  { id: "1:1", label: "1:1 Square / Logo", ratio: 1 },
  { id: "3:4", label: "3:4 Portrait", ratio: 3 / 4 },
] as const;

function formatBytes(raw: number | string): string {
  const bytes = Number(raw || 0);
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ImageDimensionsTag({ src, mimeType }: { src: string; mimeType: string }) {
  const [dims, setDims] = useState<string | null>(null);
  if (!mimeType.startsWith("image/")) return null;
  return (
    <>
      <img
        src={src}
        alt=""
        className="hidden"
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth > 0) {
            setDims(`${img.naturalWidth}×${img.naturalHeight}px`);
          }
        }}
      />
      {dims ? <span className="text-[11px] text-muted-foreground">{dims}</span> : null}
    </>
  );
}

export function MediaLibraryPortalClient({
  initialItems,
  initialSummary,
  basePath,
}: {
  initialItems: EnrichedMediaAssetItem[];
  initialSummary: {
    totalBytes: number;
    totalFiles: number;
    approvedFiles: number;
    duplicateCount: number;
  };
  basePath: "/website" | "/portal/website";
}) {
  const [items, setItems] = useState<EnrichedMediaAssetItem[]>(initialItems);
  const [summary, setSummary] = useState(initialSummary);

  const [folder, setFolder] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "image" | "pdf" | "duplicates">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(initialItems[0]?.assetId ?? null);

  // Upload states
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadFolder, setUploadFolder] = useState<string>("gallery");
  const [uploadAltPrefix, setUploadAltPrefix] = useState("");
  const [uploadApprovePublic, setUploadApprovePublic] = useState(true);
  const [compressBeforeUpload, setCompressBeforeUpload] = useState(true);
  const [uploading, setUploading] = useState(false);

  // Rename / Alt edit states
  const [editingMetaId, setEditingMetaId] = useState<string | null>(null);
  const [metaFilename, setMetaFilename] = useState("");
  const [metaAltText, setMetaAltText] = useState("");
  const [metaCategory, setMetaCategory] = useState("website");

  // Crop & Replace modal states
  const [cropAsset, setCropAsset] = useState<EnrichedMediaAssetItem | null>(null);
  const [cropAspect, setCropAspect] = useState<(typeof ASPECT_PRESETS)[number]["id"]>("16:9");
  const [cropQuality, setCropQuality] = useState(0.84);
  const [cropMaxWidth, setCropMaxWidth] = useState(1440);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "danger" | "info"; text: string } | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (folder !== "all" && item.category !== folder) return false;
      if (typeFilter === "image" && !item.mimeType.startsWith("image/")) return false;
      if (typeFilter === "pdf" && item.mimeType !== "application/pdf") return false;
      if (typeFilter === "duplicates" && !item.duplicateOfAssetId) return false;
      if (!q) return true;
      return (
        item.filename.toLowerCase().includes(q) ||
        item.altText.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [folder, items, searchQuery, typeFilter]);

  const selectedAsset =
    items.find((i) => i.assetId === selectedAssetId) ?? filteredItems[0] ?? null;

  async function compressImageFile(file: File): Promise<File> {
    if (!compressBeforeUpload || !file.type.startsWith("image/") || file.type === "image/x-icon" || file.size < 180_000) {
      return file;
    }
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1800;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve(file);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const outMime = file.type === "image/png" ? "image/webp" : "image/jpeg";
          canvas.toBlob(
            (blob) => {
              URL.revokeObjectURL(url);
              if (blob && blob.size < file.size) {
                resolve(new File([blob], file.name.replace(/\.[^.]+$/, outMime === "image/webp" ? ".webp" : ".jpg"), { type: outMime }));
              } else {
                resolve(file);
              }
            },
            outMime,
            0.85,
          );
        } catch {
          URL.revokeObjectURL(url);
          resolve(file);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });
  }

  async function reloadFromServer() {
    const res = await fetch("/api/v1/school/website/media?enriched=1", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: EnrichedMediaAssetItem[] | { items: EnrichedMediaAssetItem[]; storageSummary: typeof initialSummary };
      };
      if (json.data && !Array.isArray(json.data) && json.data.items) {
        setItems(json.data.items);
        setSummary(json.data.storageSummary);
        return;
      }
    }
    window.location.reload();
  }

  async function handleMultiUpload(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0) return;
    setUploading(true);
    setFeedback(null);
    let successCount = 0;
    const errors: string[] = [];

    for (const rawFile of list) {
      try {
        const processed = await compressImageFile(rawFile);
        const form = new FormData();
        form.set("file", processed);
        form.set("category", uploadFolder);
        form.set("altText", uploadAltPrefix.trim() || rawFile.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
        form.set("consentStatus", uploadApprovePublic ? "NOT_REQUIRED" : "PENDING");
        form.set("approvedForPublic", String(uploadApprovePublic));

        const res = await fetch("/api/v1/school/website/media", {
          method: "POST",
          body: form,
        });
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        if (!res.ok) {
          errors.push(`${rawFile.name}: ${json.error?.message ?? "Upload failed"}`);
        } else {
          successCount += 1;
        }
      } catch (err) {
        errors.push(`${rawFile.name}: ${err instanceof Error ? err.message : "Upload error"}`);
      }
    }

    setUploading(false);
    if (successCount > 0) {
      setFeedback({
        type: errors.length > 0 ? "info" : "success",
        text:
          errors.length > 0
            ? `Uploaded ${successCount} file(s). Some failed: ${errors.join("; ")}`
            : `Uploaded ${successCount} file(s) safely to school media library.`,
      });
      await reloadFromServer();
    } else if (errors.length > 0) {
      setFeedback({ type: "danger", text: errors.join("; ") });
    }
  }

  async function handleSaveMetadata(asset: EnrichedMediaAssetItem) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/school/website/media/${asset.assetId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          filename: metaFilename.trim() || asset.filename,
          altText: metaAltText.trim(),
          category: metaCategory,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Failed to update file metadata.");
      setItems((prev) =>
        prev.map((row) =>
          row.assetId === asset.assetId
            ? {
                ...row,
                filename: metaFilename.trim() || row.filename,
                altText: metaAltText.trim(),
                category: metaCategory,
              }
            : row,
        ),
      );
      setEditingMetaId(null);
      setFeedback({ type: "success", text: "Updated file name, folder, and alternative text." });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Update failed." });
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePublicApproval(asset: EnrichedMediaAssetItem) {
    setBusy(true);
    setFeedback(null);
    const nextApproved = !asset.approvedForPublic;
    try {
      const res = await fetch(`/api/v1/school/website/media/${asset.assetId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          approvedForPublic: nextApproved,
          consentStatus: nextApproved ? "VERIFIED" : "PENDING",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Failed to update public approval.");
      setItems((prev) =>
        prev.map((row) =>
          row.assetId === asset.assetId
            ? {
                ...row,
                approvedForPublic: nextApproved,
                consentStatus: nextApproved ? "VERIFIED" : "PENDING",
              }
            : row,
        ),
      );
      setFeedback({
        type: "success",
        text: nextApproved ? `Approved "${asset.filename}" for public website display.` : `Set "${asset.filename}" to Draft Only.`,
      });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Failed to toggle approval." });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(asset: EnrichedMediaAssetItem) {
    if (asset.usedInPublishedRelease || asset.usageCount > 0) {
      setFeedback({
        type: "danger",
        text: `"${asset.filename}" is currently used in ${asset.usedInDraftPages.length} page(s)${
          asset.usedInPublishedRelease ? " and your live published release" : ""
        }. Remove references before deleting.`,
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/school/website/media/${asset.assetId}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Delete failed.");
      setItems((prev) => prev.filter((row) => row.assetId !== asset.assetId));
      setFeedback({ type: "success", text: `Deleted "${asset.filename}" cleanly.` });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Delete failed." });
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyCropAndReplace(asNewCopy: boolean) {
    if (!cropAsset) return;
    setBusy(true);
    setFeedback(null);
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Could not load image into crop canvas."));
        img.src = cropAsset.publicUrl;
      });

      const preset = ASPECT_PRESETS.find((p) => p.id === cropAspect);
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      let sx = 0;
      let sy = 0;
      let sw = srcW;
      let sh = srcH;
      if (preset?.ratio) {
        const currentRatio = srcW / srcH;
        if (currentRatio > preset.ratio) {
          sw = Math.round(srcH * preset.ratio);
          sx = Math.round((srcW - sw) / 2);
        } else {
          sh = Math.round(srcW / preset.ratio);
          sy = Math.round((srcH - sh) / 2);
        }
      }

      const scale = Math.min(1, cropMaxWidth / Math.max(1, sw));
      const dw = Math.max(1, Math.round(sw * scale));
      const dh = Math.max(1, Math.round(sh * scale));

      const canvas = document.createElement("canvas");
      canvas.width = dw;
      canvas.height = dh;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Browser 2D canvas unavailable.");
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

      const outType = cropAsset.mimeType === "image/png" ? "image/png" : "image/jpeg";
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, outType, cropQuality),
      );
      if (!blob) throw new Error("Failed to export cropped image.");

      const file = new File([blob], cropAsset.filename, { type: outType });
      const form = new FormData();
      form.set("file", file);

      if (asNewCopy) {
        form.set("category", cropAsset.category);
        form.set("altText", cropAsset.altText || cropAsset.filename);
        form.set("consentStatus", "NOT_REQUIRED");
        form.set("approvedForPublic", "true");
        const res = await fetch("/api/v1/school/website/media", { method: "POST", body: form });
        if (!res.ok) throw new Error("Failed to save cropped copy.");
        setFeedback({ type: "success", text: `Saved cropped copy of "${cropAsset.filename}".` });
      } else {
        const res = await fetch(`/api/v1/school/website/media/${cropAsset.assetId}`, {
          method: "PUT",
          body: form,
        });
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        if (!res.ok) throw new Error(json.error?.message ?? "Failed to replace asset image.");
        setFeedback({
          type: "success",
          text: `Replaced "${cropAsset.filename}" (${dw}×${dh}px, ${formatBytes(blob.size)}) everywhere it is used.`,
        });
      }

      setCropAsset(null);
      await reloadFromServer();
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Crop operation failed." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <InlineAlert
          variant={feedback.type}
          title={feedback.type === "success" ? "Media Updated" : "Media Notice"}
          description={feedback.text}
        />
      ) : null}

      {/* Storage Overview Strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground">Total Media Files</div>
            <div className="mt-1 text-2xl font-bold">{summary.totalFiles}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground">Public Website Ready</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600">{summary.approvedFiles}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground">VPS Local Storage Used</div>
            <div className="mt-1 text-2xl font-bold">{formatBytes(summary.totalBytes)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground">Exact SHA-256 Duplicates</div>
            <div className="mt-1 text-2xl font-bold text-amber-600">{summary.duplicateCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Drag & Drop Multi-File Upload Zone */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UploadCloud size={17} aria-hidden="true" />
            Upload School Photos, Banners &amp; Documents
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Drag &amp; drop multiple files or browse. Automatically optimizes oversized photos cleanly on-device using local VPS storage.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="media-upload-folder">Target Folder</Label>
              <NativeSelect
                id="media-upload-folder"
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
              >
                {FOLDERS.filter((f) => f.id !== "all").map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label htmlFor="media-upload-alt">Default Alt Text Description</Label>
              <Input
                id="media-upload-alt"
                placeholder="e.g., Sunrise Campus Science Lab"
                value={uploadAltPrefix}
                onChange={(e) => setUploadAltPrefix(e.target.value)}
              />
            </div>
            <div className="flex flex-col justify-end gap-2 pb-1 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border accent-primary"
                  checked={compressBeforeUpload}
                  onChange={(e) => setCompressBeforeUpload(e.target.checked)}
                />
                Smart web compression before upload
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border accent-primary"
                  checked={uploadApprovePublic}
                  onChange={(e) => setUploadApprovePublic(e.target.checked)}
                />
                Verified non-restricted public school asset
              </label>
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.length) {
                void handleMultiUpload(e.dataTransfer.files);
              }
            }}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              dragActive ? "border-primary bg-primary/5" : "border-border bg-muted/20 hover:bg-muted/30"
            }`}
            data-testid="media-dropzone"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif,image/x-icon,application/pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) void handleMultiUpload(e.target.files);
                e.target.value = "";
              }}
            />
            <p className="text-sm font-medium">
              {uploading ? "Optimizing & uploading files..." : "Drag & drop PNG, JPG, WebP, or PDF files here"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Max 10 MB per file · EXIF GPS metadata automatically stripped for privacy.
            </p>
            <Button
              type="button"
              size="sm"
              className="mt-3"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? "Uploading..." : "Select Files from Computer"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Filter & View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              placeholder="Search filename, alt text, or folder..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-60 pl-8"
            />
          </div>
          <NativeSelect
            aria-label="Filter by folder"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            className="w-44"
          >
            {FOLDERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Filter by file type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="w-40"
          >
            <option value="all">All File Types</option>
            <option value="image">Images Only</option>
            <option value="pdf">PDF Documents</option>
            <option value="duplicates">Potential Duplicates</option>
          </NativeSelect>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
          <Button
            type="button"
            size="sm"
            variant={viewMode === "grid" ? "primary" : "outline"}
            onClick={() => setViewMode("grid")}
          >
            <Grid size={13} className="mr-1" aria-hidden="true" />
            Grid
          </Button>
          <Button
            type="button"
            size="sm"
            variant={viewMode === "list" ? "primary" : "outline"}
            onClick={() => setViewMode("list")}
          >
            <List size={13} className="mr-1" aria-hidden="true" />
            List
          </Button>
        </div>
      </div>

      {/* Main Content + Inspector */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {filteredItems.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                <FolderOpen size={24} className="mx-auto mb-2 opacity-60" aria-hidden="true" />
                No media files match this filter. Upload photos or clear filters above.
              </CardContent>
            </Card>
          ) : viewMode === "grid" ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((asset) => {
                const isSelected = selectedAsset?.assetId === asset.assetId;
                return (
                  <Card
                    key={asset.assetId}
                    className={`cursor-pointer overflow-hidden transition-all ${
                      isSelected ? "ring-2 ring-primary" : "hover:border-primary/50"
                    }`}
                    onClick={() => setSelectedAssetId(asset.assetId)}
                  >
                    <div className="relative h-36 bg-muted/40 flex items-center justify-center overflow-hidden">
                      {asset.mimeType.startsWith("image/") ? (
                        <img
                          src={asset.publicUrl}
                          alt={asset.altText || asset.filename}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-muted-foreground">
                          <FileText size={28} aria-hidden="true" />
                          <span className="text-[11px] font-medium">PDF Document</span>
                        </div>
                      )}
                      {asset.duplicateOfAssetId ? (
                        <Badge variant="warning" className="absolute right-2 top-2 text-[10px]">
                          Duplicate
                        </Badge>
                      ) : null}
                    </div>
                    <CardContent className="p-3 space-y-1.5">
                      <div className="truncate text-xs font-semibold" title={asset.filename}>
                        {asset.filename}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                        <span>{formatBytes(asset.sizeBytes)}</span>
                        <Badge variant={asset.approvedForPublic ? "success" : "warning"}>
                          {asset.approvedForPublic ? "Public" : "Draft"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{asset.category}</span>
                        <span>Used: {asset.usageCount}</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredItems.map((asset) => (
                <Card
                  key={asset.assetId}
                  className={`cursor-pointer ${
                    selectedAsset?.assetId === asset.assetId ? "ring-2 ring-primary" : ""
                  }`}
                  onClick={() => setSelectedAssetId(asset.assetId)}
                >
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {asset.mimeType.startsWith("image/") ? (
                        <img
                          src={asset.publicUrl}
                          alt={asset.altText || asset.filename}
                          className="h-12 w-12 rounded-md border border-border object-cover shrink-0"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-md border border-border bg-muted grid place-items-center shrink-0">
                          <FileText size={18} aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{asset.filename}</div>
                        <div className="text-xs text-muted-foreground">
                          {asset.category} · {formatBytes(asset.sizeBytes)} · Uploaded{" "}
                          {new Date(asset.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={asset.approvedForPublic ? "success" : "warning"}>
                        {asset.approvedForPublic ? "Public Ready" : "Pending"}
                      </Badge>
                      <Badge variant="outline">Usage: {asset.usageCount}</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Selected Asset Inspector */}
        <div>
          {selectedAsset ? (
            <Card className="sticky top-6">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ImageIcon size={16} aria-hidden="true" />
                  Asset Details &amp; Usage
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-border bg-muted/30 p-2 text-center">
                  {selectedAsset.mimeType.startsWith("image/") ? (
                    <img
                      src={selectedAsset.publicUrl}
                      alt={selectedAsset.altText || selectedAsset.filename}
                      className="mx-auto max-h-48 rounded object-contain"
                    />
                  ) : (
                    <div className="py-6 text-xs text-muted-foreground">PDF Preview Ready</div>
                  )}
                </div>

                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-sm break-all">{selectedAsset.filename}</div>
                  <div className="flex flex-wrap gap-2 text-muted-foreground">
                    <span>{formatBytes(selectedAsset.sizeBytes)}</span>
                    <ImageDimensionsTag src={selectedAsset.publicUrl} mimeType={selectedAsset.mimeType} />
                    <span>{new Date(selectedAsset.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="pt-1">
                    <span className="font-medium">Alt Text: </span>
                    <span className={selectedAsset.altText ? "text-foreground" : "text-amber-600"}>
                      {selectedAsset.altText || "Missing alt text (recommended for accessibility & SEO)"}
                    </span>
                  </div>
                </div>

                {selectedAsset.duplicateOfAssetId ? (
                  <div className="rounded-md border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 flex gap-2">
                    <Copy size={14} className="shrink-0" aria-hidden="true" />
                    <span>Duplicate SHA-256 content already exists in your library. Consider keeping one copy.</span>
                  </div>
                ) : null}

                {/* Website Usage Panel */}
                <div className="rounded-lg border border-border p-3 space-y-1.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Layers size={13} aria-hidden="true" />
                    Where this asset is used
                  </div>
                  {selectedAsset.usageCount === 0 ? (
                    <p className="text-muted-foreground">Not currently referenced on any draft or published page.</p>
                  ) : (
                    <ul className="space-y-1 text-muted-foreground">
                      {selectedAsset.usedInBranding ? <li>• School Branding / Header Logo / Favicon</li> : null}
                      {selectedAsset.usedInPublishedRelease ? (
                        <li className="text-emerald-700 font-medium">• Active Published Website Release</li>
                      ) : null}
                      {selectedAsset.usedInDraftPages.map((p) => (
                        <li key={p.pageId}>
                          • Draft Page:{" "}
                          <a href={`${basePath}/builder/${p.pageId}`} className="underline text-primary">
                            {p.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2">
                  {selectedAsset.mimeType.startsWith("image/") ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setCropAsset(selectedAsset)}
                    >
                      <Crop size={13} className="mr-1" aria-hidden="true" />
                      Crop &amp; Replace
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingMetaId(
                        editingMetaId === selectedAsset.assetId ? null : selectedAsset.assetId,
                      );
                      setMetaFilename(selectedAsset.filename);
                      setMetaAltText(selectedAsset.altText);
                      setMetaCategory(selectedAsset.category);
                    }}
                  >
                    <Edit3 size={13} className="mr-1" aria-hidden="true" />
                    Rename &amp; Alt
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => handleTogglePublicApproval(selectedAsset)}
                  >
                    {selectedAsset.approvedForPublic ? (
                      <>
                        <ShieldAlert size={13} className="mr-1" aria-hidden="true" />
                        Set Draft Only
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={13} className="mr-1 text-emerald-600" aria-hidden="true" />
                        Approve Public
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => handleDelete(selectedAsset)}
                    title={
                      selectedAsset.usageCount > 0
                        ? "Protected: Asset is currently in use on website pages or published release"
                        : "Delete unused asset"
                    }
                  >
                    <Trash2 size={13} className="mr-1 text-destructive" aria-hidden="true" />
                    Delete
                  </Button>
                </div>

                {editingMetaId === selectedAsset.assetId ? (
                  <div className="space-y-2.5 rounded-lg border border-border p-3 bg-muted/20">
                    <div className="space-y-1">
                      <Label>File Name</Label>
                      <Input value={metaFilename} onChange={(e) => setMetaFilename(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label>Folder Category</Label>
                      <NativeSelect value={metaCategory} onChange={(e) => setMetaCategory(e.target.value)}>
                        {FOLDERS.filter((f) => f.id !== "all").map((f) => (
                          <option key={f.id} value={f.id}>{f.label}</option>
                        ))}
                      </NativeSelect>
                    </div>
                    <div className="space-y-1">
                      <Label>Alt Text (Accessibility &amp; SEO)</Label>
                      <Input value={metaAltText} onChange={(e) => setMetaAltText(e.target.value)} />
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" size="sm" disabled={busy} onClick={() => handleSaveMetadata(selectedAsset)}>
                        Save Info
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setEditingMetaId(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-xs text-muted-foreground">
                Select any file to view image dimensions, usage locations, alt text, crop controls, or deletion guard.
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Image Crop, Aspect Ratio & Compression Modal */}
      {cropAsset ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-label="Crop and compress image">
          <Card className="w-full max-w-xl">
            <CardHeader className="flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Crop, Resize &amp; Compress: {cropAsset.filename}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Choose a school-ready aspect ratio and compress cleanly in your browser using zero external APIs.
                </p>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={() => setCropAsset(null)}>
                <X size={14} aria-hidden="true" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/30 p-3 flex justify-center">
                <img
                  src={cropAsset.publicUrl}
                  alt={cropAsset.altText || cropAsset.filename}
                  className="max-h-56 rounded object-cover"
                  style={
                    ASPECT_PRESETS.find((p) => p.id === cropAspect)?.ratio
                      ? { aspectRatio: String(ASPECT_PRESETS.find((p) => p.id === cropAspect)!.ratio) }
                      : undefined
                  }
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>Aspect Ratio Preset</Label>
                  <NativeSelect
                    value={cropAspect}
                    onChange={(e) => setCropAspect(e.target.value as typeof cropAspect)}
                  >
                    {ASPECT_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Max Width (px)</Label>
                  <NativeSelect
                    value={String(cropMaxWidth)}
                    onChange={(e) => setCropMaxWidth(Number(e.target.value))}
                  >
                    <option value="1920">1920px (Hero HD)</option>
                    <option value="1440">1440px (Banner)</option>
                    <option value="1024">1024px (Standard)</option>
                    <option value="800">800px (Card / Gallery)</option>
                    <option value="512">512px (Logo / Portrait)</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Compression ({Math.round(cropQuality * 100)}%)</Label>
                  <input
                    type="range"
                    min={0.5}
                    max={0.95}
                    step={0.05}
                    value={cropQuality}
                    onChange={(e) => setCropQuality(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-2.5 text-xs text-muted-foreground flex items-center gap-2">
                <AlertTriangle size={14} className="text-amber-600 shrink-0" aria-hidden="true" />
                <span>
                  &ldquo;Replace In-Place&rdquo; updates this image everywhere it is used across draft pages without breaking asset links.
                </span>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleApplyCropAndReplace(true)}
                >
                  Save as New Copy
                </Button>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => handleApplyCropAndReplace(false)}
                >
                  <RefreshCw size={13} className="mr-1" aria-hidden="true" />
                  {busy ? "Processing..." : "Replace Image In-Place"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
