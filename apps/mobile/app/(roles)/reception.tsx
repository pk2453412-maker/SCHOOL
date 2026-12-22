import { Redirect } from "expo-router";

export default function ReceptionRoleRedirectScreen() {
  return <Redirect href={"/(receptionist)" as never} />;
}
