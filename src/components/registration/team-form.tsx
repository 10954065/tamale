"use client";

import Link from "next/link";
import { FormAlert, TextField } from "@/components/account/form-controls";
import { CheckboxField, FieldGrid, FileField, FormSection, PendingButton, SelectField, useManualAction } from "@/components/registration/fields";
import { acceptAttribute, UPLOAD_RULES } from "@/lib/files/upload-rules";
import { submitTeamAction } from "@/lib/registrations/actions";
import { GHANA_REGIONS } from "@/lib/registrations/choices";
import type { CategoryOption } from "@/services/registrations/options";

const LINK_CLASS = "font-semibold text-forest-800 underline underline-offset-4";

export interface TeamFormProps {
  categories: CategoryOption[];
  account: { name: string; email: string; phone: string };
  edit?: { registrationId: string; values: Record<string, string>; categoryName: string; logoUrl: string | null };
}

const GENDER_NOTE = { MALE: "men", FEMALE: "women", MIXED: "mixed" } as const;

export function TeamRegistrationForm({ categories, account, edit }: TeamFormProps) {
  const { state, pending, onSubmit, formRef, errors } = useManualAction(submitTeamAction);
  const initial = edit?.values ?? {};
  const value = (key: string, fallback = "") => initial[key] ?? fallback;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate={false} className="space-y-6">
      {edit ? <input type="hidden" name="registrationId" value={edit.registrationId} /> : null}
      <FormAlert state={state} />

      <FormSection step={1} title="The team" description="How the team will appear on fixtures, standings and badges.">
        <FieldGrid>
          <TextField name="name" label="Team name" required maxLength={80} defaultValue={value("name")} errors={errors.name} />
          <TextField
            name="shortName"
            label="Short name (optional)"
            maxLength={16}
            defaultValue={value("shortName")}
            errors={errors.shortName}
            hint="Used where space is tight, for example TAM-STARS."
          />
        </FieldGrid>
        {edit ? (
          <div className="rounded-lg bg-cream-50 px-4 py-3 text-sm">
            <input type="hidden" name="categoryId" value={value("categoryId")} />
            <span className="font-semibold text-charcoal">Category:</span> {edit.categoryName}
            <span className="text-charcoal-500"> (cannot be changed on a correction)</span>
          </div>
        ) : (
          <SelectField
            name="categoryId"
            label="Competition category"
            required
            placeholder="Choose a category…"
            options={categories.map((category) => ({
              value: category.id,
              label: `${category.name} (${GENDER_NOTE[category.gender]})${category.full ? " · full" : ""}`,
              disabled: category.full,
            }))}
            errors={errors.categoryId}
          />
        )}
        <TextField
          name="institution"
          label="School, club or institution (optional)"
          maxLength={120}
          defaultValue={value("institution")}
          errors={errors.institution}
        />
      </FormSection>

      <FormSection step={2} title="Home base" description="Where the team is based.">
        <FieldGrid>
          <SelectField
            name="region"
            label="Region"
            required
            defaultValue={value("region", "Northern Region")}
            options={GHANA_REGIONS.map((region) => ({ value: region, label: region }))}
            errors={errors.region}
          />
          <TextField name="district" label="District or municipality" required maxLength={80} defaultValue={value("district")} errors={errors.district} />
        </FieldGrid>
        <TextField name="address" label="Address (optional)" maxLength={200} defaultValue={value("address")} errors={errors.address} />
      </FormSection>

      <FormSection
        step={3}
        title="Team manager"
        description="The organisers' contact for this team. These details are never published."
      >
        <TextField
          name="managerName"
          label="Full name"
          required
          autoComplete="name"
          maxLength={120}
          defaultValue={value("managerName", account.name)}
          errors={errors.managerName}
        />
        <FieldGrid>
          <TextField
            name="managerPhone"
            label="Phone number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            defaultValue={value("managerPhone", account.phone)}
            errors={errors.managerPhone}
          />
          <TextField
            name="managerEmail"
            label="Email address"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            defaultValue={value("managerEmail", account.email)}
            errors={errors.managerEmail}
          />
        </FieldGrid>
        <FieldGrid>
          <TextField
            name="altContactName"
            label="Alternative contact (optional)"
            maxLength={120}
            defaultValue={value("altContactName")}
            errors={errors.altContactName}
          />
          <TextField
            name="altContactPhone"
            label="Alternative contact phone (optional)"
            type="tel"
            inputMode="tel"
            defaultValue={value("altContactPhone")}
            errors={errors.altContactPhone}
          />
        </FieldGrid>
      </FormSection>

      <FormSection step={4} title="Crest and documents" description="Optional, but they speed up approval.">
        <FileField
          name="logo"
          label="Team logo or crest"
          accept={acceptAttribute("LOGO")}
          maxBytes={UPLOAD_RULES.LOGO.maxBytes}
          imagePreview
          currentUrl={edit?.logoUrl}
          currentLabel="The current logo stays unless you choose a new one."
          hint="A square image works best. JPEG, PNG or WebP, up to 3 MB. Shown publicly once the team is approved."
          errors={errors.logo}
        />
        <FileField
          name="affiliationLetter"
          label="Affiliation or endorsement letter"
          accept={acceptAttribute("DOCUMENT")}
          maxBytes={UPLOAD_RULES.DOCUMENT.maxBytes}
          hint="From your school, club or district association. PDF, JPEG or PNG, up to 6 MB. Only the organisers see it."
          errors={errors.affiliationLetter}
        />
      </FormSection>

      <FormSection step={5} title="Declarations">
        <CheckboxField
          name="regulationsAccepted"
          required
          errors={errors.regulationsAccepted}
          label="I have read and accept the tournament regulations on behalf of the team."
        />
        <CheckboxField
          name="accuracyConfirmed"
          required
          errors={errors.accuracyConfirmed}
          label="The information in this form is accurate, and I am authorised to register this team."
        />
        <CheckboxField
          name="privacyConsent"
          required
          errors={errors.privacyConsent}
          label={
            <>
              I have read the{" "}
              <Link href="/privacy" className={LINK_CLASS} target="_blank">
                privacy notice
              </Link>{" "}
              and agree to the processing of these details for the tournament.
            </>
          }
        />
      </FormSection>

      <div className="flex flex-col-reverse items-stretch gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-charcoal-500">You will receive a reference number and can follow the review in the portal.</p>
        <PendingButton pending={pending} pendingLabel={edit ? "Resubmitting…" : "Submitting…"}>
          {edit ? "Resubmit for review" : "Submit team registration"}
        </PendingButton>
      </div>
    </form>
  );
}
