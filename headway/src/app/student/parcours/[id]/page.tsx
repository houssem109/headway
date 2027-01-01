import StudentParcoursStep from "@/components/dashboard/student/StudentParcoursStep";

export default async function StudentParcoursStepPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StudentParcoursStep key={id} stepId={id} />;
}
