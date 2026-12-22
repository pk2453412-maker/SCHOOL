import React from "react";
import { Redirect } from "expo-router";

export default function VicePrincipalRedirectScreen() {
  return <Redirect href={"/(vice-principal)" as never} />;
}
