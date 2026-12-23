export function readMobilePortalSelection(schoolCode: unknown, portalModule: unknown) {
  if (typeof schoolCode !== "string" || !/^[a-z0-9][a-z0-9_-]{0,31}$/i.test(schoolCode)) {
    return null;
  }
  if (typeof portalModule !== "string" || !/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(portalModule)) {
    return null;
  }
  return { schoolCode: schoolCode.toUpperCase(), portalModule };
}

export function mobilePortalQuery(selection: NonNullable<ReturnType<typeof readMobilePortalSelection>>) {
  return new URLSearchParams(selection).toString();
}
