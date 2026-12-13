import { SelfServiceWorkspace } from "@/features/self-service/SelfServiceWorkspace";
import { getSelfServiceHome } from "@/server/workspace/self-service.service";

export default async function EmployeeWorkspacePage() {
  const data = await getSelfServiceHome();
  return <SelfServiceWorkspace kind="EMPLOYEE" data={data} />;
}
