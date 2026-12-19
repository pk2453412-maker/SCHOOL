import { describe, expect, it, vi } from "vitest";
import { submitAttendanceAfterDraftSaved } from "./attendance-submission";

describe("attendance submission persistence gate", () => {
  it("does not submit when the draft could not be persisted", async () => {
    const saveDraft = vi.fn(async () => null);
    const submit = vi.fn(async () => undefined);

    await expect(submitAttendanceAfterDraftSaved(saveDraft, submit)).resolves.toBe(false);
    expect(saveDraft).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
  });

  it("does not submit when draft persistence throws", async () => {
    const saveDraft = vi.fn(async () => {
      throw new Error("write failed");
    });
    const submit = vi.fn(async () => undefined);

    await expect(submitAttendanceAfterDraftSaved(saveDraft, submit)).rejects.toThrow("write failed");
    expect(submit).not.toHaveBeenCalled();
  });

  it("submits after draft persistence succeeds", async () => {
    const saveDraft = vi.fn(async () => "persisted-session");
    const submit = vi.fn(async () => undefined);

    await expect(submitAttendanceAfterDraftSaved(saveDraft, submit)).resolves.toBe(true);
    expect(saveDraft).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledWith("persisted-session");
  });
});
