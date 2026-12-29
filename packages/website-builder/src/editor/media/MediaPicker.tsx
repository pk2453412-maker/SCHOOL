"use client";

import { CheckCircle2, ImagePlus, Search, X } from "lucide-react";
import { useState } from "react";
import { useWebsiteEditorStore } from "../store/editor-context";
import type { EditorMediaAssetRecord } from "../store/editor-types";

export function MediaPickerPanel({
  onSelectAsset,
  onUploadFile,
  onClose,
}: {
  onSelectAsset?: (assetId: string) => void;
  onUploadFile?: (file: File, category: string, altText: string) => Promise<EditorMediaAssetRecord | null>;
  onClose?: () => void;
}) {
  const mediaLibrary = useWebsiteEditorStore((s) => s.mediaLibrary);
  const entitlements = useWebsiteEditorStore((s) => s.entitlements);
  const permissions = useWebsiteEditorStore((s) => s.permissions);
  const upsertMediaAsset = useWebsiteEditorStore((s) => s.upsertMediaAsset);

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [altText, setAltText] = useState("");

  const filtered = mediaLibrary.filter((item) => {
    const matchesCategory = categoryFilter === "all" || item.category === categoryFilter;
    const matchesQuery =
      !query.trim() ||
      item.filename.toLowerCase().includes(query.toLowerCase()) ||
      item.alt.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  const storagePct =
    entitlements.storageLimitBytes !== null && entitlements.storageLimitBytes > 0
      ? Math.min(100, Math.round((entitlements.storageUsedBytes / entitlements.storageLimitBytes) * 100))
      : entitlements.storageLimitBytes === 0 ? 100 : 0;

  const handleFileChange = async (file: File | undefined) => {
    if (!file || !onUploadFile) return;
    if (entitlements.storageLimitBytes !== null && entitlements.storageUsedBytes + file.size > entitlements.storageLimitBytes) {
      setUploadError("School storage quota exceeded. Upgrade plan or remove unused draft files.");
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const uploaded = await onUploadFile(
        file,
        categoryFilter === "all" ? "CAMPUS" : categoryFilter,
        altText || file.name.replace(/\.[^.]+$/, ""),
      );
      if (uploaded) {
        upsertMediaAsset(uploaded);
        setAltText("");
        if (onSelectAsset) {
          onSelectAsset(uploaded.assetId);
        }
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontWeight: 600 }}>VPS Approved Media Library</div>
        {onClose ? (
          <button
            type="button"
            className="wb-btn wb-btn-icon"
            onClick={onClose}
            aria-label="Close media picker"
          >
            <X size={14} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="wb-card" style={{ display: "grid", gap: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
          <span>Storage usage {entitlements.storageLimitBytes === null ? "" : "(" + storagePct + "%)"}</span>
          <span>
            {Math.round(entitlements.storageUsedBytes / (1024 * 1024))} MiB /{" "}
            {entitlements.storageLimitBytes === null ? "Unlimited" : Math.round(entitlements.storageLimitBytes / (1024 * 1024)) + " MiB"}
          </span>
        </div>
        <div
          style={{
            height: 5,
            borderRadius: 99,
            background: "var(--wb-border)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${storagePct}%`,
              background: storagePct > 90 ? "var(--wb-danger)" : "var(--wb-accent)",
            }}
          />
        </div>
      </div>

      {permissions.canManageMedia && onUploadFile ? (
        <div className="wb-card" style={{ display: "grid", gap: 6 }}>
          <label className="wb-label" style={{ marginBottom: 0 }}>
            Upload School Image (VPS Storage)
          </label>
          <input
            type="text"
            className="wb-input"
            placeholder="Descriptive alternative text (accessibility)"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
          />
          <label className="wb-btn wb-btn-primary" style={{ justifyContent: "center" }}>
            <ImagePlus size={13} aria-hidden="true" />
            <span>{uploading ? "Uploading…" : "Upload WebP / PNG / JPEG"}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              style={{ display: "none" }}
              disabled={uploading}
              onChange={(e) => void handleFileChange(e.target.files?.[0])}
            />
          </label>
          {uploadError ? (
            <div role="alert" style={{ fontSize: 11, color: "var(--wb-danger)" }}>
              {uploadError}
            </div>
          ) : null}
        </div>
      ) : null}

      <div style={{ display: "flex", gap: 6 }}>
        <div style={{ position: "relative", flex: 1 }}>
          <Search
            size={13}
            style={{ position: "absolute", left: 8, top: 9, color: "var(--wb-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            className="wb-input"
            style={{ paddingLeft: 28 }}
            placeholder="Search filename or alt..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="wb-btn"
          onClick={() => setViewMode((v) => (v === "grid" ? "list" : "grid"))}
        >
          {viewMode === "grid" ? "List" : "Grid"}
        </button>
      </div>

      <select
        aria-label="Filter media category"
        className="wb-select"
        value={categoryFilter}
        onChange={(e) => setCategoryFilter(e.target.value)}
      >
        <option value="all">All Categories</option>
        <option value="HERO">Hero</option>
        <option value="CAMPUS">Campus</option>
        <option value="LOGO">Logos</option>
        <option value="STAFF">Approved Staff</option>
        <option value="GALLERY">Gallery</option>
      </select>

      {filtered.length === 0 ? (
        <div className="wb-card" style={{ textAlign: "center", color: "var(--wb-muted)" }}>
          No matching media found for this school. Private ERP files remain hidden.
        </div>
      ) : (
        <div
          style={
            viewMode === "grid"
              ? { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }
              : { display: "grid", gap: 6 }
          }
        >
          {filtered.map((item) => (
            <button
              key={item.assetId}
              type="button"
              className="wb-card"
              onClick={() => onSelectAsset?.(item.assetId)}
              style={{
                textAlign: "left",
                cursor: onSelectAsset ? "pointer" : "default",
                display: viewMode === "grid" ? "grid" : "flex",
                alignItems: "center",
                gap: 8,
                padding: 6,
              }}
            >
              <img
                src={item.variants?.thumb ?? item.url}
                alt={item.alt || item.filename}
                style={{
                  width: viewMode === "grid" ? "100%" : 48,
                  height: viewMode === "grid" ? 68 : 38,
                  objectFit: "cover",
                  borderRadius: 4,
                  background: "var(--wb-border)",
                }}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 11.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis" }}>
                  {item.filename}
                </div>
                <div style={{ fontSize: 10.5, color: "var(--wb-muted)", display: "flex", alignItems: "center", gap: 4 }}>
                  {item.approvedForPublic ? (
                    <CheckCircle2 size={11} style={{ color: "var(--wb-success)" }} aria-hidden="true" />
                  ) : null}
                  <span>{item.approvedForPublic ? "Public Ready" : "Draft Only"}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
