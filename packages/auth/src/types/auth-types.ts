export interface PublicSchoolDiscovery {
  name: string;
  schoolCode: string;
  logoUrl: string | null;
  supportedLoginMethods: readonly ("school-code" | "school-domain" | "email")[];
}

export interface AuthenticatedSession {
  sessionId: string;
  rawSessionToken: string;
  accessToken: string | null;
  rawRefreshToken: string | null;
  expiresAt: Date;
  absoluteExpiresAt: Date;
  userId: string;
  schoolId: string | null;
  membershipId: string | null;
  branchId: string | null;
  authenticationLevel: "PASSWORD" | "TWO_FACTOR" | "REAUTHENTICATED";
}
