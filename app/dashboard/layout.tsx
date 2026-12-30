
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";

async function DashboardAuth({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
  }

  return <>{children}</>;
}

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "100vh",
            background: "#05070d",
            display: "grid",
            placeItems: "center",
            color: "#00d9ff",
          }}
        >
          Loading JARVIS...
        </div>
      }
    >
      <DashboardAuth>{children}</DashboardAuth>
    </Suspense>
  );
}
