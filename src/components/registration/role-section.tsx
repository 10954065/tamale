"use client";

import type { ReactNode } from "react";
import { TextField } from "@/components/account/form-controls";
import { FieldGrid, FileField, SelectField, TextareaField } from "@/components/registration/fields";
import { acceptAttribute, UPLOAD_RULES } from "@/lib/files/upload-rules";
import {
  COACH_ROLES,
  MEDIA_TYPE_LABEL,
  MEDIA_TYPES,
  OFFICIAL_FORM_ROLES,
  OFFICIAL_ROLE_LABEL,
  PLAYING_POSITIONS,
  POSITION_LABEL,
} from "@/lib/registrations/choices";

type Errors = Record<string, string[] | undefined>;

interface RoleSectionProps {
  kind: "PLAYER" | "COACH" | "OFFICIAL";
  errors: Errors;
  value: (key: string, fallback?: string) => string;
  officialRole: string;
  onOfficialRoleChange: (role: string) => void;
  /** The team picker, or null when the role has no team. */
  teamSlot: ReactNode;
}

const SUPPORTING_DOCUMENT: Record<string, { label: string; hint: string }> = {
  REFEREE: { label: "Refereeing certificate (optional)", hint: "Your latest grading or licence." },
  TEAM_DOCTOR: { label: "Medical registration certificate (optional)", hint: "Medical and Dental Council or equivalent." },
  PHYSIOTHERAPIST: { label: "Professional certificate (optional)", hint: "Registration or qualification certificate." },
  MEDIA_REPRESENTATIVE: { label: "Press card or assignment letter (optional)", hint: "From your editor or media house." },
};
const DEFAULT_SUPPORTING = { label: "Appointment or invitation letter (optional)", hint: "Any letter that confirms your role." };

function SupportingDocument({ label, hint, errors }: { label: string; hint: string; errors: Errors }) {
  return (
    <FileField
      name="supportingDocument"
      label={label}
      accept={acceptAttribute("DOCUMENT")}
      maxBytes={UPLOAD_RULES.DOCUMENT.maxBytes}
      hint={`${hint} PDF, JPEG or PNG, up to 6 MB.`}
      errors={errors.supportingDocument}
    />
  );
}

function PlayerFields({ errors, value, teamSlot }: Pick<RoleSectionProps, "errors" | "value" | "teamSlot">) {
  return (
    <>
      {teamSlot}
      <FieldGrid columns={3}>
        <TextField
          name="jerseyNumber"
          label="Jersey number"
          type="number"
          inputMode="numeric"
          min={1}
          max={99}
          required
          defaultValue={value("jerseyNumber")}
          errors={errors.jerseyNumber}
          hint="1 to 99, unique in the team."
        />
        <SelectField
          name="position"
          label="Playing position"
          required
          defaultValue={value("position")}
          options={PLAYING_POSITIONS.map((position) => ({ value: position, label: POSITION_LABEL[position] }))}
          errors={errors.position}
        />
        <TextField
          name="heightCm"
          label="Height in cm (optional)"
          type="number"
          inputMode="numeric"
          min={100}
          max={240}
          defaultValue={value("heightCm")}
          errors={errors.heightCm}
        />
      </FieldGrid>
    </>
  );
}

function CoachFields({ errors, value, teamSlot }: Pick<RoleSectionProps, "errors" | "value" | "teamSlot">) {
  return (
    <>
      {teamSlot}
      <FieldGrid>
        <SelectField
          name="coachRole"
          label="Coaching role"
          required
          defaultValue={value("coachRole")}
          options={COACH_ROLES.map((role) => ({ value: role, label: OFFICIAL_ROLE_LABEL[role] }))}
          errors={errors.coachRole}
        />
        <TextField
          name="coachingLevel"
          label="Coaching level (optional)"
          maxLength={80}
          placeholder="e.g. IHF Level 1, GHAHA Grade B"
          defaultValue={value("coachingLevel")}
          errors={errors.coachingLevel}
        />
      </FieldGrid>
      <TextField name="licenceNumber" label="Coaching licence number (optional)" maxLength={60} defaultValue={value("licenceNumber")} errors={errors.licenceNumber} />
      <TextareaField
        name="qualifications"
        label="Qualifications and experience (optional)"
        maxLength={500}
        defaultValue={value("qualifications")}
        errors={errors.qualifications}
      />
      <SupportingDocument label="Coaching certificate (optional)" hint="Your highest coaching qualification." errors={errors} />
    </>
  );
}

