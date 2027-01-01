import StudentParcoursHome from "@/components/dashboard/student/StudentParcoursHome";
import StudentReviews from "@/components/dashboard/student/StudentReviews";

export default function StudentDashboard() {
  return (
    <div className="mx-auto grid max-w-[1500px] gap-6">
      <StudentParcoursHome />
      <StudentReviews compact />
    </div>
  );
}
