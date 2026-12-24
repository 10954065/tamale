/**
 * Database seed: roles, permissions, tournament configuration and the bootstrap
 * super administrator. Safe to run repeatedly (idempotent).
 *
 * Demo data (clearly labelled [DEV]) is only created when SEED_DEMO_DATA=true.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import type { RoleKey } from "../src/generated/prisma/enums";
import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS, ROLE_META, type PermissionKey } from "../src/lib/permissions/catalog";
import { hashPassword, passwordProblems } from "../src/lib/auth/password";
import {
  ACCESS_ZONES,
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_ACCREDITATION_CATEGORIES,
  DEFAULT_BADGE_BACK,
  DEFAULT_CHECKPOINTS,
  DEFAULT_COMPETITION_CATEGORIES,
  DEFAULT_LANYARD,
  DEFAULT_TOURNAMENT,
} from "./seed-data";

const ROLE_PERMISSIONS_VERSION = 1;

/** Passwords that have appeared in documentation or examples must never protect a real account. */
const KNOWN_EXAMPLE_PASSWORDS = new Set(["change-me-immediately-123", "password123", "admin12345", "changeme123"]);

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required to seed the database.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

function log(message: string): void {
  process.stdout.write(`[seed] ${message}\n`);
}

async function seedRolesAndPermissions(): Promise<void> {
  for (const [key, meta] of Object.entries(PERMISSIONS)) {
    await prisma.permission.upsert({
      where: { key },
      update: { name: meta.name, group: meta.group },
      create: { key, name: meta.name, group: meta.group },
    });
  }
  for (const [key, meta] of Object.entries(ROLE_META) as [RoleKey, (typeof ROLE_META)[RoleKey]][]) {
    await prisma.role.upsert({
      where: { key },
      update: { name: meta.name, description: meta.description },
      create: { key, name: meta.name, description: meta.description },
    });
  }

  const versionSetting = await prisma.systemSetting.findUnique({ where: { key: "seed.rolePermissionsVersion" } });
  const appliedVersion = typeof versionSetting?.value === "number" ? versionSetting.value : 0;
  if (appliedVersion >= ROLE_PERMISSIONS_VERSION) {
    log("role permissions already applied; leaving administrator customisations untouched");
    return;
  }

  const permissions = await prisma.permission.findMany();
  const permissionIdByKey = new Map(permissions.map((permission) => [permission.key, permission.id]));
  const roles = await prisma.role.findMany();
  for (const role of roles) {
    const keys: PermissionKey[] = DEFAULT_ROLE_PERMISSIONS[role.key];
    await prisma.rolePermission.createMany({
      data: keys.map((key) => ({ roleId: role.id, permissionId: permissionIdByKey.get(key)! })),
      skipDuplicates: true,
    });
  }
  await prisma.systemSetting.upsert({
    where: { key: "seed.rolePermissionsVersion" },
    update: { value: ROLE_PERMISSIONS_VERSION },
    create: { key: "seed.rolePermissionsVersion", value: ROLE_PERMISSIONS_VERSION },
  });
  log(`applied default role permissions (v${ROLE_PERMISSIONS_VERSION})`);
}

async function seedTournament() {
  const tournament = await prisma.tournament.upsert({
    where: { slug: DEFAULT_TOURNAMENT.slug },
    update: {},
    create: DEFAULT_TOURNAMENT,
  });

  const year = Number(process.env.SEED_EDITION_YEAR ?? 2027);
  let edition = await prisma.tournamentEdition.findUnique({
    where: { tournamentId_year: { tournamentId: tournament.id, year } },
  });
  if (!edition) {
    const hasCurrent = (await prisma.tournamentEdition.count({ where: { isCurrent: true } })) > 0;
    edition = await prisma.tournamentEdition.create({
      data: {
        tournamentId: tournament.id,
        year,
        name: `${DEFAULT_TOURNAMENT.name} ${year}`,
        slogan: "Pride of the North. Power on the Court.",
        region: "Northern Region",
        country: "Ghana",
        hostCity: "Tamale",
        status: "REGISTRATION_OPEN",
        isCurrent: !hasCurrent,
      },
    });
    log(`created edition ${year}`);
  }

  await prisma.tournamentSettings.upsert({
    where: { editionId: edition.id },
    update: {},
    create: {
      editionId: edition.id,
      emergencyContactLine: null,
      organiserName: "Local Organising Committee",
    },
  });
  return edition;
}

