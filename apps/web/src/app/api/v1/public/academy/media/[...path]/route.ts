import { stat, open } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";

const SAFE_MEDIA_SEGMENT = /^[a-z0-9._-]+$/i;
const ALLOWED_SUBDIRS = new Set(["videos", "thumbnails", "captions", "transcripts"]);

function resolveAcademyMediaMime(ext: string): string | null {
  switch (ext.toLowerCase()) {
    case ".mp4":
      return "video/mp4";
    case ".webm":
      return "video/webm";
    case ".vtt":
      return "text/vtt; charset=utf-8";
    case ".txt":
      return "text/plain; charset=utf-8";
    case ".webp":
      return "image/webp";
    case ".png":
      return "image/png";
    default:
      return null;
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const segments = (await context.params).path;
  if (!segments || segments.length !== 2) {
    return NextResponse.json({ error: "Invalid academy media path." }, { status: 400 });
  }

  const [subdir, fileName] = segments;
  if (
    !subdir ||
    !fileName ||
    !ALLOWED_SUBDIRS.has(subdir) ||
    !SAFE_MEDIA_SEGMENT.test(fileName) ||
    fileName.includes("..")
  ) {
    return NextResponse.json({ error: "Unsafe media path blocked." }, { status: 403 });
  }

  const mime = resolveAcademyMediaMime(path.extname(fileName));
  if (!mime) {
    return NextResponse.json({ error: "Unsupported media extension." }, { status: 403 });
  }

  const storageBase = path.resolve(process.cwd(), "storage", "public", "academy", subdir);
  const fullPath = path.resolve(storageBase, fileName);
  if (!fullPath.startsWith(storageBase + path.sep)) {
    return NextResponse.json({ error: "Path escape blocked." }, { status: 403 });
  }

  try {
    const info = await stat(fullPath);
    if (!info.isFile()) {
      return NextResponse.json({ error: "Media file not found." }, { status: 404 });
    }

    const totalSize = info.size;
    const rangeHeader = request.headers.get("range");
    if (rangeHeader && /^bytes=\d+-\d*$/.test(rangeHeader)) {
      const [startStr, endStr] = rangeHeader.replace("bytes=", "").split("-");
      const start = Number.parseInt(startStr!, 10);
      const end = endStr ? Math.min(totalSize - 1, Number.parseInt(endStr, 10)) : Math.min(totalSize - 1, start + 1_048_575);

      if (start >= totalSize || end < start) {
        return new NextResponse(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${totalSize}` },
        });
      }

      const chunkSize = end - start + 1;
      const fh = await open(fullPath, "r");
      try {
        const buf = Buffer.allocUnsafe(chunkSize);
        await fh.read(buf, 0, chunkSize, start);
        return new NextResponse(new Uint8Array(buf), {
          status: 206,
          headers: {
            "Content-Range": `bytes ${start}-${end}/${totalSize}`,
            "Accept-Ranges": "bytes",
            "Content-Length": String(chunkSize),
            "Content-Type": mime,
            "Cache-Control": "public, max-age=3600",
          },
        });
      } finally {
        await fh.close();
      }
    }

    const fh = await open(fullPath, "r");
    try {
      const buf = await fh.readFile();
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          "Accept-Ranges": "bytes",
          "Content-Length": String(totalSize),
          "Content-Type": mime,
          "Cache-Control": "public, max-age=3600",
        },
      });
    } finally {
      await fh.close();
    }
  } catch {
    return NextResponse.json({ error: "Academy media asset not available yet." }, { status: 404 });
  }
}
