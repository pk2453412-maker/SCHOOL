import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { getQaArtifact } from "@/server/qa/control-center/data.service";

export const runtime = "nodejs";
export const GET = (request: Request, { params }: { params: Promise<{ artifactId: string }> }) => withQaApi(async (actor) => {
  const { artifactId } = await params;
  return getQaArtifact(actor, z.string().uuid().parse(artifactId));
}, request);