function OfficialFields({ errors, value, officialRole, onOfficialRoleChange, teamSlot }: Omit<RoleSectionProps, "kind">) {
  const supporting = SUPPORTING_DOCUMENT[officialRole] ?? DEFAULT_SUPPORTING;
  const professional = officialRole === "TEAM_DOCTOR" || officialRole === "PHYSIOTHERAPIST";
  return (
    <>
      <SelectField
        name="officialRole"
        label="Role"
        required
        value={officialRole}
        onValueChange={onOfficialRoleChange}
        options={OFFICIAL_FORM_ROLES.map((role) => ({ value: role, label: OFFICIAL_ROLE_LABEL[role] }))}
        hint="Coaches register on the coach form."
        errors={errors.officialRole}
      />
      {teamSlot}
      {officialRole && !teamSlot ? (
        <TextField
          name="organisation"
          label={officialRole === "MEDIA_REPRESENTATIVE" ? "Organisation (optional)" : "Organisation or association (optional)"}
          maxLength={120}
          defaultValue={value("organisation")}
          errors={errors.organisation}
        />
      ) : null}

      {officialRole === "REFEREE" ? (
        <FieldGrid>
          <TextField name="refereeGrade" label="Refereeing grade or level" required maxLength={60} defaultValue={value("refereeGrade")} errors={errors.refereeGrade} />
          <TextField name="licenceNumber" label="Referee licence number (optional)" maxLength={60} defaultValue={value("licenceNumber")} errors={errors.licenceNumber} />
        </FieldGrid>
      ) : null}

      {officialRole === "MEDIA_REPRESENTATIVE" ? (
        <>
          <FieldGrid>
            <TextField name="mediaOutlet" label="Media house" required maxLength={120} defaultValue={value("mediaOutlet")} errors={errors.mediaOutlet} />
            <SelectField
              name="mediaType"
              label="Type of media"
              required
              defaultValue={value("mediaType")}
              options={MEDIA_TYPES.map((type) => ({ value: type, label: MEDIA_TYPE_LABEL[type] }))}
              errors={errors.mediaType}
            />
          </FieldGrid>
          <TextField name="pressCardNumber" label="Press card number (optional)" maxLength={60} defaultValue={value("pressCardNumber")} errors={errors.pressCardNumber} />
        </>
      ) : null}

      {professional ? (
        <TextField
          name="licenceNumber"
          label={officialRole === "TEAM_DOCTOR" ? "Medical registration number" : "Professional registration number (optional)"}
          required={officialRole === "TEAM_DOCTOR"}
          maxLength={60}
          defaultValue={value("licenceNumber")}
          errors={errors.licenceNumber}
        />
      ) : null}

      {officialRole === "TOURNAMENT_STAFF" ? (
        <TextField name="department" label="Department or duty (optional)" maxLength={80} placeholder="e.g. Accreditation desk, Logistics" defaultValue={value("department")} errors={errors.department} />
      ) : null}
      {officialRole === "VIP" ? (
        <TextField name="title" label="Title or office (optional)" maxLength={80} defaultValue={value("title")} errors={errors.title} />
      ) : null}
      {officialRole === "ORGANISING_COMMITTEE" ? (
        <TextField name="portfolio" label="Committee portfolio (optional)" maxLength={80} defaultValue={value("portfolio")} errors={errors.portfolio} />
      ) : null}

      {professional || officialRole === "REFEREE" || officialRole === "TECHNICAL_DELEGATE" ? (
        <TextareaField
          name="qualifications"
          label="Qualifications and experience (optional)"
          maxLength={500}
          defaultValue={value("qualifications")}
          errors={errors.qualifications}
        />
      ) : null}

      {officialRole ? <SupportingDocument label={supporting.label} hint={supporting.hint} errors={errors} /> : null}
    </>
  );
}

/** Fields specific to the registration type: playing details, coaching role or official role. */
export function RoleSection({ kind, ...props }: RoleSectionProps) {
  if (kind === "PLAYER") return <PlayerFields errors={props.errors} value={props.value} teamSlot={props.teamSlot} />;
  if (kind === "COACH") return <CoachFields errors={props.errors} value={props.value} teamSlot={props.teamSlot} />;
  return <OfficialFields {...props} />;
}
