import { getSessionUser } from "@/lib/auth-server";
import { Lini2Client } from "./Lini2Client";

export const dynamic = "force-dynamic";

export default async function Lini2Page() {
  const user = await getSessionUser();
  return <Lini2Client user={user} />;
}
