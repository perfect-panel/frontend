"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import { postV1PublicUserCommissionConvert as commissionConvert } from "@workspace/ui/services/user/user";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Display } from "@/components/display";
import { useGlobalStore } from "@/stores/global";

interface CommissionDeductProps {
  order?: { amount?: number; fee_amount?: number };
}

export default function CommissionDeduct({
  order,
}: Readonly<CommissionDeductProps>) {
  const { t } = useTranslation("subscribe");
  const { user, getUserInfo } = useGlobalStore();
  const queryClient = useQueryClient();
  const available = user?.commission ?? 0;
  const due = Math.max((order?.amount ?? 0) - (order?.fee_amount ?? 0), 0);
  const deduct = Math.min(available, due);

  const mutation = useMutation({
    mutationFn: commissionConvert,
    onSuccess: async () => {
      await getUserInfo();
      await queryClient.invalidateQueries({ queryKey: ["preCreateOrder"] });
    },
    onError: () => {
      toast.error(t("commissionDeductFailed", "Conversion failed"));
    },
  });

  if (deduct <= 0) return null;

  return (
    <div className="flex flex-col gap-2 rounded-md border p-3">
      <div className="flex items-center justify-between gap-2">
        <span>
          {t("commissionDeductHint", "Available commission")}{" "}
          <Display type="currency" value={available} />
        </span>
        <Button
          disabled={mutation.isPending}
          onClick={() => mutation.mutate({ amount: deduct })}
          size="sm"
          type="button"
          variant="secondary"
        >
          {t("commissionDeduct", "Use commission")}{" "}
          <Display type="currency" value={deduct} />
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        {t(
          "commissionDeductNote",
          "Converted to gift credit, which cannot be withdrawn."
        )}
      </p>
    </div>
  );
}
