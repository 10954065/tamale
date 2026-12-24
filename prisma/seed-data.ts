/**
 * Default configuration seeded into a fresh database. All values are editable in the
 * administration area. Nothing here is participant data.
 */
import type { CategoryGender, ParticipantType } from "../src/generated/prisma/enums";

export const DEFAULT_TOURNAMENT = {
  name: "Northern Ghana Handball Tournament",
  slug: "northern-ghana-handball-tournament",
  abbreviation: "NHT",
  description: "An annual handball championship for clubs, schools and institutions across Northern Ghana.",
};

export const DEFAULT_COMPETITION_CATEGORIES: {
  code: string;
  name: string;
  gender: CategoryGender;
  ageGroup: string;
  sortOrder: number;
}[] = [
  { code: "MS", name: "Men's Senior", gender: "MALE", ageGroup: "Senior", sortOrder: 1 },
  { code: "WS", name: "Women's Senior", gender: "FEMALE", ageGroup: "Senior", sortOrder: 2 },
];

/** Access zones printed on badges. */
export const ACCESS_ZONES: { code: string; name: string }[] = [
  { code: "1", name: "Field of play" },
  { code: "2", name: "Team benches & changing rooms" },
  { code: "3", name: "Technical & officials' table" },
  { code: "4", name: "Media tribune" },
  { code: "5", name: "VIP lounge" },
  { code: "6", name: "General venue" },
];

export const DEFAULT_ACCREDITATION_CATEGORIES: {
  code: string;
  name: string;
  badgeLabel: string;
  color: string;
  textColor: string;
  participantTypes: ParticipantType[];
  zones: string[];
  sortOrder: number;
}[] = [
  { code: "PLY", name: "Player", badgeLabel: "PLAYER", color: "#174C3C", textColor: "#F7F3EA", participantTypes: ["PLAYER"], zones: ["1", "2", "6"], sortOrder: 1 },
  { code: "COA", name: "Coach", badgeLabel: "COACH", color: "#B86F2A", textColor: "#FFFFFF", participantTypes: ["COACH"], zones: ["1", "2", "6"], sortOrder: 2 },
  { code: "TOF", name: "Team Official", badgeLabel: "TEAM OFFICIAL", color: "#2B6CB0", textColor: "#FFFFFF", participantTypes: ["TEAM_OFFICIAL"], zones: ["1", "2", "6"], sortOrder: 3 },
  { code: "REF", name: "Referee", badgeLabel: "REFEREE", color: "#202522", textColor: "#C69A45", participantTypes: ["REFEREE"], zones: ["1", "2", "3", "6"], sortOrder: 4 },
  { code: "TEC", name: "Technical Official", badgeLabel: "TECHNICAL", color: "#5B3A8C", textColor: "#FFFFFF", participantTypes: ["TECHNICAL_OFFICIAL"], zones: ["1", "2", "3", "4", "6"], sortOrder: 5 },
  { code: "MED", name: "Media", badgeLabel: "MEDIA", color: "#B42318", textColor: "#FFFFFF", participantTypes: ["MEDIA"], zones: ["4", "6"], sortOrder: 6 },
  { code: "STF", name: "Tournament Staff", badgeLabel: "STAFF", color: "#4A5568", textColor: "#FFFFFF", participantTypes: ["STAFF"], zones: ["2", "3", "6"], sortOrder: 7 },
  { code: "LOC", name: "Organising Committee", badgeLabel: "ORGANISER", color: "#C69A45", textColor: "#103629", participantTypes: ["ORGANISING_COMMITTEE"], zones: ["1", "2", "3", "4", "5", "6"], sortOrder: 8 },
  { code: "VIP", name: "VIP", badgeLabel: "VIP", color: "#7A1F3D", textColor: "#EEDDB5", participantTypes: ["VIP"], zones: ["5", "6"], sortOrder: 9 },
];

