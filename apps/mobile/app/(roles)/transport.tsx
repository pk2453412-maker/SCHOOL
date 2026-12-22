import React from "react";
import { Redirect } from "expo-router";

export default function TransportManagerRoleRedirectScreen() {
  return <Redirect href={"/(transport)" as never} />;
}
