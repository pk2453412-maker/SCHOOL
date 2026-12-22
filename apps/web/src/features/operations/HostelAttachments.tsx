"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Input } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";

type FileSummary = { id: string; originalFilename: string; mimeType: string };
const endpoint = "/api/v1/school/hostel/workspace/files";

export function HostelAttachments({ recordId, language }: { recordId: string; language: string }) {
  const translate = (en: string, hi: string) => (language === "hi" ? hi : en);
  const [files, setFiles] = useState<FileSummary[]>([]);
  const [selected, setSelected] = useState<File>();
  const [preview, setPreview] = useState<{ url: string; title: string; mimeType: string }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setFiles(
          (
            await portalApi.get<{ files: FileSummary[] }>(endpoint + "?recordId=" + recordId, {
              signal,
            })
          ).files,
        );
      } catch (cause) {
        if (!signal?.aborted) setError((cause as Error).message);
      }
    },
    [recordId],
  );
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => list(controller.signal));
    return () => controller.abort();
  }, [list]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  async function upload() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      if (selected.size > 3 * 1024 * 1024)
        throw new Error(translate("Maximum file size is 3 MB.", "फ़ाइल का अधिकतम आकार 3 MB है।"));
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = reject;
        reader.readAsDataURL(selected);
      });
      await portalApi.post(endpoint, {
        recordId,
        fileName: selected.name,
        mimeType: selected.type,
        base64Data,
      });
      setSelected(undefined);
      await list();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function open(file: FileSummary) {
    setError("");
    setBusy(true);
    try {
      const result = await portalApi.get<{ base64Data: string }>(
        endpoint + "?" + new URLSearchParams({ recordId, fileId: file.id }),
      );
      const bytes = Uint8Array.from(atob(result.base64Data), (character) =>
        character.charCodeAt(0),
      );
      setPreview({
        title: file.originalFilename,
        mimeType: file.mimeType,
        url: URL.createObjectURL(new Blob([bytes], { type: file.mimeType })),
      });
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-2 rounded-xl border p-3">
      <h3 className="font-medium">{translate("Private attachments", "निजी संलग्नक")}</h3>
      {error && <p role="alert">{error}</p>}
      <Input
        aria-label={translate("Choose attachment", "संलग्नक चुनें")}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        onChange={(event) => setSelected(event.target.files?.[0])}
      />
      <Button type="button" disabled={!selected || busy} onClick={() => void upload()}>
        {translate("Upload", "अपलोड करें")}
      </Button>
      <ul className="space-y-2">
        {files.map((file) => (
          <li key={file.id}>
            <Button type="button" disabled={busy} variant="outline" onClick={() => void open(file)}>
              {file.originalFilename}
            </Button>
          </li>
        ))}
      </ul>
      {preview && (
        <div className="space-y-2">
          {preview.mimeType.startsWith("image/") ? (
            // The URL references an authenticated in-memory blob and is revoked on close.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview.url}
              alt={preview.title}
              className="max-h-72 max-w-full object-contain"
            />
          ) : (
            <a className="underline" href={preview.url} target="_blank" rel="noreferrer">
              {translate("Open PDF", "PDF खोलें")}
            </a>
          )}
          <Button type="button" variant="outline" onClick={() => setPreview(undefined)}>
            {translate("Close preview", "पूर्वावलोकन बंद करें")}
          </Button>
        </div>
      )}
    </section>
  );
}
