/** Submit the exact register returned by the draft save. */
export async function submitAttendanceAfterDraftSaved(
  saveDraft: () => Promise<string | null>,
  submit: (sessionId: string) => Promise<void>,
): Promise<boolean> {
  const sessionId = await saveDraft();
  if (!sessionId) return false;
  await submit(sessionId);
  return true;
}
