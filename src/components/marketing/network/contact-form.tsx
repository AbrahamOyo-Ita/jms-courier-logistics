"use client";

import * as React from "react";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Send } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  CONTACT_TOPICS,
  CONTACT_TOPIC_META,
  contactSchema,
  routeContactTopic,
  type ContactData,
  type ContactInput,
} from "@/lib/contact/schema";
import { sendContactMessage } from "@/server/actions/contact";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectBox } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const TOPIC_OPTIONS = CONTACT_TOPICS.map((t) => ({
  value: t,
  label: CONTACT_TOPIC_META[t].label,
  description: CONTACT_TOPIC_META[t].description,
}));

/** Contact form with topic routing. The server derives `routed_to` from the topic. */
export function ContactForm() {
  const [result, setResult] = React.useState<{ ok: boolean; text: string } | null>(null);
  const form = useForm<ContactInput, unknown, ContactData>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      topic: "" as ContactInput["topic"],
      name: "",
      email: "",
      phone: "",
      trackingId: "",
      message: "",
      company: "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const topic = useWatch({ control: form.control, name: "topic" });
  const validTopic = (CONTACT_TOPICS as readonly string[]).includes(topic ?? "")
    ? (topic as (typeof CONTACT_TOPICS)[number])
    : null;

  const onSubmit = form.handleSubmit(async (data) => {
    setResult(null);
    const res = await sendContactMessage(data);
    if (res.status === "invalid") {
      for (const [k, v] of Object.entries(res.fieldErrors)) {
        if (v?.[0]) form.setError(k as keyof ContactInput, { message: v[0] });
      }
      return;
    }
    if (res.status === "ok") form.reset();
    setResult({ ok: res.status === "ok", text: res.message });
  });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label="Contact JMS"
      className="grid grid-cols-[minmax(0,1fr)] gap-5 rounded-3xl border border-slate-900/15 bg-white p-6 md:grid-cols-2 md:p-8"
    >
      <Field
        label="What is it about?"
        error={errors.topic?.message}
        required
        className="md:col-span-2"
        hint={validTopic ? `Goes straight to our ${routeContactTopic(validTopic)} team.` : undefined}
      >
        {({ invalid: _invalid, ...p }) => (
          <Controller
            control={form.control}
            name="topic"
            render={({ field }) => (
              <SelectBox
                {...p}
                name={field.name}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                options={TOPIC_OPTIONS}
                placeholder="Choose a topic"
              />
            )}
          />
        )}
      </Field>
      <Field label="Your name" error={errors.name?.message} required>
        {(p) => <Input {...p} {...form.register("name")} autoComplete="name" />}
      </Field>
      <Field label="Email" error={errors.email?.message} required>
        {(p) => <Input {...p} {...form.register("email")} type="email" autoComplete="email" inputMode="email" />}
      </Field>
      <Field label="Phone (optional)" error={errors.phone?.message}>
        {(p) => <Input {...p} {...form.register("phone")} type="tel" autoComplete="tel" inputMode="tel" />}
      </Field>
      <Field
        label="Tracking ID (optional)"
        error={errors.trackingId?.message}
        hint={validTopic === "support" ? "Adding it helps us find your shipment faster." : undefined}
      >
        {(p) => (
          <Input
            {...p}
            {...form.register("trackingId")}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="JMS-NG-NG-000431"
            className="font-mono uppercase placeholder:font-sans"
          />
        )}
      </Field>
      <Field label="Message" error={errors.message?.message} required className="md:col-span-2">
        {(p) => <Textarea {...p} {...form.register("message")} rows={6} className="min-h-36" />}
      </Field>
      <input
        {...form.register("company")}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="hidden"
        defaultValue=""
      />
      <div className="flex flex-col gap-3 md:col-span-2 md:flex-row md:items-center md:justify-between">
        <p className="text-xs text-slate-600">
          We use your details only to reply. See our{" "}
          <Link
            href="/legal/privacy"
            className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
          >
            privacy policy
          </Link>
          .
        </p>
        <Button type="submit" size="lg" loading={isSubmitting} className="w-full md:w-auto">
          <Send aria-hidden />
          Send message
        </Button>
      </div>
      <p
        aria-live="polite"
        className={cn(
          "flex items-start gap-2 rounded-2xl p-4 text-sm md:col-span-2",
          result?.ok ? "bg-[#e3f6ea] text-[#0f6b32]" : "bg-gold-100 text-[#7a4300]",
          !result && "sr-only",
        )}
      >
        {result?.ok ? <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" /> : null}
        {result?.text ?? ""}
      </p>
    </form>
  );
}
