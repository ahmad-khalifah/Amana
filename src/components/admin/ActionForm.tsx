"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { FormMessage } from "@/components/forms/FormParts";
import type { AdminState } from "@/features/admin/actions";

/** A form for an admin server action, showing its result above the fields. */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: (prev: AdminState, form: FormData) => Promise<AdminState>;
  children: React.ReactNode;
  className?: string;
}) {
  const t = useTranslations();
  const [state, formAction] = useActionState(action, { status: "idle" });
  return (
    <form action={formAction} noValidate className={cn("flex flex-col gap-4", className)}>
      {state.message ? <FormMessage tone={state.status === "error" ? "error" : "info"}>{t(state.message)}</FormMessage> : null}
      {children}
    </form>
  );
}
