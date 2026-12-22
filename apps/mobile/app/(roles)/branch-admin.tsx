import React from "react";
import { Redirect } from "expo-router";

export default function BranchAdminRedirectScreen() {
  return <Redirect href={"/(branch)" as never} />;
}
