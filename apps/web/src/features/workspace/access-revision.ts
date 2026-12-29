type Access = {
  policyVersion: number;
  planVersion?: number;
  roleIds: string[];
  enabledFeatures: string[];
};
export function accessRevision(membershipId: string, access: Access) {
  return JSON.stringify([
    membershipId,
    access.policyVersion,
    access.planVersion ?? 0,
    [...access.roleIds].sort(),
    [...access.enabledFeatures].sort(),
  ]);
}
