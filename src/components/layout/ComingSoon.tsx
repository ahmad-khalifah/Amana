import { getTranslations } from "next-intl/server";
import { Hourglass } from "lucide-react";
import { EmptyState } from "@/components/ui/feedback";
import { Card } from "@/components/ui/card";

export async function ComingSoon() {
  const t = await getTranslations("ui.comingSoon");
  return (
    <Card className="mx-5 md:mx-8">
      <EmptyState icon={<Hourglass />} title={t("title")} body={t("body")} />
    </Card>
  );
}
