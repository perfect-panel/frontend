"use client";

import { useMutation } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { postV1PublicUserCommissionConvert as commissionConvert } from "@workspace/ui/services/user/user";
import { unitConversion } from "@workspace/ui/utils/unit-conversions";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Display } from "@/components/display";
import { useGlobalStore } from "@/stores/global";

interface CommissionConvertProps {
  namespace: "affiliate" | "wallet";
  onConverted?: () => Promise<unknown>;
  size?: "default" | "sm";
  variant?: "default" | "secondary" | "outline";
}

export default function CommissionConvert({
  namespace,
  onConverted,
  size = "default",
  variant = "outline",
}: Readonly<CommissionConvertProps>) {
  const { t } = useTranslation(namespace);
  const { user, getUserInfo } = useGlobalStore();
  const available = user?.commission ?? 0;
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");

  const mutation = useMutation({
    mutationFn: commissionConvert,
    onSuccess: async () => {
      toast.success(t("convertSuccess", "Commission converted to gift credit"));
      setOpen(false);
      setAmount("");
      await Promise.all([getUserInfo(), onConverted?.()]);
    },
    onError: () => {
      toast.error(t("convertFailed", "Conversion failed"));
    },
  });

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setAmount(String(unitConversion("centsToDollars", available)));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cents = unitConversion("dollarsToCents", amount);
    if (!Number.isFinite(cents) || cents <= 0) {
      toast.error(t("invalidConvertAmount", "Please enter a valid amount"));
      return;
    }
    if (cents > available) {
      toast.error(
        t("convertAmountExceeds", "Amount exceeds available commission")
      );
      return;
    }
    mutation.mutate({ amount: cents });
  };

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogTrigger asChild>
        <Button disabled={available <= 0} size={size} variant={variant}>
          {t("convertToGift", "Convert to Gift Credit")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {t("convertTitle", "Convert Commission to Gift Credit")}
            </DialogTitle>
            <DialogDescription>
              {t(
                "convertDescription",
                "Converted commission is credited to your gift balance at once and is applied automatically when you place an order. Gift credit cannot be withdrawn, and the conversion cannot be undone."
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-4">
            <label className="font-medium text-sm" htmlFor="convert-amount">
              {t("convertAmount", "Conversion Amount")}
            </label>
            <Input
              id="convert-amount"
              min="0"
              onChange={(event) => setAmount(event.target.value)}
              step="0.01"
              type="number"
              value={amount}
            />
            <p className="text-muted-foreground text-sm">
              {t("availableCommission", "Available Commission")}:{" "}
              <Display type="currency" value={available} />
            </p>
          </div>
          <DialogFooter>
            <Button disabled={mutation.isPending} type="submit">
              {mutation.isPending
                ? t("converting", "Converting...")
                : t("confirmConvert", "Confirm Conversion")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
