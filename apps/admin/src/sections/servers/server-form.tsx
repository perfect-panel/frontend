"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { ScrollArea } from "@workspace/ui/components/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@workspace/ui/components/sheet";
import { Switch } from "@workspace/ui/components/switch";
import { EnhancedInput } from "@workspace/ui/composed/enhanced-input";
import { Icon } from "@workspace/ui/composed/icon";
import { cn } from "@workspace/ui/lib/utils";
import { type ReactNode, useId, useRef, useState } from "react";
import { type Resolver, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useNode } from "@/stores/node";
import { canonicalListenerType } from "@/utils/listeners";
import {
  type FieldConfig,
  formSchema,
  getLabel,
  getProtocolDefaultConfig,
  getProtocolFormValues,
  getUneditableProtocols,
  type ProtocolType,
  preserveUneditableProtocols,
  useProtocolFields,
} from "./form-schema";
import {
  canReturnToLegacy,
  copyListener,
  keepListener,
  listenerRowKey,
} from "./form-schema/listeners";

function getFieldLabel(field: FieldConfig) {
  return (
    <>
      {field.label}
      {field.required ? (
        <span aria-hidden="true" className="ml-1 text-destructive">
          *
        </span>
      ) : null}
    </>
  );
}

function getVisibleRequiredFields(
  fields: FieldConfig[],
  protocolData: Record<string, any>
) {
  return fields.filter(
    (field) =>
      field.required && (!field.condition || field.condition(protocolData, {}))
  );
}

const PRESERVED_HIDDEN_PROTOCOL_FIELDS = new Set([
  "server_key",
  "reality_private_key",
  "reality_public_key",
  "reality_short_id",
  "encryption_ticket",
  "encryption_server_padding",
  "encryption_private_key",
  "encryption_client_padding",
  "encryption_password",
  "obfs_password",
]);

