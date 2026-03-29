import CaseDetailScreen from "@/components/CaseDetailScreen";

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CaseDetailScreen caseId={id} />;
}
