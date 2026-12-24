/**
 * DEVELOPMENT-ONLY demo content: [DEV] news, sponsors and an announcement. Runs only
 * from seed-demo.ts when SEED_DEMO_DATA=true. Websites use the reserved example.org domain.
 */
import type { Prisma } from "../src/generated/prisma/client";
import type { NewsCategory, SponsorPlacementArea, SponsorTier } from "../src/generated/prisma/enums";

type Tx = Prisma.TransactionClient;

const DEV = "[DEV]";
const DAY_MS = 86_400_000;

const DEMO_NOTICE = `> **${DEV} Demonstration content.** This article was created by the development seed and does not describe real events.`;

const NEWS: { slug: string; title: string; excerpt: string; category: NewsCategory; featured: boolean; daysAgo: number; body: string }[] = [
  {
    slug: "dev-demo-registration-guide",
    title: `${DEV} How team registration works`,
    excerpt: "A walk-through of the registration process for team managers, players and officials.",
    category: "ANNOUNCEMENT",
    featured: true,
    daysAgo: 2,
    body: `${DEMO_NOTICE}

## Before you start

Team managers register the team first. Players and bench officials then join the team using the invitation code.

1. Create an account in the participant portal.
2. Complete the team details and choose the competition category.
3. Invite players and officials, who upload a passport-style photograph.
4. Submit the squad for review by the organisers.

## After approval

Approved participants receive an accreditation badge with a QR code that is checked at venue entrances.`,
  },
  {
    slug: "dev-demo-match-report",
    title: `${DEV} Demo match report: opening round`,
    excerpt: "Sample match report showing how news articles appear on the public website.",
    category: "MATCH_REPORT",
    featured: false,
    daysAgo: 1,
    body: `${DEMO_NOTICE}

The opening round produced close contests in both categories. Full results, standings and statistics are available in the match centre.

| Category | Matches | Goals |
| --- | --- | --- |
| Men's Senior | 2 | Simulated |
| Women's Senior | 2 | Simulated |`,
  },
  {
    slug: "dev-demo-venue-information",
    title: `${DEV} Venue and spectator information`,
    excerpt: "Sample article about venues, accreditation zones and spectator access.",
    category: "NEWS",
    featured: false,
    daysAgo: 4,
    body: `${DEMO_NOTICE}

Accredited participants should carry their badge at all times. Access zones are printed on every badge and checked at each checkpoint.`,
  },
];

const SPONSORS: { name: string; tier: SponsorTier; areas: SponsorPlacementArea[]; description: string }[] = [
  { name: `${DEV} Demo Headline Partner`, tier: "HEADLINE", areas: ["HOMEPAGE", "SPONSORS_PAGE"], description: "Placeholder headline sponsor for development." },
  { name: `${DEV} Demo Gold Partner`, tier: "GOLD", areas: ["HOMEPAGE", "SPONSORS_PAGE"], description: "Placeholder gold sponsor for development." },
  { name: `${DEV} Demo Media Partner`, tier: "MEDIA_PARTNER", areas: ["HOMEPAGE", "SPONSORS_PAGE"], description: "Placeholder media partner for development." },
];

async function seedNews(tx: Tx, editionId: string): Promise<void> {
  const now = Date.now();
  for (const article of NEWS) {
    await tx.newsArticle.upsert({
      where: { slug: article.slug },
      update: {},
      create: {
        editionId,
        slug: article.slug,
        title: article.title,
        excerpt: article.excerpt,
        body: article.body,
        category: article.category,
        isFeatured: article.featured,
        status: "PUBLISHED",
        publishedAt: new Date(now - article.daysAgo * DAY_MS),
      },
    });
  }
}

async function seedSponsors(tx: Tx, editionId: string): Promise<void> {
  for (const [index, sponsor] of SPONSORS.entries()) {
    const existing = await tx.sponsor.findFirst({ where: { editionId, name: sponsor.name }, select: { id: true } });
    if (existing) continue;
    await tx.sponsor.create({
      data: {
        editionId,
        name: sponsor.name,
        tier: sponsor.tier,
        website: "https://example.org",
        description: sponsor.description,
        sortOrder: index,
        placements: { create: sponsor.areas.map((area) => ({ area })) },
      },
    });
  }
}

async function seedAnnouncement(tx: Tx, editionId: string): Promise<void> {
  const title = `${DEV} Demo data is enabled`;
  const existing = await tx.announcement.findFirst({ where: { title }, select: { id: true } });
  if (existing) return;
  await tx.announcement.create({
    data: {
      editionId,
      title,
      body: "Teams, results and statistics on this site are simulated development data.",
      level: "INFO",
      audience: "PUBLIC",
      isPublished: true,
    },
  });
}

export async function seedDemoContent(tx: Tx, editionId: string): Promise<void> {
  await seedNews(tx, editionId);
  await seedSponsors(tx, editionId);
  await seedAnnouncement(tx, editionId);
}
