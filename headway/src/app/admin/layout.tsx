import { Suspense } from "react";
import AdminDashboardShell from "@/components/dashboard/admin/AdminDashboardShell";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense>
      <AdminDashboardShell>{children}</AdminDashboardShell>
    </Suspense>
  );
}
