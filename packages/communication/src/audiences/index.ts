export type AudienceScope =
  | "WHOLE_SCHOOL"
  | "BRANCH"
  | "CLASS"
  | "SECTION"
  | "TEACHING_GROUP"
  | "DEPARTMENT"
  | "TRANSPORT_ROUTE"
  | "HOSTEL"
  | "CUSTOM_SELECTION";

export interface AudienceAuthorizationInput {
  scope: AudienceScope;
  canSendSchoolWide: boolean;
  canSendBulk: boolean;
  allowedBranchIds?: string[];
  requestedBranchId?: string;
  allowedSectionIds?: string[];
  requestedSectionIds?: string[];
}

export function assertAudienceScopeAuthorized(input: AudienceAuthorizationInput): void {
  if (!input.canSendBulk) {
    throw new Error("Actor lacks permission to dispatch bulk audience campaigns.");
  }
  if (input.scope === "WHOLE_SCHOOL" && !input.canSendSchoolWide) {
    throw new Error(
      "School-wide messaging requires school.communication.send_school_wide permission.",
    );
  }
  if (
    input.scope === "BRANCH" &&
    !input.canSendSchoolWide &&
    input.requestedBranchId &&
    input.allowedBranchIds &&
    !input.allowedBranchIds.includes(input.requestedBranchId)
  ) {
    throw new Error("Actor is not authorized to message another school branch.");
  }
  if (
    (input.scope === "CLASS" || input.scope === "SECTION") &&
    !input.canSendSchoolWide &&
    input.allowedSectionIds &&
    input.requestedSectionIds &&
    input.requestedSectionIds.some((id) => !input.allowedSectionIds!.includes(id))
  ) {
    throw new Error("Teacher/staff may only message sections or teaching groups they are assigned to.");
  }
}
