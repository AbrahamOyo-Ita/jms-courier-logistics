"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Download,
  Moon,
  Package,
  PackageSearch,
  Plus,
  Search,
  Sun,
  Truck,
  Wallet,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { EXCEPTIONS, MILESTONES, milestonesFor } from "@/lib/tracking/statuses";
import { Logo } from "@/components/brand/logo";
import { InstallAppButton } from "@/components/pwa/install-prompt";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { usePwa } from "@/components/pwa/pwa-provider";
import { PullToRefresh } from "@/components/portal/pull-to-refresh";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CameraCapture } from "@/components/ui/camera-capture";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { ConfirmHost, confirmDialog, reasonDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Field } from "@/components/ui/field";
import { DateField, DateTimeField, SelectField } from "@/components/ui/form-fields";
import { FileDrop, type DroppedFile } from "@/components/ui/file-drop";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { MapView } from "@/components/ui/map-view";
import { OtpField } from "@/components/ui/otp-field";
import { PhoneInput, emptyPhone, type PhoneValue } from "@/components/ui/phone-input";
import { RadioCard, RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { addDays, todayIso, weekdayMon0 } from "@/lib/dates/calendar";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { Scanner } from "@/components/ui/scanner";
import { SectionHeading } from "@/components/ui/section-heading";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadingRegion, SkeletonCard, SkeletonList, SkeletonTable, SkeletonTimeline } from "@/components/ui/skeletons";
import { StatCard } from "@/components/ui/stat-card";
import { StatusPill } from "@/components/ui/status-pill";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Timeline, type TimelineEvent } from "@/components/ui/timeline";

/* ---------------------------------------------------------------------------------
   Sample data below is for this dev-only page and is labelled as such on screen.
   --------------------------------------------------------------------------------- */

type SampleRow = {
  id: string;
  route: string;
  status: (typeof MILESTONES)[number];
  weightKg: number;
  amountKobo: number;
};

const SAMPLE_ROWS: SampleRow[] = Array.from({ length: 23 }, (_, i) => {
  const routes = ["Calabar → Lagos", "Calabar → Abuja", "Lagos → Accra", "Uyo → Calabar", "Calabar → Calabar"];
  return {
    id: `JMS-NG-${i % 5 === 2 ? "GH" : "NG"}-${String(100 + i).padStart(6, "0")}`,
    route: routes[i % routes.length]!,
    status: MILESTONES[i % MILESTONES.length]!,
    weightKg: 0.5 + ((i * 7) % 30) / 2,
    amountKobo: 250_000 + ((i * 37_123) % 900_000),
  };
});

const naira = (kobo: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(kobo / 100);

const SAMPLE_COLUMNS: DataTableColumn<SampleRow>[] = [
  {
    accessorKey: "id",
    header: "Tracking ID",
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.id}</span>,
    meta: { label: "Tracking ID" },
  },
  { accessorKey: "route", header: "Route", meta: { label: "Route" } },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <StatusPill status={row.original.status} size="sm" />,
    meta: { label: "Status" },
  },
  { accessorKey: "weightKg", header: "Weight (kg)", meta: { label: "Weight (kg)", align: "right" } },
  {
    accessorKey: "amountKobo",
    header: "Amount",
    cell: ({ row }) => naira(row.original.amountKobo),
    meta: { label: "Amount (NGN)", align: "right", csv: (r) => (r.amountKobo / 100).toFixed(2) },
  },
];

const SAMPLE_EVENTS: TimelineEvent[] = [
  { id: "1", status: "booked", occurredAt: "2026-12-10T08:12:00Z", location: "Calabar" },
  { id: "2", status: "collected", occurredAt: "2026-12-10T11:40:00Z", location: "Calabar" },
  { id: "3", status: "at_origin_hub", occurredAt: "2026-12-10T15:05:00Z", location: "Calabar hub" },
  { id: "4", status: "in_transit", occurredAt: "2026-12-11T06:30:00Z", location: "Calabar → Lagos" },
  {
    id: "5",
    status: "delivery_attempted",
    occurredAt: "2026-12-12T14:20:00Z",
    location: "Lagos",
    note: "Recipient unavailable. We will try again tomorrow.",
  },
];

