import { ImageResponse } from "next/og";
import { createElement } from "react";

export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  if (size !== "192.png" && size !== "512.png" && size !== "180.png") return new Response(null, { status: 404 });
  const dimension = Number.parseInt(size, 10);
  const logo = createElement("svg", { width: dimension, height: dimension, xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 64 64" },
    createElement("rect", { width: 64, height: 64, rx: 14, fill: "#0f172a" }),
    createElement("path", { d: "M13 43 27 16h10l14 27H39l-2-5H27l-2 5Zm17-13h4l-2-5Z", fill: "#fff" }),
    createElement("path", { d: "M45 47h6v4h-6z", fill: "#38bdf8" }),
  );
  return new ImageResponse(logo, { width: dimension, height: dimension, headers: { "Cache-Control": "public, max-age=86400" } });
}
