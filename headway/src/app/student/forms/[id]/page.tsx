import StudentStepPage from "@/components/dashboard/student/StudentStepPage";

export default async function StudentFormPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StudentStepPage key={id} formId={id} />;
}
