import MaterialDetailsClient from "./material-details-client";

export default async function MaterialDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <MaterialDetailsClient materialId={id} />;
}