export const DEFAULT_BADGE_BACK = {
  conditions: [
    "This accreditation is personal and non-transferable.",
    "Wear it visibly around the neck at all times inside tournament venues.",
    "Access is limited to the zones printed on the front of this card.",
    "Misuse, alteration or transfer will lead to immediate withdrawal.",
    "If found, please return it to the tournament accreditation desk.",
  ],
  showSponsors: true,
  showZoneLegend: true,
};

export const DEFAULT_CHECKPOINTS: { code: string; name: string; zone: string; categoryCodes: string[]; allowAll?: boolean }[] = [
  { code: "GATE", name: "Main venue entrance", zone: "6", categoryCodes: [], allowAll: true },
  { code: "FOP", name: "Field of play access", zone: "1", categoryCodes: ["PLY", "COA", "TOF", "REF", "TEC", "LOC"] },
  { code: "BENCH", name: "Team benches & changing rooms", zone: "2", categoryCodes: ["PLY", "COA", "TOF", "REF", "TEC", "STF", "LOC"] },
  { code: "MEDIA", name: "Media tribune", zone: "4", categoryCodes: ["MED", "TEC", "LOC"] },
  { code: "VIP", name: "VIP lounge", zone: "5", categoryCodes: ["VIP", "LOC"] },
];

export interface AboutContent {
  introduction: string;
  background: string;
  vision: string;
  mission: string;
  objectives: string[];
  organisers: string;
  committee: { name: string; role: string }[];
  rules: string;
  eligibility: string;
  format: string;
  privacy: string;
}

export const DEFAULT_ABOUT_CONTENT: AboutContent = {
  introduction:
    "The Northern Ghana Handball Tournament brings together clubs, schools and institutions from across the North to compete, connect and grow the game of handball.",
  background:
    "Handball is played in schools and communities throughout Northern Ghana. This tournament gives those teams a well-organised stage: a structured competition with fair officiating, recognised accreditation and a lasting record of results and performances.",
  vision: "A thriving handball culture in Northern Ghana that develops athletes, officials and leaders of national and international standard.",
  mission:
    "To deliver a safe, professionally run and inclusive handball championship that rewards excellence, celebrates the heritage of the North and creates pathways for young players.",
  objectives: [
    "Provide competitive, fairly officiated matches for male and female teams.",
    "Identify and showcase emerging talent from the region.",
    "Strengthen the capacity of local coaches, referees and technical officials.",
    "Promote healthy lifestyles, teamwork and discipline among young people.",
    "Build a lasting public record of results, standings and player achievements.",
  ],
  organisers:
    "The tournament is organised by the local organising committee in partnership with handball stakeholders in the region. Full organiser details are published by the committee.",
  committee: [],
  rules:
    "Matches are played under the IHF Rules of the Game as adopted by the organisers. Tournament-specific regulations (squad sizes, eligibility, disciplinary procedures and tie-breaking rules) are published by the technical committee before the competition starts.",
  eligibility:
    "Players and officials must be registered through this platform, affiliated with an approved team and approved by the organisers before they can be accredited. Players may represent only one team per competition category. Age limits, where applicable, are set per category.",
  format:
    "Each category is played in stages configured by the technical committee, for example a group stage followed by semi-finals, a third-place match and a final. Points are awarded for wins and draws according to the published competition rules.",
  privacy:
    "We collect only the personal information needed to administer the tournament: identity and contact details, team affiliation, a passport-style photograph for accreditation, and, where required, identification and supporting documents. Information is processed in line with Ghana's Data Protection Act, 2012 (Act 843). Identification numbers, emergency contacts, phone numbers and documents are never published. Photographs appear publicly only where you have given separate media consent. You may request access to, or correction of, your records at any time by contacting the organisers. Registration records are retained for the duration of the tournament and a limited period afterwards for audit purposes, then deleted or anonymised.",
};

export const DEFAULT_LANYARD = {
  name: "Official tournament lanyard",
  widthMm: 20,
  lengthMm: 900,
  baseColor: "#174C3C",
  accentColor: "#C69A45",
  textColor: "#F7F3EA",
  repeatSpacingMm: 120,
  pattern: "SIRIGU",
  clipType: "Metal lobster-claw swivel hook with plastic safety breakaway at the neck",
};