const CITY_OPTIONS = [
  { value: "calabar", label: "Calabar", hint: "Cross River", group: "Nigeria" },
  { value: "uyo", label: "Uyo", hint: "Akwa Ibom", group: "Nigeria" },
  { value: "lagos", label: "Lagos", hint: "Lagos", group: "Nigeria" },
  { value: "abuja", label: "Abuja", hint: "FCT", group: "Nigeria" },
  { value: "accra", label: "Accra", hint: "Greater Accra", group: "Ghana" },
  { value: "kumasi", label: "Kumasi", hint: "Ashanti", group: "Ghana", disabled: true },
];

const SECTIONS = [
  ["brand", "Brand & tokens"],
  ["buttons", "Buttons"],
  ["typography", "Headings & eyebrows"],
  ["cards", "Cards & stats"],
  ["status", "Status & badges"],
  ["forms", "Form controls"],
  ["navigation", "Stepper, tabs, accordion"],
  ["overlays", "Dialog, sheet, toast"],
  ["table", "Data table"],
  ["feedback", "Empty, error, loading"],
  ["timeline", "Tracking timeline"],
  ["map", "Map"],
  ["media", "Files, camera, scanner"],
  ["pwa", "PWA"],
] as const;

export function Showcase() {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    return () => document.documentElement.classList.remove("dark");
  }, [dark]);

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
          <Logo className="h-8 dark:hidden" />
          <Logo tone="white" className="hidden h-8 dark:block" />
          <span className="hidden text-sm text-muted-foreground sm:block">Component library · dev only</span>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={() => setDark((d) => !d)}
            aria-pressed={dark}
          >
            {dark ? <Sun aria-hidden /> : <Moon aria-hidden />} {dark ? "Light" : "Dark"} (portal theme)
          </Button>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-8 lg:grid-cols-[200px_1fr]">
        <nav aria-label="Showcase sections" className="hidden lg:block">
          <ul className="sticky top-24 flex flex-col gap-1 text-sm">
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="block rounded-lg px-3 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <main id="main" className="flex min-w-0 flex-col gap-14">
          <BrandSection />
          <ButtonsSection />
          <TypographySection />
          <CardsSection />
          <StatusSection />
          <FormsSection />
          <NavigationSection />
          <OverlaysSection />
          <TableSection />
          <FeedbackSection />
          <TimelineSection />
          <MapSection />
          <MediaSection />
          <PwaSection />
        </main>
      </div>
    </div>
  );
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <div className="mb-5 flex flex-col gap-1 border-b pb-3">
        <h2 id={`${id}-title`} className="text-title font-bold">
          {title}
        </h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  );
}

