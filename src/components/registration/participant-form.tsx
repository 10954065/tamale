"use client";

import Link from "next/link";
import { useState } from "react";
import { FormAlert, TextField } from "@/components/account/form-controls";
import {
  CheckboxField,
  ChoiceCards,
  FieldGrid,
  FileField,
  FormSection,
  PendingButton,
  SelectField,
  useManualAction,
} from "@/components/registration/fields";
import { RoleSection } from "@/components/registration/role-section";
import { acceptAttribute, UPLOAD_RULES } from "@/lib/files/upload-rules";
import { submitCoachAction, submitOfficialAction, submitPlayerAction } from "@/lib/registrations/actions";
import { GHANA_REGIONS, ID_TYPE_LABEL, ID_TYPES, isTeamBenchRole } from "@/lib/registrations/choices";
import type { TeamOption } from "@/services/registrations/options";

export type ParticipantFormKind = "PLAYER" | "COACH" | "OFFICIAL";

export interface ParticipantFormProps {
  kind: ParticipantFormKind;
  teams: TeamOption[];
  /** Approved teams the signed-in user manages (they may register others to these). */
  managedTeamIds: string[];
  /** Staff may register anyone to any team. */
  isStaff: boolean;
  defaultTeamId?: string;
  rules: { requireIdNumber: boolean; requireIdDocument: boolean; ageNote: string | null };
  edit?: { registrationId: string; values: Record<string, string>; team: { id: string; name: string } | null; photoUrl: string | null };
}

const ACTIONS = { PLAYER: submitPlayerAction, COACH: submitCoachAction, OFFICIAL: submitOfficialAction } as const;
const NOUN = { PLAYER: "player", COACH: "coach", OFFICIAL: "official" } as const;
const LINK_CLASS = "font-semibold text-forest-800 underline underline-offset-4";

