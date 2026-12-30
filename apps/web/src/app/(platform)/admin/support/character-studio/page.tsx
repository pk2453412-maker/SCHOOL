import { AccessDeniedState } from "@arclivo/ui";
import { characterStudio, StudioError } from "@/server/platform/character-studio.service";
import { CharacterStudio } from "@/features/marketing/product-assistant/character/CharacterStudio";

export const dynamic = "force-dynamic";

export default async function CharacterStudioPage() {
  try {
    const state = await characterStudio();
    return <CharacterStudio state={state} />;
  } catch (error) {
    if (error instanceof StudioError) return <AccessDeniedState />;
    throw error;
  }
}
