/**
 * DEVELOPMENT-ONLY demo data. Runs only when SEED_DEMO_DATA=true.
 *
 * Every record created here is labelled "[DEV]" (or uses the reserved
 * example.org / example.com domains) so it can never be mistaken for real
 * tournament data. Never enable SEED_DEMO_DATA in production.
 */
import type { PrismaClient } from "../src/generated/prisma/client";
import { seedDemoCompetition } from "./seed-demo-competition";
import { seedDemoContent } from "./seed-demo-content";

export const DEV_LABEL = "[DEV]";

function utcDate(year: number, month: number, day: number, hour = 0): Date {
  return new Date(Date.UTC(year, month - 1, day, hour));
}

export async function seedDemoData(prisma: PrismaClient, editionId: string): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed demo data in production.");
  }
  const edition = await prisma.tournamentEdition.findUniqueOrThrow({ where: { id: editionId } });

  if (!edition.startDate) {
    const year = edition.year;
    await prisma.tournamentEdition.update({
      where: { id: editionId },
      data: {
        startDate: utcDate(year, 3, 18, 8),
        endDate: utcDate(year, 3, 22, 18),
        registrationOpensAt: utcDate(year - 1, 12, 1),
        registrationClosesAt: utcDate(year, 2, 28, 23),
      },
    });
  }

  await prisma.venue.upsert({
    where: { editionId_name: { editionId, name: `${DEV_LABEL} Demo Sports Stadium` } },
    update: {},
    create: {
      editionId,
      name: `${DEV_LABEL} Demo Sports Stadium`,
      city: "Tamale",
      address: "Demonstration venue — replace with the real venue",
      courts: { create: [{ name: "Court A" }, { name: "Court B" }] },
    },
  });

  // One transaction, so a failed run leaves no half-built demo competition behind.
  const created = await prisma.$transaction(
    async (tx) => {
      const competition = await seedDemoCompetition(tx, editionId);
      await seedDemoContent(tx, editionId);
      return competition;
    },
    { timeout: 120_000, maxWait: 10_000 },
  );

  process.stdout.write(
    created
      ? "[seed] demo competition created (all records labelled [DEV])\n"
      : "[seed] demo competition already present; left unchanged\n",
  );
}
