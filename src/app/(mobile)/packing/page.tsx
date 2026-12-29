import { getSessionUser } from "@/lib/auth-server";
import { PackingClient } from "./PackingClient";

export const dynamic = "force-dynamic";

export default async function PackingPage() {
  const user = await getSessionUser();
  return <PackingClient user={user} />;
}
