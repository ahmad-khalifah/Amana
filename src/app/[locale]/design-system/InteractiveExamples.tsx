"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MoneyError, parseAmount } from "@/lib/money/money";

/** Form validation, dialog and toast, the parts of the design system that need the browser. */
export function InteractiveExamples() {
  const t = useTranslations("ui");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | undefined>();

  return (
    <>
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t("designSystem.forms")}</h2>
        <Card className="max-w-md">
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              try {
                parseAmount(amount, "NGN");
                setError(undefined);
                toast.success(t("designSystem.toastSaved"));
              } catch (err) {
                if (err instanceof MoneyError) setError(t("designSystem.amountError"));
                else throw err;
              }
            }}
          >
            <Field id="ds-amount" label={t("designSystem.amountLabel")} hint={t("designSystem.amountHint")} error={error}>
              {(control) => (
                <Input
                  {...control}
                  inputMode="decimal"
                  autoComplete="off"
                  dir="ltr"
                  className="tabular text-start"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              )}
            </Field>
            <Button type="submit" block>
              {t("actions.continue")}
            </Button>
          </form>
        </Card>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t("designSystem.feedback")}</h2>
        <div className="flex flex-wrap gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary">{t("designSystem.openDialog")}</Button>
            </DialogTrigger>
            <DialogContent closeLabel={t("actions.close")}>
              <DialogTitle>{t("designSystem.dialogTitle")}</DialogTitle>
              <DialogDescription>{t("designSystem.dialogBody")}</DialogDescription>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse">
                <DialogClose asChild>
                  <Button block>{t("actions.confirm")}</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="secondary" block>
                    {t("actions.cancel")}
                  </Button>
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>
          <Button variant="ghost" onClick={() => toast.success(t("designSystem.toastSaved"))}>
            {t("designSystem.showToast")}
          </Button>
        </div>
      </section>
    </>
  );
}
