import { describe, expect, it } from "vitest";
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  ROLE_META,
  isPermissionKey,
} from "@/lib/permissions/catalog";
import { ADMIN_NAV, visibleAdminNav } from "@/components/layout/nav-config";

describe("permission catalogue", () => {
  it("gives the super administrator every permission", () => {
    expect(new Set(DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN)).toEqual(new Set(ALL_PERMISSIONS));
  });

  it("withholds role management from the tournament director", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.TOURNAMENT_DIRECTOR).not.toContain("roles.manage");
    expect(DEFAULT_ROLE_PERMISSIONS.TOURNAMENT_DIRECTOR).toContain("settings.manage");
  });

  it("only references known permission keys", () => {
    for (const keys of Object.values(DEFAULT_ROLE_PERMISSIONS)) {
      for (const key of keys) expect(isPermissionKey(key)).toBe(true);
    }
  });

  it("does not grant sensitive participant data to verification officers or media", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.VERIFICATION_OFFICER).not.toContain("participants.viewSensitive");
    expect(DEFAULT_ROLE_PERMISSIONS.MEDIA_ADMIN).not.toContain("participants.viewSensitive");
    expect(DEFAULT_ROLE_PERMISSIONS.MATCH_OPERATOR).not.toContain("participants.viewSensitive");
  });

  it("keeps scoped roles free of global permissions", () => {
    for (const role of ["TEAM_MANAGER", "REFEREE", "PLAYER", "COACH"] as const) {
      expect(DEFAULT_ROLE_PERMISSIONS[role]).toEqual([]);
      expect(ROLE_META[role].isAdministrative).toBe(false);
    }
  });

  it("rejects unknown and prototype keys", () => {
    expect(isPermissionKey("teams.view")).toBe(true);
    expect(isPermissionKey("teams.delete")).toBe(false);
    expect(isPermissionKey("toString")).toBe(false);
  });
});

describe("visibleAdminNav", () => {
  const allHrefs = ADMIN_NAV.flatMap((group) => group.items.map((item) => item.href));

  it("shows everything to a super administrator", () => {
    const hrefs = visibleAdminNav([], [], true).flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs).toEqual(allHrefs);
  });

  it("shows only scan-related items to a verification officer", () => {
    const groups = visibleAdminNav(DEFAULT_ROLE_PERMISSIONS.VERIFICATION_OFFICER, ["VERIFICATION_OFFICER"], false);
    const hrefs = groups.flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs).toEqual(["/admin/verification"]);
  });

  it("shows the match centre to referees through their scoped role", () => {
    const hrefs = visibleAdminNav([], ["REFEREE"], false).flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs).toEqual(["/admin/matches"]);
  });

  it("drops empty groups", () => {
    const groups = visibleAdminNav(["content.manage"], [], false);
    expect(groups.map((group) => group.label)).toEqual(["Content"]);
  });
});
