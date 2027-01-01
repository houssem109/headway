import AdminStudentDetail from "@/components/dashboard/admin/AdminStudentDetail";

export default async function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminStudentDetail studentId={id} />;
}