export function ParticipantRegistrationForm({ kind, teams, managedTeamIds, isStaff, defaultTeamId, rules, edit }: ParticipantFormProps) {
  const { state, pending, onSubmit, formRef, errors } = useManualAction(ACTIONS[kind]);
  const initial = edit?.values ?? {};
  const value = (key: string, fallback = "") => initial[key] ?? fallback;

  const canRegisterOthers = !edit && (isStaff || managedTeamIds.length > 0);
  const [subject, setSubject] = useState(canRegisterOthers && defaultTeamId && (isStaff || managedTeamIds.includes(defaultTeamId)) ? "OTHER" : "SELF");
  const [officialRole, setOfficialRole] = useState(value("officialRole"));
  const forOther = canRegisterOthers && subject === "OTHER";
  const noun = NOUN[kind];
  const isPlayer = kind === "PLAYER";
  const needsTeam = kind !== "OFFICIAL" || isTeamBenchRole(officialRole);
  const teamChoices = forOther && !isStaff ? teams.filter((team) => managedTeamIds.includes(team.id)) : teams;
  // Section numbers shift by one when the "who are you registering" step is shown.
  const step = (position: number) => position + (canRegisterOthers ? 1 : 0);

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-6">
      {edit ? <input type="hidden" name="registrationId" value={edit.registrationId} /> : null}
      <FormAlert state={state} />

      {canRegisterOthers ? (
        <FormSection step={1} title="Who are you registering?">
          <ChoiceCards
            name="forSelf"
            legend="Who are you registering?"
            value={subject}
            onValueChange={setSubject}
            options={[
              { value: "SELF", label: "Myself", description: `I am the ${noun}. The registration is linked to my account.` },
              {
                value: "OTHER",
                label: `A ${noun} on my team`,
                description: "As team manager, I am entering someone else's details. Make sure they have agreed.",
              },
            ]}
          />
        </FormSection>
      ) : (
        <input type="hidden" name="forSelf" value="SELF" />
      )}

      <FormSection step={step(1)} title={isPlayer ? "Team and position" : "Role and team"}>
        <RoleSection
          kind={kind}
          errors={errors}
          value={value}
          officialRole={officialRole}
          onOfficialRoleChange={setOfficialRole}
          teamSlot={
            needsTeam ? (
              edit ? (
                <div className="rounded-lg bg-cream-50 px-4 py-3 text-sm">
                  <input type="hidden" name="teamId" value={edit.team?.id ?? ""} />
                  <span className="font-semibold text-charcoal">Team:</span> {edit.team?.name ?? "None"}
                  <span className="text-charcoal-500"> (contact the organisers to change teams)</span>
                </div>
              ) : (
                <SelectField
                  key={subject}
                  name="teamId"
                  label="Team"
                  required
                  placeholder={teamChoices.length > 0 ? "Choose the team…" : "No approved teams yet"}
                  defaultValue={teamChoices.some((team) => team.id === defaultTeamId) ? defaultTeamId : ""}
                  options={teamChoices.map((team) => ({ value: team.id, label: `${team.name} · ${team.categoryName}` }))}
                  hint={forOther ? undefined : "Only approved teams are listed. Your team manager will be asked to confirm you."}
                  errors={errors.teamId}
                />
              )
            ) : null
          }
        />
      </FormSection>

      <FormSection step={step(2)} title="Personal details" description="Enter names exactly as they appear on official identification.">
        <FieldGrid columns={3}>
          <TextField name="firstName" label="First name" required autoComplete={forOther ? "off" : "given-name"} maxLength={60} defaultValue={value("firstName")} errors={errors.firstName} />
          <TextField name="otherNames" label="Other names (optional)" autoComplete={forOther ? "off" : "additional-name"} maxLength={80} defaultValue={value("otherNames")} errors={errors.otherNames} />
          <TextField name="lastName" label="Surname" required autoComplete={forOther ? "off" : "family-name"} maxLength={60} defaultValue={value("lastName")} errors={errors.lastName} />
        </FieldGrid>
        <FieldGrid columns={3}>
          <TextField
            name="dateOfBirth"
            label={isPlayer ? "Date of birth" : "Date of birth (optional)"}
            type="date"
            required={isPlayer}
            max={new Date().toISOString().slice(0, 10)}
            defaultValue={value("dateOfBirth")}
            hint={isPlayer ? (rules.ageNote ?? undefined) : undefined}
            errors={errors.dateOfBirth}
          />
          <SelectField
            name="gender"
            label={isPlayer ? "Gender" : "Gender (optional)"}
            required={isPlayer}
            defaultValue={value("gender")}
            options={[
              { value: "FEMALE", label: "Female" },
              { value: "MALE", label: "Male" },
            ]}
            errors={errors.gender}
          />
          <TextField name="nationality" label="Nationality" maxLength={60} defaultValue={value("nationality", "Ghanaian")} errors={errors.nationality} />
        </FieldGrid>
        <FieldGrid>
          <SelectField
            name="region"
            label="Home region (optional)"
            defaultValue={value("region")}
            options={GHANA_REGIONS.map((region) => ({ value: region, label: region }))}
            errors={errors.region}
          />
          <TextField name="district" label="District (optional)" maxLength={80} defaultValue={value("district")} errors={errors.district} />
        </FieldGrid>
      </FormSection>

      <FormSection step={step(3)} title="Contact" description="Only the organisers see contact details. They are never published.">
        <FieldGrid>
          <TextField
            name="phone"
            label={isPlayer ? "Phone number (optional)" : "Phone number"}
            type="tel"
            inputMode="tel"
            autoComplete={forOther ? "off" : "tel"}
            required={!isPlayer}
            defaultValue={value("phone")}
            errors={errors.phone}
          />
          <TextField
            name="email"
            label="Email address (optional)"
            type="email"
            inputMode="email"
            autoComplete={forOther ? "off" : "email"}
            defaultValue={value("email")}
            errors={errors.email}
          />
        </FieldGrid>
      </FormSection>

      <FormSection
        step={step(4)}
        title="Identification"
        description="Used only to verify eligibility. Identification details are never shown publicly or printed on badges."
      >
        <FieldGrid>
          <SelectField
            name="idType"
            label={rules.requireIdNumber && isPlayer ? "Document type" : "Document type (optional)"}
            required={rules.requireIdNumber && isPlayer}
            defaultValue={value("idType")}
            options={ID_TYPES.map((type) => ({ value: type, label: ID_TYPE_LABEL[type] }))}
            errors={errors.idType}
          />
          <TextField
            name="idNumber"
            label={rules.requireIdNumber && isPlayer ? "Document number" : "Document number (optional)"}
            required={rules.requireIdNumber && isPlayer}
            autoComplete="off"
            maxLength={40}
            defaultValue={value("idNumber")}
            errors={errors.idNumber}
          />
        </FieldGrid>
        <FileField
          name="idDocument"
          label={rules.requireIdDocument && isPlayer ? "Copy of the document" : "Copy of the document (optional)"}
          accept={acceptAttribute("DOCUMENT")}
          maxBytes={UPLOAD_RULES.DOCUMENT.maxBytes}
          required={rules.requireIdDocument && isPlayer && !edit}
          hint="A clear photo or scan. PDF, JPEG or PNG, up to 6 MB."
          errors={errors.idDocument}
        />
      </FormSection>

      <FormSection step={step(5)} title="Photo" description="Printed on the accreditation badge.">
        <FileField
          name="photo"
          label="Passport-style photo"
          accept={acceptAttribute("PHOTO")}
          maxBytes={UPLOAD_RULES.PHOTO.maxBytes}
          required={!edit}
          imagePreview
          currentUrl={edit?.photoUrl}
          currentLabel="The current photo stays unless you choose a new one."
          hint="Face the camera on a plain background, no hat or sunglasses. JPEG, PNG or WebP, up to 5 MB."
          errors={errors.photo}
        />
      </FormSection>

      <FormSection
        step={step(6)}
        title={isPlayer || kind === "COACH" ? "Emergency contact" : "Emergency contact (optional)"}
        description="Someone the medical team can call during the tournament. Never published."
      >
        <TextField name="emergencyName" label="Full name" required={kind !== "OFFICIAL"} maxLength={120} autoComplete="off" defaultValue={value("emergencyName")} errors={errors.emergencyName} />
        <FieldGrid>
          <TextField
            name="emergencyRelationship"
            label="Relationship"
            required={kind !== "OFFICIAL"}
            maxLength={60}
            placeholder="e.g. Mother, Brother, Guardian"
            defaultValue={value("emergencyRelationship")}
            errors={errors.emergencyRelationship}
          />
          <TextField
            name="emergencyPhone"
            label="Phone number"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            required={kind !== "OFFICIAL"}
            defaultValue={value("emergencyPhone")}
            errors={errors.emergencyPhone}
          />
        </FieldGrid>
      </FormSection>

      <FormSection step={step(7)} title="Declarations">
        <CheckboxField
          name="regulationsAccepted"
          required
          errors={errors.regulationsAccepted}
          label={forOther ? "The participant accepts the tournament regulations and code of conduct." : "I accept the tournament regulations and code of conduct."}
        />
        <CheckboxField
          name="accuracyConfirmed"
          required
          errors={errors.accuracyConfirmed}
          label={
            forOther
              ? "The information is accurate and the participant agreed to be registered."
              : "The information in this form is accurate and complete."
          }
        />
        <CheckboxField
          name="privacyConsent"
          required
          errors={errors.privacyConsent}
          label={
            <>
              {forOther ? "The participant has been told about the " : "I have read the "}
              <Link href="/privacy" className={LINK_CLASS} target="_blank">
                privacy notice
              </Link>{" "}
              and {forOther ? "agrees" : "agree"} to the processing of these details for the tournament.
            </>
          }
        />
        <CheckboxField
          name="mediaConsent"
          defaultChecked={value("mediaConsent") === "on"}
          errors={errors.mediaConsent}
          label="Optional: the name and photo may appear on the public website, team pages and tournament media."
        />
      </FormSection>

      <div className="flex flex-col-reverse items-stretch gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-charcoal-500">You will receive a reference number and can follow the review in the portal.</p>
        <PendingButton pending={pending} pendingLabel={edit ? "Resubmitting…" : "Submitting…"}>
          {edit ? "Resubmit for review" : `Submit ${noun} registration`}
        </PendingButton>
      </div>
    </form>
  );
}

