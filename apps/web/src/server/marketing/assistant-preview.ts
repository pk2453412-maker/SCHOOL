import "server-only";
import { generateAnswer } from "./assistant-gemini";

export function isLocalPreview(host: string | null) {
  return (
    process.env.NODE_ENV === "development" &&
    /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host ?? "")
  );
}

// This dev-only endpoint never takes a prompt, chat history or contact data.
export async function previewAnswer(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (!isLocalPreview(host) || (origin !== "http://" + host && origin !== "https://" + host)) {
    return new Response(null, { status: 404 });
  }

  const params = new URL(request.url).searchParams;
  const topic = params.get("topic");
  const language = params.get("language");
  if (!topic || (language !== "en" && language !== "hi" && language !== "hinglish")) {
    return new Response(null, { status: 400 });
  }

  const result = await generateAnswer(topic, language);
  if (result.status === 200)
    return Response.json({ answer: result.answer }, { headers: { "Cache-Control": "no-store" } });
  return new Response(null, {
    status: result.status,
    headers: result.retry ? { "Retry-After": String(result.retry) } : undefined,
  });
}
