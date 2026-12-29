import { previewAnswer } from "@/server/marketing/assistant-preview";

export async function POST(request: Request) {
  return previewAnswer(request);
}
