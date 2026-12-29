import { getSessionUser } from "@/lib/auth-server";
import { OwnerClient } from "./OwnerClient";

export const dynamic = "force-dynamic";

export default async function OwnerPage() {
  const user = await getSessionUser();
  return <OwnerClient user={user} />;
}
