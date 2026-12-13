export class AuthenticationError extends Error {
  constructor() {
    super("Invalid authentication details");
    this.name = "AuthenticationError";
  }
}

export class ChallengeRequiredError extends Error {
  constructor(
    public readonly challengeToken: string,
  ) {
    super("Additional authentication is required");
    this.name = "ChallengeRequiredError";
  }
}

export class AccountSecurityError extends Error {
  constructor() {
    super("This account is not available");
    this.name = "AccountSecurityError";
  }
}
