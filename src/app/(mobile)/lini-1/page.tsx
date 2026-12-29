import { getSessionUser } from "@/lib/auth-server";
import { Lini1Client } from "./Lini1Client";

export const dynamic = "force-dynamic";

export default async function Lini1Page() {
  const user = await getSessionUser();
  return <Lini1Client user={user} />;
}
