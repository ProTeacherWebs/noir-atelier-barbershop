import { BarberClientCard } from "@/components/barber/BarberClientCard";

export const dynamic = "force-dynamic";

export default async function BarberClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BarberClientCard clientId={id} />;
}
