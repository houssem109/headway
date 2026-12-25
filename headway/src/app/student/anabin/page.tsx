import { Suspense } from "react";
import StudentAnabin from "@/components/dashboard/student/StudentAnabin";

export default function StudentAnabinPage() {
  return (
    <Suspense>
      <StudentAnabin />
    </Suspense>
  );
}