function DynamicField({
  field,
  control,
  form,
  protocolIndex,
  protocolData,
}: {
  field: FieldConfig;
  control: any;
  form: any;
  protocolIndex: number;
  protocolData: any;
}) {
  const fieldName = `protocols.${protocolIndex}.${field.name}` as const;

  if (field.condition && !field.condition(protocolData, {})) {
    return null;
  }

  const commonProps = {
    control,
    name: fieldName,
  };

  switch (field.type) {
    case "input":
      return (
        <FormField
          {...commonProps}
          render={({ field: fieldProps }) => (
            <FormItem>
              <FormLabel>{getFieldLabel(field)}</FormLabel>
              <FormControl>
                <EnhancedInput
                  {...fieldProps}
                  onValueChange={(v) => fieldProps.onChange(v)}
                  placeholder={field.placeholder}
                  suffix={
                    field.generate ? (
                      field.generate.functions &&
                      field.generate.functions.length > 0 ? (
                        <DropdownMenu modal={false}>
                          <DropdownMenuTrigger asChild>
                            <Button size="sm" type="button" variant="ghost">
                              <Icon className="h-4 w-4" icon="mdi:key" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {field.generate.functions.map((genFunc, idx) => (
                              <DropdownMenuItem
                                key={idx}
                                onClick={async () => {
                                  const result =
                                    await genFunc.function(protocolData);
                                  if (typeof result === "string") {
                                    fieldProps.onChange(result);
                                  } else if (field.generate!.updateFields) {
                                    Object.entries(
                                      field.generate!.updateFields
                                    ).forEach(([fieldName, resultKey]) => {
                                      const fullFieldName = `protocols.${protocolIndex}.${fieldName}`;
                                      form.setValue(
                                        fullFieldName,
                                        (result as any)[resultKey]
                                      );
                                    });
                                  } else if (result.privateKey) {
                                    fieldProps.onChange(result.privateKey);
                                  }
                                }}
                              >
                                {genFunc.label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : field.generate.function ? (
                        <Button
                          onClick={async () => {
                            const result =
                              await field.generate!.function!(protocolData);
                            if (typeof result === "string") {
                              fieldProps.onChange(result);
                            } else if (field.generate!.updateFields) {
                              Object.entries(
                                field.generate!.updateFields
                              ).forEach(([fieldName, resultKey]) => {
                                const fullFieldName = `protocols.${protocolIndex}.${fieldName}`;
                                form.setValue(
                                  fullFieldName,
                                  (result as any)[resultKey]
                                );
                              });
                            } else if (result.privateKey) {
                              fieldProps.onChange(result.privateKey);
                            }
                          }}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          <Icon className="h-4 w-4" icon="mdi:key" />
                        </Button>
                      ) : null
                    ) : (
                      field.suffix
                    )
                  }
                  type="text"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      );

    case "number":
      return (
        <FormField
          {...commonProps}
          render={({ field: fieldProps }) => (
            <FormItem>
              <FormLabel>{getFieldLabel(field)}</FormLabel>
              <FormControl>
                <EnhancedInput
                  {...fieldProps}
                  max={field.max}
                  min={field.min}
                  onValueChange={(v) => fieldProps.onChange(v)}
                  placeholder={field.placeholder}
                  step={field.step || 1}
                  suffix={field.suffix}
                  type="number"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      );

    case "select":
      if (!field.options || field.options.length <= 1) {
        return null;
      }

      return (
        <FormField
          {...commonProps}
          render={({ field: fieldProps }) => (
            <FormItem>
              <FormLabel>{getFieldLabel(field)}</FormLabel>
              <FormControl>
                <Select
                  onValueChange={(value) => {
                    fieldProps.onChange(value);
                    if (field.name === "security") {
                      if (
                        value === "tls" &&
                        protocolData.cert_mode === "none"
                      ) {
                        form.setValue(
                          `protocols.${protocolIndex}.cert_mode`,
                          "self"
                        );
                      }
                      if (value === "reality") {
                        form.setValue(
                          `protocols.${protocolIndex}.transport`,
                          "tcp"
                        );
                        form.setValue(
                          `protocols.${protocolIndex}.cert_mode`,
                          "none"
                        );
                      }
                    }
                    if (field.name === "plugin" && value === "none") {
                      form.setValue(
                        `protocols.${protocolIndex}.plugin_opts`,
                        null
                      );
                    }
                  }}
                  value={String(fieldProps.value ?? field.defaultValue ?? "")}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {field.options?.map((option) => (
                      <SelectItem key={option} value={option}>
                        {getLabel(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      );

    case "switch":
      return (
        <FormField
          {...commonProps}
          render={({ field: fieldProps }) => (
            <FormItem>
              <FormLabel>{getFieldLabel(field)}</FormLabel>
              <FormControl>
                <div className="pt-2">
                  <Switch
                    checked={!!fieldProps.value}
                    onCheckedChange={(checked) => fieldProps.onChange(checked)}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      );

    case "textarea":
      return (
        <FormField
          {...commonProps}
          render={({ field: fieldProps }) => (
            <FormItem className="col-span-2">
              <FormLabel>{getFieldLabel(field)}</FormLabel>
              <FormControl>
                <textarea
                  {...fieldProps}
                  className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  onChange={(e) => fieldProps.onChange(e.target.value)}
                  placeholder={field.placeholder}
                  value={fieldProps.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      );

    case "string-list":
      return (
        <FormField
          {...commonProps}
          render={({ field: fieldProps }) => (
            <FormItem className="col-span-2">
              <FormLabel>{getFieldLabel(field)}</FormLabel>
              <FormControl>
                <textarea
                  className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  onChange={(event) =>
                    fieldProps.onChange(
                      event.target.value
                        .split("\n")
                        .map((value) => value.trim())
                        .filter(Boolean)
                    )
                  }
                  placeholder={field.placeholder}
                  value={
                    Array.isArray(fieldProps.value)
                      ? fieldProps.value.join("\n")
                      : ""
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      );

    case "json":
      return (
        <FormField
          {...commonProps}
          render={({ field: fieldProps }) => (
            <FormItem className="col-span-2">
              <FormLabel>{getFieldLabel(field)}</FormLabel>
              <FormControl>
                <textarea
                  className="flex min-h-32 w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  onChange={(event) => fieldProps.onChange(event.target.value)}
                  placeholder={field.placeholder}
                  value={
                    typeof fieldProps.value === "string"
                      ? fieldProps.value
                      : fieldProps.value
                        ? JSON.stringify(fieldProps.value, null, 2)
                        : ""
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      );

    default:
      return null;
  }
}

function renderFieldsByGroup(
  fields: FieldConfig[],
  group: string,
  control: any,
  form: any,
  protocolIndex: number,
  protocolData: any
) {
  const groupFields = fields.filter((field) => field.group === group);
  if (groupFields.length === 0) return null;

  return (
    <div className="grid grid-cols-2 gap-4">
      {groupFields.map((field) => (
        <DynamicField
          control={control}
          field={field}
          form={form}
          key={field.name}
          protocolData={protocolData}
          protocolIndex={protocolIndex}
        />
      ))}
    </div>
  );
}

function renderGroupCard(
  title: string,
  fields: FieldConfig[],
  group: string,
  control: any,
  form: any,
  protocolIndex: number,
  protocolData: any
) {
  const groupFields = fields.filter((field) => field.group === group);
  if (groupFields.length === 0) return null;

  const visibleFields = groupFields.filter(
    (field) => !field.condition || field.condition(protocolData, {})
  );

  if (visibleFields.length === 0) return null;

  return (
    <div className="relative">
      <fieldset className="rounded-lg border border-border">
        <legend className="ml-3 bg-background px-1 py-1 font-medium text-foreground text-sm">
          {title}
        </legend>
        <div className="p-4 pt-2">
          {renderFieldsByGroup(
            fields,
            group,
            control,
            form,
            protocolIndex,
            protocolData
          )}
        </div>
      </fieldset>
    </div>
  );
}

export default function ServerForm(props: {
  trigger: ReactNode;
  title: string;
  loading?: boolean;
  initialValues?: Partial<API.Server>;
  listenerIdSupported?: boolean;
  onSubmit: (values: Partial<API.Server>) => Promise<boolean> | boolean;
}) {
  const { trigger, title, loading, onSubmit } = props;
  const [initialValues, setEditSnapshot] = useState(props.initialValues);
  const listenerIdSupported =
    props.listenerIdSupported ?? !!props.initialValues?.listener_revision;
  const nextRowKey = useRef(0);
  const modeId = useId();
  const { t } = useTranslation("servers");
  const [open, setOpen] = useState(false);
  const [accordionValue, setAccordionValue] = useState("");

  const { isProtocolUsedInNodes } = useNode();
  const PROTOCOL_FIELDS = useProtocolFields();
  const uneditableProtocols = getUneditableProtocols(initialValues?.protocols);

  const form = useForm<Record<string, any>>({
    resolver: zodResolver(formSchema) as unknown as Resolver<
      Record<string, any>
    >,
    defaultValues: {
      name: "",
      address: "",
      country: "",
      city: "",
      protocols: [] as any[],
      ...initialValues,
    },
  });
  const { control } = form;

  const listenerMode = useWatch({ control, name: "listener_mode" });
  const protocolsValues = useWatch({ control, name: "protocols" });

  function validateEnabledProtocols(values: Record<string, any>) {
    let firstInvalidProtocol: string | undefined;

    for (const [index, protocol] of (values?.protocols || []).entries()) {
      if (!protocol?.enable) continue;

      const protocolType = protocol.type as ProtocolType;
      const fields = PROTOCOL_FIELDS[protocolType] || [];
      const requiredFields = getVisibleRequiredFields(fields, protocol);

      for (const field of requiredFields) {
        const value = protocol[field.name];
        const fieldPath = `protocols.${index}.${field.name}` as any;

        if (field.type === "number") {
          const numericValue =
            typeof value === "number" ? value : Number(value ?? Number.NaN);
          const hasValue = Number.isFinite(numericValue);
          const inMinRange =
            field.min === undefined || numericValue >= field.min;
          const inMaxRange =
            field.max === undefined || numericValue <= field.max;

          if (!(hasValue && inMinRange && inMaxRange)) {
            form.setError(fieldPath, {
              type: "manual",
              message: t(
                "validation.requiredNumberField",
                "{{field}} is required and must be between {{min}} and {{max}}",
                {
                  field: field.label,
                  min: field.min ?? 0,
                  max: field.max ?? 65_535,
                }
              ),
            });
            firstInvalidProtocol ??= listenerRowKey(protocolsValues[index]);
          }
          continue;
        }

        if (field.type === "select") {
          const hasValue = typeof value === "string" && value.trim().length > 0;
          const isAllowed =
            !field.options || (hasValue && field.options.includes(value));

          if (!(hasValue && isAllowed)) {
            form.setError(fieldPath, {
              type: "manual",
              message: t(
                "validation.requiredSelectField",
                "{{field}} is required",
                { field: field.label }
              ),
            });
            firstInvalidProtocol ??= listenerRowKey(protocolsValues[index]);
          }
          continue;
        }

        const hasValue =
          typeof value === "string"
            ? value.trim().length > 0
            : value !== null && value !== undefined;

        if (!hasValue) {
          form.setError(fieldPath, {
            type: "manual",
            message: t("validation.requiredField", "{{field}} is required", {
              field: field.label,
            }),
          });
          firstInvalidProtocol ??= listenerRowKey(protocolsValues[index]);
        }
      }
    }

    if (firstInvalidProtocol) {
      setAccordionValue(firstInvalidProtocol);
      return false;
    }

    return true;
  }

  async function handleSubmit(values: Record<string, any>) {
    form.clearErrors();

    if (
      !listenerIdSupported &&
      (listenerMode || initialValues?.listener_revision)
    ) {
      toast.error(
        t(
          "listener_api_changed",
          "The server no longer advertises listener IDs. Reopen the form with the current configuration."
        )
      );
      return;
    }

    if (!validateEnabledProtocols(values)) {
      return;
    }

    const filteredProtocols = (values?.protocols || [])
      .filter((row: Record<string, any>, i: number) =>
        keepListener(
          row,
          protocolsValues[i],
          !!listenerMode && !initialValues?.listener_mode,
          initialValues?.protocols || []
        )
      )
      .map((protocol: any) => {
        const protocolType = protocol.type as ProtocolType;
        const fields = PROTOCOL_FIELDS[protocolType] || [];
        const fieldNames = [...new Set(fields.map((field) => field.name))];
        const hiddenFieldNames = new Set(
          fieldNames.filter((name) => {
            const sameName = fields.filter((field) => field.name === name);
            return sameName.every(
              (field) => field.condition && !field.condition(protocol, {})
            );
          })
        );
        const normalized = Object.fromEntries(
          Object.entries(protocol).filter(([key]) => {
            if (
              hiddenFieldNames.has(key) &&
              !PRESERVED_HIDDEN_PROTOCOL_FIELDS.has(key)
            ) {
              return false;
            }

            return true;
          })
        );
        if (normalized.plugin === "none") {
          normalized.plugin = undefined;
          normalized.plugin_opts = undefined;
        }
        if (normalized.multiplex === "none") {
          normalized.multiplex = undefined;
        }
        return normalized;
      });

    const protocols = preserveUneditableProtocols(
      filteredProtocols,
      initialValues?.protocols
    ) as API.Protocol[];
    if (!(listenerMode || validateLegacyRows(protocols))) return;
    const result = {
      ...(listenerIdSupported && { listener_mode: !!listenerMode }),
      ...(listenerIdSupported &&
        initialValues?.id && {
          listener_revision: initialValues.listener_revision || 0,
        }),
      name: values.name,
      country: values.country,
      city: values.city,
      address: values.address,
      protocols,
    };

    const ok = await onSubmit(result);
    if (ok) {
      form.reset();
      setOpen(false);
    }
  }

  function addListener(row: Record<string, any>) {
    const key = `draft-${nextRowKey.current++}`;
    form.setValue("protocols", [
      ...protocolsValues,
      { ...row, enable: true, _key: key },
    ]);
    setAccordionValue(key);
  }

  function validateLegacyRows(rows: Record<string, any>[]) {
    if (
      initialValues?.listener_mode &&
      !canReturnToLegacy(rows, initialValues.protocols || [])
    ) {
      toast.error(
        t(
          "listener_rollback_unavailable",
          "Keep only the original listener for each protocol before returning to compatibility mode."
        )
      );
      return false;
    }
    if (
      new Set(rows.map((row) => canonicalListenerType(row.type))).size !==
      rows.length
    ) {
      toast.error(
        t(
          "listener_duplicate_types",
          "Remove duplicate protocol entries before turning off listener IDs."
        )
      );
      return false;
    }
    return true;
  }

  function changeListenerMode(checked: boolean) {
    if (!checked) {
      const retained = protocolsValues.filter((row: Record<string, any>) =>
        keepListener(row, row, false, [])
      );
      if (
        !validateLegacyRows(
          preserveUneditableProtocols(retained, initialValues?.protocols)
        )
      )
        return;
    }
    form.setValue("listener_mode", checked);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const snapshot = props.initialValues;
      setEditSnapshot(snapshot);
      setAccordionValue("");
      form.reset({
        name: "",
        address: "",
        country: "",
        city: "",
        ...snapshot,
        protocols: getProtocolFormValues(snapshot?.protocols),
      });
    }
    setOpen(nextOpen);
  }

  return (
    <Sheet onOpenChange={handleOpenChange} open={open}>
      <SheetTrigger asChild>
        {typeof trigger === "string" ? <Button>{trigger}</Button> : trigger}
      </SheetTrigger>
      <SheetContent className="w-[700px] max-w-full gap-0 md:max-w-3xl">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription className="sr-only">
            {t(
              "protocol_configurations_desc",
              "Enable and configure the required protocol types"
            )}
          </SheetDescription>
        </SheetHeader>
        <ScrollArea className="h-[calc(100dvh-48px-36px-36px-env(safe-area-inset-top))]">
          <Form {...form}>
            <form className="grid grid-cols-1 gap-2 px-6 pt-4">
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                <FormField
                  control={control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("name", "Name")}</FormLabel>
                      <FormControl>
                        <EnhancedInput
                          {...field}
                          onValueChange={(v) => field.onChange(v)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("address", "Address")}</FormLabel>
                      <FormControl>
                        <EnhancedInput
                          {...field}
                          onValueChange={(v) => field.onChange(v)}
                          placeholder={t(
                            "address_placeholder",
                            "Server address"
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("country", "Country")}</FormLabel>
                      <FormControl>
                        <EnhancedInput
                          {...field}
                          onValueChange={(v) => field.onChange(v)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("city", "City")}</FormLabel>
                      <FormControl>
                        <EnhancedInput
                          {...field}
                          onValueChange={(v) => field.onChange(v)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="my-3">
                <h3 className="font-semibold text-foreground text-sm">
                  {t("protocol_configurations", "Protocol Configurations")}
                </h3>
                <p className="mt-1 text-muted-foreground text-xs">
                  {t(
                    "protocol_configurations_desc",
                    "Enable and configure the required protocol types"
                  )}
                </p>
              </div>

              {uneditableProtocols.length > 0 && (
                <p className="mb-3 text-muted-foreground text-xs">
                  {t(
                    "uneditable_protocols_preserved",
                    "These protocols are not editable in this panel and will be preserved when saving: {{protocols}}",
                    {
                      protocols: uneditableProtocols
                        .map((protocol) => protocol.type)
                        .join(", "),
                    }
                  )}
                </p>
              )}
              {listenerIdSupported && (
                <label className="flex items-center gap-2" htmlFor={modeId}>
                  <Switch
                    checked={!!listenerMode}
                    id={modeId}
                    onCheckedChange={changeListenerMode}
                  />
                  {t(
                    "listener_mode",
                    "Use listener IDs (requires updated node software)"
                  )}
                </label>
              )}
              <Accordion
                className="w-full space-y-3"
                collapsible
                onValueChange={setAccordionValue}
                type="single"
                value={accordionValue}
              >
                {(protocolsValues || []).map(
                  (current: Record<string, any>, i: number) => {
                    const type = current.type as ProtocolType;
                    const rowKey = listenerRowKey(current);
                    const referenced =
                      !!initialValues?.id &&
                      !current._key &&
                      (current.listener_id ||
                        !initialValues.listener_revision) &&
                      isProtocolUsedInNodes(
                        initialValues.id,
                        type,
                        current.listener_id
                      );
                    const isEnabled = current?.enable;
                    const fields = PROTOCOL_FIELDS[type] || [];
                    return (
                      <AccordionItem
                        className="mb-2 rounded-lg border"
                        key={rowKey}
                        value={rowKey}
                      >
                        <div className="flex items-center pr-4">
                          <div className="min-w-0 flex-1">
                            <AccordionTrigger className="px-4 py-3 hover:no-underline">
                              <div className="flex w-full items-center justify-between">
                                <div className="flex flex-col items-start gap-1">
                                  <div className="flex items-center gap-1">
                                    <span className="font-medium capitalize">
                                      {type}
                                    </span>
                                    {current.transport && (
                                      <Badge
                                        className="text-xs"
                                        variant="secondary"
                                      >
                                        {current.transport.toUpperCase()}
                                      </Badge>
                                    )}
                                    {current.security &&
                                      current.security !== "none" && (
                                        <Badge
                                          className="text-xs"
                                          variant="outline"
                                        >
                                          {current.security.toUpperCase()}
                                        </Badge>
                                      )}
                                    {current.port && (
                                      <Badge className="text-xs">
                                        {current.port}
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <span
                                      className={cn(
                                        "text-xs",
                                        isEnabled
                                          ? "text-green-500"
                                          : "text-muted-foreground"
                                      )}
                                    >
                                      {isEnabled
                                        ? t("enabled", "Enabled")
                                        : t("disabled", "Disabled")}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </AccordionTrigger>
                          </div>
                          {listenerIdSupported &&
                            listenerMode &&
                            (!initialValues?.id ||
                              initialValues.listener_mode) && (
                              <Button
                                onClick={() =>
                                  addListener(getProtocolDefaultConfig(type))
                                }
                                type="button"
                                variant="ghost"
                              >
                                {t("add_listener", "Add listener")}
                              </Button>
                            )}
                          {listenerIdSupported &&
                            listenerMode &&
                            (!initialValues?.id ||
                              initialValues.listener_mode) &&
                            (current.listener_id || isEnabled) && (
                              <Button
                                onClick={() =>
                                  addListener(copyListener(current))
                                }
                                type="button"
                                variant="ghost"
                              >
                                {t("duplicate_listener", "Duplicate listener")}
                              </Button>
                            )}
                          {listenerIdSupported &&
                            listenerMode &&
                            (current.listener_id || current._key) && (
                              <Button
                                disabled={!!referenced}
                                onClick={() => {
                                  const rows = protocolsValues.filter(
                                    (_: unknown, j: number) => j !== i
                                  );
                                  if (
                                    !rows.some(
                                      (p: Record<string, any>) =>
                                        p.type === type
                                    )
                                  )
                                    rows.push(getProtocolDefaultConfig(type));
                                  form.setValue("protocols", rows);
                                }}
                                type="button"
                                variant="ghost"
                              >
                                {t("remove_listener", "Remove listener")}
                              </Button>
                            )}
                          <Switch
                            aria-label={t(
                              "protocol_enabled",
                              "Enable {{protocol}}",
                              { protocol: type }
                            )}
                            checked={!!isEnabled}
                            className="mr-2"
                            disabled={!!referenced && isEnabled}
                            onCheckedChange={(checked) => {
                              form.setValue(`protocols.${i}.enable`, checked);
                              if (checked) {
                                setAccordionValue(rowKey);
                                return;
                              }

                              if (accordionValue === rowKey) {
                                setAccordionValue("");
                              }
                              form.clearErrors(`protocols.${i}` as any);
                            }}
                          />
                        </div>
                        <AccordionContent className="px-4 pt-0 pb-4">
                          <div className="-mx-4 space-y-4 rounded-b-lg border-t px-4 pt-4">
                            {type === "nowhere" && (
                              <p className="text-muted-foreground text-xs">
                                {t(
                                  "nowhere_description",
                                  "NW3 · TLS 1.3 · ALPN nw3. Use an NW3 client with the same Morph setting."
                                )}
                              </p>
                            )}
                            {renderGroupCard(
                              t("basic", "Basic Configuration"),
                              fields,
                              "basic",
                              control,
                              form,
                              i,
                              current
                            )}
                            {renderGroupCard(
                              t("obfs", "Obfuscation"),
                              fields,
                              "obfs",
                              control,
                              form,
                              i,
                              current
                            )}
                            {renderGroupCard(
                              t("transport", "Transport"),
                              fields,
                              "transport",
                              control,
                              form,
                              i,
                              current
                            )}
                            {renderGroupCard(
                              t("security", "Security"),
                              fields,
                              "security",
                              control,
                              form,
                              i,
                              current
                            )}
                            {renderGroupCard(
                              t("reality", "Reality"),
                              fields,
                              "reality",
                              control,
                              form,
                              i,
                              current
                            )}
                            {renderGroupCard(
                              t("encryption", "Encryption"),
                              fields,
                              "encryption",
                              control,
                              form,
                              i,
                              current
                            )}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    );
                  }
                )}
              </Accordion>
            </form>
          </Form>
        </ScrollArea>
        <SheetFooter className="flex-row justify-end gap-2 pt-3">
          <Button
            disabled={loading}
            onClick={() => setOpen(false)}
            variant="outline"
          >
            {t("cancel", "Cancel")}
          </Button>
          <Button
            disabled={loading}
            onClick={form.handleSubmit(handleSubmit, (errors) => {
              const key = Object.keys(errors)[0] as keyof typeof errors;
              if (key) toast.error(String(errors[key]?.message));
              return false;
            })}
          >
            {loading && (
              <Icon className="mr-2 animate-spin" icon="mdi:loading" />
            )}
            {t("confirm", "Confirm")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
