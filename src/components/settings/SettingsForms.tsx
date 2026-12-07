"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Field, Input } from "@/components/ui/field";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { changePassword, changePhone, savePreferences, type SettingsState } from "@/features/settings/actions";
import type { Preferences } from "@/features/settings/queries";

const idle: SettingsState = { status: "idle" };

function useMessages(state: SettingsState) {
  const t = useTranslations();
  const err = (name: string) => (state.errors?.[name] ? t(state.errors[name]!) : undefined);
  const banner = state.message ? (
    <FormMessage tone={state.status === "saved" ? "info" : "error"}>{t(state.message)}</FormMessage>
  ) : null;
  return { t, err, banner };
}

export function PhoneForm({ current }: { current: string | null }) {
  const [state, action] = useActionState(changePhone, idle);
  const { t, err, banner } = useMessages(state);
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {banner}
      <Field id="phone" label={t("settings.personal.phoneLabel")} hint={t("settings.personal.phoneHint")} error={err("phone")}>
        {(p) => (
          <Input {...p} name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" defaultValue={current ?? ""} maxLength={20} required />
        )}
      </Field>
      <SubmitButton variant="secondary">{t("settings.personal.phoneSubmit")}</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, idle);
  const { t, err, banner } = useMessages(state);
  return (
    <form action={action} noValidate className="flex flex-col gap-4" key={state.status === "saved" ? "done" : "form"}>
      {banner}
      <Field id="current" label={t("settings.security.current")} error={err("current")}>
        {(p) => <Input {...p} name="current" type="password" autoComplete="current-password" required />}
      </Field>
      <Field id="password" label={t("settings.security.new")} hint={t("settings.security.newHint")} error={err("password")}>
        {(p) => <Input {...p} name="password" type="password" autoComplete="new-password" required maxLength={72} />}
      </Field>
      <Field id="confirm" label={t("settings.security.confirm")} error={err("confirm")}>
        {(p) => <Input {...p} name="confirm" type="password" autoComplete="new-password" required maxLength={72} />}
      </Field>
      <SubmitButton variant="primary">{t("settings.security.submit")}</SubmitButton>
    </form>
  );
}

interface ToggleProps {
  name: keyof Preferences;
  label: string;
  hint: string;
  defaultChecked?: boolean;
  /** Shown as on and not changeable. */
  locked?: boolean;
  lockedLabel?: string;
}

/** A switch-style checkbox row. Uses a native checkbox so it works without JavaScript. */
export function Toggle({ name, label, hint, defaultChecked, locked, lockedLabel }: ToggleProps) {
  const id = `pref-${name}`;
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <label htmlFor={id} className="flex min-w-0 flex-col gap-0.5">
        <span className="text-base font-medium">{label}</span>
        <span id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </span>
      </label>
      {locked ? (
        <span className="shrink-0 rounded-full bg-surface-muted px-3 py-1 text-sm font-medium text-muted-foreground">{lockedLabel}</span>
      ) : (
        <input
          id={id}
          name={name}
          type="checkbox"
          role="switch"
          defaultChecked={defaultChecked}
          aria-describedby={`${id}-hint`}
          className="mt-1 size-6 shrink-0 accent-[var(--color-primary)]"
        />
      )}
    </div>
  );
}

/**
 * Saves all three preferences at once. Each screen shows its own toggles and carries the others
 * in hidden fields, so saving one screen never resets the other.
 */
export function PreferencesForm({
  prefs,
  show,
  children,
}: {
  prefs: Preferences;
  show: (keyof Preferences)[];
  children: React.ReactNode;
}) {
  const [state, action] = useActionState(savePreferences, idle);
  const { t, banner } = useMessages(state);
  const hidden = (Object.keys(prefs) as (keyof Preferences)[]).filter((k) => !show.includes(k) && prefs[k]);
  return (
    <form action={action} className="flex flex-col gap-2">
      {banner}
      {hidden.map((k) => (
        <input key={k} type="hidden" name={k} value="on" />
      ))}
      <div className="divide-y divide-border">{children}</div>
      <SubmitButton variant="primary">{t("settings.save")}</SubmitButton>
    </form>
  );
}
