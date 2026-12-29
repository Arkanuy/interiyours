import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth-server";
import { getRoleHomePath } from "@/lib/auth";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect(getRoleHomePath(user.role));
  }
  redirect("/login");
}
