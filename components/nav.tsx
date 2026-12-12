import { auth, signOut } from "@/lib/auth";
import { isFullAdmin } from "@/lib/authz";
import { getSessionUserPermissions } from "@/lib/permissions";
import { NavBar } from "@/components/nav-bar";

export async function Nav() {
  const session = await auth();
  const permissions = await getSessionUserPermissions(session);
  const showAdmin =
    isFullAdmin(session?.user?.role) ||
    session?.user?.role === "admin" ||
    permissions.canManageUsers === true;

  return (
    <NavBar
      email={session?.user?.email}
      showAdmin={showAdmin}
      signOutAction={async () => {
        "use server";
        await signOut({ redirectTo: "/auth/signin" });
      }}
    />
  );
}
