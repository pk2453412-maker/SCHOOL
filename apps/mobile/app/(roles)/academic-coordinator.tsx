import { Redirect } from "expo-router";

export default function AcademicCoordinatorRedirectScreen() {
  return <Redirect href={"/(academic-coordinator)" as never} />;
}
