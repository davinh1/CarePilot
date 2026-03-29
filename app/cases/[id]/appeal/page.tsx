import AppealPrintScreen from "@/components/AppealPrintScreen";

export default async function AppealPrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AppealPrintScreen caseId={id} />;
}