async function seedCompetitionCategories(editionId: string): Promise<void> {
  for (const category of DEFAULT_COMPETITION_CATEGORIES) {
    await prisma.competitionCategory.upsert({
      where: { editionId_code: { editionId, code: category.code } },
      update: {},
      create: { editionId, ...category },
    });
  }
}

async function seedAccreditationConfiguration(editionId: string, abbreviation: string, year: number): Promise<void> {
  for (const category of DEFAULT_ACCREDITATION_CATEGORIES) {
    await prisma.accreditationCategory.upsert({
      where: { editionId_code: { editionId, code: category.code } },
      update: {},
      create: { editionId, ...category },
    });
  }

  const templateCount = await prisma.accreditationTemplate.count({ where: { editionId } });
  if (templateCount === 0) {
    await prisma.accreditationTemplate.create({
      data: {
        editionId,
        name: "Standard vertical badge 100 × 140 mm",
        widthMm: 100,
        heightMm: 140,
        bleedMm: 3,
        safeMarginMm: 5,
        slotType: "SLOT",
        slotWidthMm: 15,
        slotHeightMm: 3.5,
        slotTopMm: 6,
        showSlotGuide: true,
        frontConfig: { showZones: true, zoneLegend: ACCESS_ZONES } as Prisma.InputJsonValue,
        backConfig: { ...DEFAULT_BADGE_BACK, zoneLegend: ACCESS_ZONES } as Prisma.InputJsonValue,
        isDefault: true,
      },
    });
    log("created default badge template");
  }

  const lanyardCount = await prisma.lanyardTemplate.count({ where: { editionId } });
  if (lanyardCount === 0) {
    await prisma.lanyardTemplate.create({
      data: {
        editionId,
        ...DEFAULT_LANYARD,
        frontText: `NORTHERN GHANA HANDBALL TOURNAMENT ${year}`,
        reverseText: `PRIDE OF THE NORTH • ${abbreviation} ${year}`,
        isDefault: true,
      },
    });
    log("created default lanyard template");
  }

  for (const checkpoint of DEFAULT_CHECKPOINTS) {
    const existing = await prisma.checkpoint.findUnique({ where: { editionId_code: { editionId, code: checkpoint.code } } });
    if (existing) continue;
    const categories = await prisma.accreditationCategory.findMany({
      where: { editionId, code: { in: checkpoint.categoryCodes } },
    });
    await prisma.checkpoint.create({
      data: {
        editionId,
        code: checkpoint.code,
        name: checkpoint.name,
        zone: checkpoint.zone,
        allowAll: checkpoint.allowAll ?? false,
        access: { create: categories.map((category) => ({ categoryId: category.id })) },
      },
    });
  }
}

async function seedSiteContent(): Promise<void> {
  const defaults: Record<string, Prisma.InputJsonValue> = {
    "content.about": DEFAULT_ABOUT_CONTENT as unknown as Prisma.InputJsonValue,
    "content.accessZones": ACCESS_ZONES as unknown as Prisma.InputJsonValue,
  };
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.systemSetting.upsert({ where: { key }, update: {}, create: { key, value } });
  }
}

async function seedSuperAdmin(): Promise<void> {
  const superAdminRole = await prisma.role.findUniqueOrThrow({ where: { key: "SUPER_ADMIN" } });
  const existing = await prisma.userRole.count({ where: { roleId: superAdminRole.id } });
  if (existing > 0) {
    log("super administrator already exists");
    return;
  }
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    log("SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set — skipping super administrator");
    return;
  }
  const problems = passwordProblems(password);
  if (problems.length > 0) throw new Error(`SEED_ADMIN_PASSWORD is too weak: ${problems.join(" ")}`);
  if (KNOWN_EXAMPLE_PASSWORDS.has(password.toLowerCase())) {
    throw new Error("SEED_ADMIN_PASSWORD is a published example value. Choose a unique password.");
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Super Administrator",
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
    },
  });
  await prisma.userRole.create({ data: { userId: user.id, roleId: superAdminRole.id } });
  log(`created super administrator ${email} — change the password after first sign-in`);
}

async function main(): Promise<void> {
  await seedRolesAndPermissions();
  const edition = await seedTournament();
  const tournament = await prisma.tournament.findUniqueOrThrow({ where: { id: edition.tournamentId } });
  await seedCompetitionCategories(edition.id);
  await seedAccreditationConfiguration(edition.id, tournament.abbreviation, edition.year);
  await seedSiteContent();
  await seedSuperAdmin();

  if (process.env.SEED_DEMO_DATA === "true") {
    const { seedDemoData } = await import("./seed-demo");
    await seedDemoData(prisma, edition.id);
  }
  log("done");
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
