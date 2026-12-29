"use client";

import { useQuery } from "@tanstack/react-query";
import { Label } from "@workspace/ui/components/label";
import {
  RadioGroup,
  RadioGroupItem,
} from "@workspace/ui/components/radio-group";
import { cn } from "@workspace/ui/lib/utils";
import { getV1PublicPortalPaymentMethod as getAvailablePaymentMethods } from "@workspace/ui/services/user/user";
import type React from "react";
import { memo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useGlobalStore } from "@/stores/global";

interface PaymentMethodsProps {
  value: number;
  onChange: (value: number) => void;
  onAvailableMethodsChange?: (count: number) => void;
  balance?: boolean;
  free?: boolean;
  due?: number;
}

const PaymentMethods: React.FC<PaymentMethodsProps> = ({
  value,
  onChange,
  balance = true,
  free = false,
  due,
  onAvailableMethodsChange,
}) => {
  const { t } = useTranslation("subscribe");
  const { user } = useGlobalStore();

  const { data } = useQuery({
    queryKey: ["getAvailablePaymentMethods", { balance }],
    queryFn: async () => {
      const { data } = await getAvailablePaymentMethods();
      const list = data.data?.list || [];
      return balance ? list : list.filter((item) => item.id !== -1);
    },
  });

  const settlesWithBalance = free && !!data?.some((m) => m.id === -1);

  useEffect(() => {
    if (settlesWithBalance && value !== -1) onChange(-1);
  }, [settlesWithBalance, value, onChange]);

  const balanceShort =
    !free && due !== undefined && due > 0 && (user?.balance ?? 0) < due;
  const online = data?.find((m) => m.id !== -1)?.id;

  useEffect(() => {
    if (balanceShort && value === -1 && online !== undefined) onChange(online);
  }, [balanceShort, value, online, onChange]);

  // Only set a default when the current value is not a valid option.
  // This avoids resetting the user's selection on refetch (common on mobile).
  // Prefer non-balance methods when possible.
  useEffect(() => {
    if (!data || data.length === 0) return;
    const valid = data.some((m) => String(m.id) === String(value));
    if (valid) return;

    const preferred = data.find((m) => m.id !== -1)?.id ?? data[0]!.id;
    onChange(preferred);
  }, [data, onChange, value]);

  useEffect(() => {
    onAvailableMethodsChange?.(data?.length ?? 0);
  }, [data, onAvailableMethodsChange]);

  if (settlesWithBalance) return null;

  return (
    <>
      <div className="font-semibold">
        {t("paymentMethod", "Payment Method")}
      </div>
      <RadioGroup
        className="grid grid-cols-2 gap-2 md:grid-cols-5"
        onValueChange={(val) => {
          onChange(Number(val));
        }}
        value={String(value)}
      >
        {data?.map((item) => {
          const short = balanceShort && item.id === -1;
          return (
            <div className="relative" key={item.id}>
              <RadioGroupItem
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed disabled:opacity-0"
                disabled={short}
                id={String(item.id)}
                value={String(item.id)}
              />
              <Label
                className={cn(
                  "flex h-full flex-col items-center justify-start rounded-md border-2 border-muted bg-popover py-2 text-popover-foreground hover:bg-accent hover:text-accent-foreground",
                  String(value) === String(item.id)
                    ? "border-primary bg-primary/10 text-foreground"
                    : "",
                  short ? "opacity-50 hover:bg-popover" : ""
                )}
                htmlFor={String(item.id)}
              >
                <div className="flex size-12 items-center justify-center">
                  <img
                    alt={item.name}
                    height={48}
                    src={item.icon || "./assets/payment/balance.svg"}
                    width={48}
                  />
                </div>
                {short ? (
                  <span className="wrap-anywhere w-full text-center">
                    {t("balanceInsufficient", "Insufficient balance")}
                  </span>
                ) : (
                  <span className="w-full truncate text-center">
                    {item.name}
                  </span>
                )}
              </Label>
            </div>
          );
        })}
      </RadioGroup>
    </>
  );
};

export default memo(PaymentMethods);
