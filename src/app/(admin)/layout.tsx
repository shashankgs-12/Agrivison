import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { isActiveAdmin } from "@/lib/auth/authorization";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN" || !await isActiveAdmin(session.user.id)) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-dvh bg-background">
      {/* Admin layout navigation shell */}
      <main className="p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
