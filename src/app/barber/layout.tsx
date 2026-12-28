import { redirect } from "next/navigation";
import prisma from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { BarberShell } from "@/components/barber/BarberShell";

export const dynamic = "force-dynamic";

export default async function BarberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login?next=/barber");
  }
  if (session.role !== "BARBER") {
    redirect("/admin");
  }

  const barber = session.barberId
    ? await prisma.barber.findUnique({
        where: { id: session.barberId },
        select: { name: true, grade: true, slug: true },
      })
    : null;

  if (!barber) {
    redirect("/login?next=/barber");
  }

  return (
    <BarberShell
      barberName={barber.name}
      barberGrade={barber.grade}
      barberSlug={barber.slug}
    >
      {children}
    </BarberShell>
  );
}
