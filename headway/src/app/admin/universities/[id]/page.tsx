import AdminUniversityDetail from "@/components/dashboard/admin/catalog/AdminUniversityDetail";

export default async function AdminUniversityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; logoError?: string }>;
}) {
  const { id } = await params;
  const { created, logoError } = await searchParams;
  return (
    <AdminUniversityDetail
      key={id}
      id={id}
      created={created === "1"}
      logoError={typeof logoError === "string" ? logoError : ""}
    />
  );
}