function Demo({
  label,
  children,
  dark,
  className,
}: {
  label: string;
  children: React.ReactNode;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <div
        className={cn(
          "flex flex-wrap items-center gap-3 rounded-2xl border p-5",
          dark ? "border-transparent bg-navy-900" : "bg-card",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/* --------------------------------- Brand --------------------------------- */

const SWATCHES = [
  ["navy-950", "#06122E"],
  ["navy-900", "#0A1A3F"],
  ["blue-800", "#142F7A"],
  ["blue-700", "#1B3FA0"],
  ["blue-600", "#2450C4"],
  ["blue-500", "#2E63E6"],
  ["gold-500", "#F2A900"],
  ["gold-400", "#FFC21A"],
  ["gold-100", "#FFF4D1"],
  ["green-800", "#0F382C"],
  ["slate-50", "#F4F6FA"],
  ["slate-100", "#E8ECF3"],
  ["slate-400", "#94A0B8"],
  ["slate-600", "#4A5670"],
  ["slate-900", "#111827"],
  ["success", "#16A34A"],
  ["warning", "#D97706"],
  ["danger", "#DC2626"],
] as const;

function BrandSection() {
  return (
    <Section
      id="brand"
      title="Brand & tokens"
      description="Flyer palette (royal blue + gold). Forest green is accent only. Gold text only on navy."
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
        {SWATCHES.map(([name, hex]) => (
          <div key={name} className="overflow-hidden rounded-2xl border bg-card">
            <div className="h-16" style={{ background: hex }} />
            <div className="p-2.5">
              <p className="text-sm font-medium">{name}</p>
              <p className="font-mono text-xs text-muted-foreground">{hex}</p>
            </div>
          </div>
        ))}
      </div>
      <Demo label="Type families">
        <div className="flex flex-col gap-2">
          <p className="font-display text-3xl font-extrabold tracking-tight">Plus Jakarta Sans · display</p>
          <p className="text-base">Inter · body copy for paragraphs and UI.</p>
          <p className="font-mono text-sm">JetBrains Mono · JMS-NG-GH-000125 · ₦12,450.00</p>
        </div>
      </Demo>
      <Demo label="Logo (placeholder files until the client supplies SVGs)">
        <Logo />
        <div className="rounded-xl bg-navy-900 p-3">
          <Logo tone="white" />
        </div>
        <Badge variant="placeholder">[PLACEHOLDER: supplied logo SVG]</Badge>
      </Demo>
    </Section>
  );
}

/* -------------------------------- Buttons -------------------------------- */

function ButtonsSection() {
  return (
    <Section
      id="buttons"
      title="Buttons"
      description="Pill buttons. The signature style is a white pill with a blue circular arrow."
    >
      <Demo label="Variants">
        <Button>Primary</Button>
        <Button variant="gold">Gold</Button>
        <Button variant="white" arrow>
          Book a Delivery
        </Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="destructive">Destructive</Button>
        <Button variant="link">Link</Button>
      </Demo>
      <Demo label="On navy" dark>
        <Button variant="white" arrow>
          Our Services
        </Button>
        <Button variant="gold" arrow>
          Get a Quote
        </Button>
        <Button variant="glass" arrow>
          Track Package
        </Button>
      </Demo>
      <Demo label="Sizes, with arrow">
        <Button size="sm" arrow>
          Small
        </Button>
        <Button arrow>Medium</Button>
        <Button size="lg" arrow>
          Large
        </Button>
      </Demo>
      <Demo label="States">
        <Button loading>Saving</Button>
        <Button disabled>Disabled</Button>
        <Button variant="outline" disabled>
          Disabled outline
        </Button>
        <Button>
          <Download aria-hidden /> With icon
        </Button>
      </Demo>
      <Demo label="IconButton (round)">
        <IconButton label="Previous" variant="outline">
          <ArrowLeft />
        </IconButton>
        <IconButton label="Next" variant="primary">
          <ArrowRight />
        </IconButton>
        <IconButton label="Add" variant="gold">
          <Plus />
        </IconButton>
        <IconButton label="Search" variant="ghost">
          <Search />
        </IconButton>
        <IconButton label="Notifications" variant="white" size="lg">
          <Bell />
        </IconButton>
        <IconButton label="Disabled" disabled>
          <ArrowRight />
        </IconButton>
      </Demo>
      <Demo label="IconButton on navy" dark>
        <IconButton label="Previous" variant="outline-dark">
          <ArrowLeft />
        </IconButton>
        <IconButton label="Next" variant="outline-dark">
          <ArrowRight />
        </IconButton>
        <IconButton label="Glass" variant="glass">
          <Truck />
        </IconButton>
      </Demo>
    </Section>
  );
}

/* ------------------------------- Typography ------------------------------ */

function TypographySection() {
  return (
    <Section id="typography" title="Headings & eyebrows">
      <Demo label="Eyebrow pill">
        <Eyebrow>Who we are</Eyebrow>
        <Eyebrow tone="brand">Air Express</Eyebrow>
        <Eyebrow dot={false}>No dot</Eyebrow>
      </Demo>
      <Demo label="Eyebrow on navy" dark>
        <Eyebrow tone="dark">Our services</Eyebrow>
        <Eyebrow tone="gold">Coming soon</Eyebrow>
      </Demo>
      <Demo label="SectionHeading">
        <SectionHeading
          eyebrow="Our promise"
          title="Delivered on time and without damage."
          highlight={["on time", "without damage"]}
          description="Every parcel is scanned at each handover, so you see every step."
          actions={<Button arrow>Get a Quote</Button>}
        />
      </Demo>
      <Demo label="SectionHeading, centred on navy" dark>
        <SectionHeading
          tone="dark"
          align="center"
          eyebrow="Our services"
          title="Everything you need to move goods."
          highlight={["move goods"]}
          className="w-full"
        />
      </Demo>
      <Demo label="Hero type scale">
        <p className="text-hero font-extrabold">Anywhere. Anytime.</p>
      </Demo>
    </Section>
  );
}

/* ---------------------------------- Cards --------------------------------- */

function CardsSection() {
  return (
    <Section id="cards" title="Cards & stats">
      <div className="grid gap-4 md:grid-cols-3">
        {(["default", "flat", "muted", "interactive", "dark"] as const).map((v) => (
          <Card key={v} variant={v}>
            <CardHeader>
              <CardTitle>{v} card</CardTitle>
              <CardDescription>Card variant “{v}”.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm">Content area with standard padding.</CardContent>
            <CardFooter>
              <Button size="sm" variant={v === "dark" ? "gold" : "outline"}>
                Action
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Stat values below are sample figures for this page only.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Bookings today" value="128" delta={12.4} hint="vs yesterday" icon={<Package />} />
        <StatCard label="Revenue today" value="₦1.24m" delta={-3.1} hint="vs yesterday" icon={<Wallet />} />
        <StatCard label="Out for delivery" value="42" icon={<Truck />} />
        <StatCard label="Exceptions open" value="—" hint="No data yet" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <StatCard variant="outlined" label="Parcels delivered across Nigeria" value="0+" placeholder />
      </div>
    </Section>
  );
}

/* --------------------------------- Status -------------------------------- */

function StatusSection() {
  return (
    <Section
      id="status"
      title="Status & badges"
      description="One colour per shipment status. Milestones first, then exceptions."
    >
      <Demo label="Milestones">
        {MILESTONES.map((s) => (
          <StatusPill key={s} status={s} />
        ))}
      </Demo>
      <Demo label="Exceptions">
        {EXCEPTIONS.map((s) => (
          <StatusPill key={s} status={s} />
        ))}
      </Demo>
      <Demo label="Small">
        {MILESTONES.slice(0, 4).map((s) => (
          <StatusPill key={s} status={s} size="sm" />
        ))}
      </Demo>
      <Demo label="Badges">
        <Badge>Default</Badge>
        <Badge variant="secondary">Secondary</Badge>
        <Badge variant="outline">Outline</Badge>
        <Badge variant="gold">Gold</Badge>
        <Badge variant="success">Approved</Badge>
        <Badge variant="warning">Pending review</Badge>
        <Badge variant="danger">Rejected</Badge>
        <Badge variant="info">Info</Badge>
        <Badge variant="placeholder">[PLACEHOLDER]</Badge>
      </Demo>
    </Section>
  );
}

/* --------------------------------- Forms --------------------------------- */

function FormsSection() {
  const [city, setCity] = React.useState<string | null>("calabar");
  const [phone, setPhone] = React.useState<PhoneValue>(emptyPhone("NG"));
  const [phoneGh, setPhoneGh] = React.useState<PhoneValue>(emptyPhone("GH"));
  const [otp, setOtp] = React.useState("");
  const [otp4, setOtp4] = React.useState("12");

  return (
    <Section
      id="forms"
      title="Form controls"
      description="44px targets, labels, hints and errors announced via aria-live."
    >
      <div className="grid gap-6 rounded-2xl border bg-card p-5 md:grid-cols-2">
        <Field label="Full name" hint="As it appears on your ID." required>
          {(p) => <Input {...p} placeholder="Ada Okon" />}
        </Field>
        <Field label="Email" error="Enter a valid email address, like name@example.com.">
          {(p) => <Input {...p} type="email" defaultValue="ada@" />}
        </Field>
        <Field label="Disabled input">{(p) => <Input {...p} disabled value="Locked value" readOnly />}</Field>
        <Field label="Parcel type">
          {(p) => (
            <Select defaultValue="parcel">
              <SelectTrigger id={p.id} aria-describedby={p["aria-describedby"]} className="w-full">
                <SelectValue placeholder="Choose" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="document">Document</SelectItem>
                <SelectItem value="parcel">Parcel</SelectItem>
                <SelectItem value="fragile">Fragile parcel</SelectItem>
                <SelectItem value="cargo">Bulk cargo</SelectItem>
              </SelectContent>
            </Select>
          )}
        </Field>
        <Field label="Destination city (Combobox)" hint="Kumasi is shown disabled to demo an unserviceable option.">
          {(p) => (
            <Combobox
              id={p.id}
              aria-describedby={p["aria-describedby"]}
              options={CITY_OPTIONS}
              value={city}
              onChange={setCity}
              placeholder="Choose a city"
              searchPlaceholder="Search cities"
            />
          )}
        </Field>
        <Field label="Combobox, invalid" error="Choose a destination city.">
          {(p) => (
            <Combobox
              id={p.id}
              aria-describedby={p["aria-describedby"]}
              invalid={p.invalid}
              options={CITY_OPTIONS}
              value={null}
              onChange={() => {}}
              placeholder="Choose a city"
            />
          )}
        </Field>
        <Field
          label="Phone (Nigeria default +234)"
          hint={phone.e164 ? `Will submit ${phone.e164}` : "Try 0803 123 4567"}
        >
          {(p) => <PhoneInput id={p.id} aria-describedby={p["aria-describedby"]} value={phone} onChange={setPhone} />}
        </Field>
        <Field
          label="Phone (Ghana +233)"
          error={phoneGh.raw && !phoneGh.e164 ? "That doesn't look like a valid Ghana number." : undefined}
        >
          {(p) => (
            <PhoneInput
              id={p.id}
              aria-describedby={p["aria-describedby"]}
              invalid={p.invalid}
              value={phoneGh}
              onChange={setPhoneGh}
            />
          )}
        </Field>
        <Field label="Verification code (6 digits)" hint="autocomplete=one-time-code lets phones fill it from SMS.">
          {(p) => (
            <OtpField
              id={p.id}
              aria-describedby={p["aria-describedby"]}
              value={otp}
              onChange={setOtp}
              onComplete={(v) => toast.success(`Code ${v} entered`)}
            />
          )}
        </Field>
        <Field label="Delivery code (4 digits), invalid" error="That code is incorrect. 2 attempts left.">
          {(p) => (
            <OtpField
              length={4}
              id={p.id}
              aria-describedby={p["aria-describedby"]}
              invalid
              value={otp4}
              onChange={setOtp4}
            />
          )}
        </Field>
        <Field label="Item description">
          {(p) => <Textarea {...p} placeholder="e.g. 2 cotton shirts, 1 pair of shoes" />}
        </Field>
        <PickerDemo />
        <div className="flex flex-col gap-4">
          <label className="flex items-center gap-3 text-sm">
            <Checkbox defaultChecked /> I accept the terms
          </label>
          <label className="flex items-center gap-3 text-sm">
            <Switch defaultChecked /> SMS updates
          </label>
          <RadioGroup defaultValue="pickup" className="flex gap-6">
            <label className="flex items-center gap-2 text-sm">
              <RadioGroupItem value="pickup" /> Pickup
            </label>
            <label className="flex items-center gap-2 text-sm">
              <RadioGroupItem value="dropoff" /> Drop-off
            </label>
          </RadioGroup>
        </div>
        <RadioGroup
          defaultValue="pickup"
          aria-label="How JMS gets your parcel"
          className="md:col-span-2 md:grid-cols-2"
        >
          <RadioCard value="pickup" title="We collect it" description="A rider picks up from your address." />
          <RadioCard value="dropoff" title="You drop it off" description="At your nearest JMS office." />
        </RadioGroup>
      </div>
      <NativeContractDemo />
    </Section>
  );
}

/** The controls that replace native selects, date inputs and browser dialogs, in a real form. */
function NativeContractDemo() {
  const [sent, setSent] = React.useState("");
  const [answer, setAnswer] = React.useState("");
  return (
    <div className="grid gap-4 rounded-2xl border bg-card p-5">
      <ConfirmHost />
      <form
        aria-label="Form fields demo"
        className="grid gap-6 md:grid-cols-2"
        onReset={() => setSent("")}
        onSubmit={(e) => {
          e.preventDefault();
          setSent([...new FormData(e.currentTarget)].map(([k, v]) => `${k}=${String(v)}`).join("&"));
        }}
      >
        <Field label="Vehicle type" required>
          {(p) => (
            <SelectField id={p.id} name="vehicle" required defaultValue="">
              <option value="">Choose a vehicle</option>
              <option value="bike">Motorcycle</option>
              <option value="van">Van</option>
              <option value="truck" disabled>
                Truck
              </option>
            </SelectField>
          )}
        </Field>
        <Field label="Status filter">
          {(p) => (
            <SelectField id={p.id} name="status">
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </SelectField>
          )}
        </Field>
        <Field label="Collection date">{(p) => <DateField id={p.id} name="date" required />}</Field>
        <Field label="Happened at">{(p) => <DateTimeField id={p.id} name="at" defaultValue="2026-12-29T09:30" />}</Field>
        <div className="flex flex-wrap gap-3 md:col-span-2">
          <Button type="submit">Send demo form</Button>
          <Button type="reset" variant="outline">
            Reset demo form
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={async () =>
              setAnswer(
                String(await confirmDialog({ title: "Delete this address?", description: "You can't undo this.", confirmLabel: "Delete", danger: true })),
              )
            }
          >
            Ask to confirm
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={async () => setAnswer((await reasonDialog({ title: "Cancel this job?", confirmLabel: "Cancel job" })) ?? "dismissed")}
          >
            Ask for a reason
          </Button>
        </div>
      </form>
      <p className="text-sm text-muted-foreground">
        Sent: <output data-testid="demo-sent">{sent}</output>
        <br />
        Answer: <output data-testid="demo-answer">{answer}</output>
      </p>
    </div>
  );
}

function PickerDemo() {
  const [date, setDate] = React.useState<string | undefined>();
  const [time, setTime] = React.useState<string | undefined>();
  const today = todayIso();
  return (
    <>
      <Field label="Pickup date" hint="Next 30 days. Sundays are disabled to demo a business rule.">
        {(p) => (
          <DatePicker
            id={p.id}
            aria-describedby={p["aria-describedby"]}
            value={date}
            onChange={setDate}
            min={today}
            max={addDays(today, 30)}
            isDisabled={(iso) => weekdayMon0(iso) === 6}
            presets={[
              { label: "Today", days: 0 },
              { label: "Tomorrow", days: 1 },
            ]}
            clearable
          />
        )}
      </Field>
      <Field label="Pickup time" hint="08:00 to 18:00 every 30 minutes; 12:30 disabled to demo a full slot.">
        {(p) => (
          <TimePicker
            id={p.id}
            aria-describedby={p["aria-describedby"]}
            value={time}
            onChange={setTime}
            isDisabled={(t) => t === "12:30"}
            clearable
          />
        )}
      </Field>
    </>
  );
}

/* ------------------------------- Navigation ------------------------------ */

const WIZARD = ["Origin", "Destination", "Contacts", "Items", "Service", "Pay", "Confirm", "Track"].map((label, i) => ({
  id: String(i),
  label,
}));

function NavigationSection() {
  const [step, setStep] = React.useState(3);
  return (
    <Section id="navigation" title="Stepper, tabs, accordion">
      <Demo
        label="Stepper (booking wizard). Resize below 768px for the compact form."
        className="flex-col items-stretch"
      >
        <Stepper steps={WIZARD} current={step} onStepClick={setStep} />
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setStep((s) => Math.max(0, s - 1))}>
            Back
          </Button>
          <Button size="sm" onClick={() => setStep((s) => Math.min(WIZARD.length - 1, s + 1))}>
            Next
          </Button>
        </div>
      </Demo>
      <Demo label="Vertical stepper">
        <Stepper
          orientation="vertical"
          steps={WIZARD.slice(0, 4).map((s) => ({ ...s, description: "Short helper text" }))}
          current={1}
        />
      </Demo>
      <Demo label="Tabs" className="block">
        <Tabs defaultValue="quote">
          <TabsList>
            <TabsTrigger value="quote">Get a Quote</TabsTrigger>
            <TabsTrigger value="track">Track</TabsTrigger>
            <TabsTrigger value="disabled" disabled>
              Disabled
            </TabsTrigger>
          </TabsList>
          <TabsContent value="quote" className="pt-3 text-sm text-muted-foreground">
            Quote form goes here.
          </TabsContent>
          <TabsContent value="track" className="pt-3 text-sm text-muted-foreground">
            Tracking input goes here.
          </TabsContent>
        </Tabs>
      </Demo>
      <Demo label="Accordion" className="block">
        <Accordion type="single" collapsible defaultValue="a">
          <AccordionItem value="a">
            <AccordionTrigger>How is the price calculated?</AccordionTrigger>
            <AccordionContent>
              We charge on the higher of actual and volumetric weight, plus route rate and surcharges.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="b">
            <AccordionTrigger>Can I drop off at an office?</AccordionTrigger>
            <AccordionContent>Yes. Choose drop-off when booking and bring your drop-off pass.</AccordionContent>
          </AccordionItem>
        </Accordion>
      </Demo>
    </Section>
  );
}

/* -------------------------------- Overlays ------------------------------- */

function OverlaysSection() {
  return (
    <Section
      id="overlays"
      title="Dialog, sheet, toast"
      description="Sheets are bottom sheets on mobile and side sheets on desktop."
    >
      <Demo label="Triggers">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">Open dialog</Button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl">
            <DialogHeader>
              <DialogTitle>Cancel this shipment?</DialogTitle>
              <DialogDescription>
                You will be refunded to your original payment method. This cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Keep shipment</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="destructive">Cancel shipment</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <ResponsiveSheet
          trigger={<Button variant="outline">Open sheet</Button>}
          title="Price breakdown"
          description="Locked for 30 minutes."
          footer={<Button className="w-full">Continue to payment</Button>}
        >
          <dl className="flex flex-col gap-2 text-sm">
            {[
              ["Base rate", "₦1,500.00"],
              ["Weight (2.4 kg chargeable)", "₦3,600.00"],
              ["Fuel surcharge", "₦255.00"],
              ["Total", "₦5,355.00"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between border-b py-2 last:border-0 last:font-semibold">
                <dt>{k}</dt>
                <dd className="font-mono">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">Sample figures for this page.</p>
        </ResponsiveSheet>
        <Button
          variant="outline"
          onClick={() => toast.success("Shipment booked", { description: "Tracking ID JMS-NG-NG-000431" })}
        >
          Success toast
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast.error("Payment failed", { description: "Your card was declined. Your booking is saved as a draft." })
          }
        >
          Error toast
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast("New job nearby", {
              description: "Pickup in Calabar South · 2.1 km",
              action: { label: "View", onClick: () => {} },
            })
          }
        >
          Action toast
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast.promise(new Promise((r) => setTimeout(r, 1500)), {
              loading: "Uploading photo…",
              success: "Photo uploaded",
              error: "Upload failed",
            })
          }
        >
          Loading toast
        </Button>
      </Demo>
    </Section>
  );
}

/* --------------------------------- Table --------------------------------- */

function TableSection() {
  const [mode, setMode] = React.useState<"data" | "loading" | "empty" | "error">("data");
  return (
    <Section
      id="table"
      title="Data table"
      description="Sort, search, paginate, toggle columns, export CSV. Sample rows for this page only."
    >
      <div className="flex flex-wrap gap-2">
        {(["data", "loading", "empty", "error"] as const).map((m) => (
          <Button
            key={m}
            size="sm"
            variant={mode === m ? "primary" : "outline"}
            onClick={() => setMode(m)}
            aria-pressed={mode === m}
          >
            {m}
          </Button>
        ))}
      </div>
      <DataTable
        title="Sample shipments"
        columns={SAMPLE_COLUMNS}
        data={mode === "empty" ? [] : SAMPLE_ROWS}
        loading={mode === "loading"}
        error={mode === "error" ? "The server took too long to respond." : null}
        onRetry={() => setMode("data")}
        searchPlaceholder="Search tracking ID or route"
        empty={{
          title: "No shipments yet",
          description: "Shipments you book will appear here.",
          action: <Button size="sm">Send a package</Button>,
        }}
        getRowId={(r) => r.id}
      />
    </Section>
  );
}

/* -------------------------------- Feedback ------------------------------- */

function FeedbackSection() {
  return (
    <Section id="feedback" title="Empty, error, loading">
      <div className="grid gap-4 md:grid-cols-2">
        <EmptyState
          icon={<PackageSearch />}
          title="No shipments yet"
          description="When you book a delivery it will appear here."
          action={<Button size="sm">Send a package</Button>}
        />
        <EmptyState
          tone="error"
          title="We couldn't load your shipments"
          description="Check your connection and try again."
          action={
            <Button size="sm" variant="outline">
              Try again
            </Button>
          }
        />
      </div>
      <LoadingRegion label="Loading sample">
        <div className="grid gap-4 md:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </LoadingRegion>
      <div className="grid gap-4 md:grid-cols-2">
        <SkeletonList rows={3} />
        <SkeletonTable rows={3} cols={4} />
      </div>
    </Section>
  );
}

/* -------------------------------- Timeline ------------------------------- */

function TimelineSection() {
  return (
    <Section
      id="timeline"
      title="Tracking timeline"
      description="Append-only events, newest first. Upcoming milestones greyed. Includes an exception."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5">
          <p className="mb-4 font-mono text-sm">JMS-NG-NG-000431 · sample</p>
          <Timeline events={SAMPLE_EVENTS} expected={milestonesFor({ international: false })} />
        </div>
        <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
          <p className="text-sm font-medium">Loading state</p>
          <LoadingRegion label="Loading tracking">
            <SkeletonTimeline />
          </LoadingRegion>
          <p className="text-sm font-medium">Empty state</p>
          <EmptyState title="No tracking events yet" description="Events appear once your parcel is collected." />
        </div>
      </div>
    </Section>
  );
}

/* ---------------------------------- Map ---------------------------------- */

function MapSection() {
  return (
    <Section
      id="map"
      title="Map"
      description="Provider-agnostic MapView (Mapbox). Without NEXT_PUBLIC_MAPBOX_TOKEN it renders an accessible text fallback."
    >
      <MapView
        ariaLabel="Sample: Calabar to Lagos route"
        className="h-80"
        markers={[
          { id: "cal", label: "Calabar (sample point)", position: { lng: 8.3417, lat: 4.9757 }, kind: "office" },
          { id: "los", label: "Lagos (sample point)", position: { lng: 3.3792, lat: 6.5244 }, kind: "dropoff" },
        ]}
        routes={[
          {
            id: "r1",
            path: [
              { lng: 8.3417, lat: 4.9757 },
              { lng: 3.3792, lat: 6.5244 },
            ],
          },
        ]}
      />
    </Section>
  );
}

/* --------------------------------- Media --------------------------------- */

function MediaSection() {
  const [files, setFiles] = React.useState<DroppedFile[]>([]);
  return (
    <Section
      id="media"
      title="Files, camera, scanner"
      description="Camera needs HTTPS or localhost. Scanner uses BarcodeDetector where available, @zxing/browser elsewhere (all Safari)."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Demo label="FileDrop (images compressed client-side)" className="block">
          <FileDrop value={files} onChange={setFiles} label="Upload KYC documents" />
        </Demo>
        <Demo label="FileDrop disabled" className="block">
          <FileDrop value={[]} onChange={() => {}} disabled />
        </Demo>
        <Demo label="CameraCapture (ID card guide)" className="block">
          <CameraCapture
            guide="id-card"
            onCapture={(b) => toast.success(`Photo ready (${Math.round(b.size / 1024)} KB)`)}
          />
        </Demo>
        <Demo label="Scanner (QR + Code 128)" className="block">
          <Scanner onScan={(r) => toast.success(`Scanned ${r.format}`, { description: r.text })} />
        </Demo>
      </div>
    </Section>
  );
}

/* ---------------------------------- PWA ---------------------------------- */

function PwaSection() {
  const pwa = usePwa();
  return (
    <Section id="pwa" title="PWA" description="Install flow, standalone detection, offline banner and pull-to-refresh.">
      <Demo label="Status">
        <Badge variant={pwa.standalone ? "success" : "secondary"}>
          {pwa.standalone ? "Running installed" : "Running in browser"}
        </Badge>
        <Badge variant="secondary">{pwa.ios ? "iOS" : "Not iOS"}</Badge>
        <Badge variant={pwa.canPromptInstall ? "success" : "secondary"}>
          {pwa.canPromptInstall ? "Install prompt ready" : "No install prompt captured"}
        </Badge>
        <Badge variant={pwa.updateReady ? "warning" : "secondary"}>
          {pwa.updateReady ? "Update waiting" : "Up to date"}
        </Badge>
      </Demo>
      <Demo label="Install">
        <InstallAppButton arrow />
        <Button variant="outline" onClick={() => pwa.setIosGuideOpen(true)}>
          Preview iOS guide sheet
        </Button>
      </Demo>
      <Demo label="Offline banner (toggle your network to see it)" className="block p-0">
        <OfflineBanner />
        <p className="p-4 text-sm text-muted-foreground">The banner appears above when the browser goes offline.</p>
      </Demo>
      <Demo label="Pull to refresh (touch devices)" className="block">
        <PullToRefresh onRefresh={() => new Promise((r) => setTimeout(r, 1200)).then(() => toast.success("Refreshed"))}>
          <SkeletonList rows={3} />
        </PullToRefresh>
      </Demo>
    </Section>
  );
}
