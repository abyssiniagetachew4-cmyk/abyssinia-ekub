import { dashboardPath } from "@/lib/admin";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";

export default async function Home() {
  const user = await currentUser();
  redirect(user ? dashboardPath(user.id) : "/login");
}
