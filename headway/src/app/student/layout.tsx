import { Suspense } from "react";
import StudentDashboardShell from "@/components/dashboard/student/StudentDashboardShell";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense>
      <StudentDashboardShell>{children}</StudentDashboardShell>
    </Suspense>
  );
}
