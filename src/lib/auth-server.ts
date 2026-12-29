import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  decodeSessionCookie,
  type SessionUser,
} from "./auth";

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return decodeSessionCookie(raw);
}
