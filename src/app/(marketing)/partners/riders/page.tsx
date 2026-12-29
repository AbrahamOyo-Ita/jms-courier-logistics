import { Suspense } from "react";
import {
  Bell,
  Bike,
  CalendarClock,
  MapPinned,
  Navigation,
  ScanLine,
  Smartphone,
  Star,
  Wallet,
  WifiOff,
} from "lucide-react";

import { pageMetadata } from "@/lib/seo/page-metadata";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  Callout,
  ChecklistColumns,
  CtaBand,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  SplitFeature,
  Steps,
} from "@/components/marketing/page/blocks";
import { approvalSteps, CONDUCT, PARTNER_FAQS_COMMON, RIDER_APPLY } from "@/components/marketing/partners/content";

export const metadata = pageMetadata({
  title: "Become a JMS rider",
  eyebrow: "Partners · Riders",
  path: "/partners/riders",
  description:
    "Deliver with JMS on your own schedule. Earn a commission on every completed delivery, paid into your JMS wallet. See requirements, how approval works and the rider app.",
});

const WHY = [
  {
    icon: CalendarClock,
    title: "Work when you choose",
    body: "Go online when you're ready to ride and offline when you're done. No fixed shifts.",
  },
  {
    icon: MapPinned,
    title: "Jobs near you",
    body: "New delivery jobs appear in the app with pickup and drop-off shown before you accept.",
  },
  {
    icon: Wallet,
    title: "Clear earnings",
    body: "See what each job pays before you accept it, and every naira you've earned in your wallet.",
  },
  {
    icon: Star,
    title: "Build your reputation",
    body: "Good ratings and on-time deliveries are recorded on your profile, where you can always see them.",
  },
];

const FAQS = [
  {
    question: "What vehicle do I need?",
    answer:
      "A motorcycle, bicycle, car or van that you are licensed to ride or drive, with valid papers. Tell us your vehicle type in the application and we match jobs to it.",
  },
  {
    question: "How do I get paid?",
    answer:
      "Your commission for each completed delivery goes into your JMS rider wallet. You can see every job and payment in your history and withdraw to a bank account in your own name once it is verified.",
  },
  {
    question: "Does the app track me all the time?",
    answer:
      "No. The app shares your location only while it is open and you are on an active job, so customers can follow their delivery. When you close the app or go offline, location sharing stops.",
  },
  {
    question: "What if I have no network signal?",
    answer:
      "Keep working. Scans, photos and status changes are saved on your phone and sent automatically when your connection returns. The app shows a “pending sync” badge until they are sent.",
  },
  {
    question: "Can I decline a job?",
    answer: "Yes. Each new job shows a short countdown to accept or decline. Declining is your choice.",
  },
  ...PARTNER_FAQS_COMMON,
];

export default function RidersPage() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[
          { name: "Partners", href: "/partners" },
          { name: "Riders", href: "/partners/riders" },
        ]}
        eyebrow="Become a rider"
        title="Ride with JMS. Earn on every delivery."
        highlight={["Earn on every delivery."]}
        description="Join verified JMS riders delivering parcels across town. Work when you choose, see what each job pays before you accept, and get paid into your JMS wallet."
        image={{
          src: "/images/hero/golden-hour-delivery-ride.jpg",
          alt: "A dispatch rider on a motorcycle carrying a delivery box at golden hour",
        }}
        actions={[
          { href: RIDER_APPLY, label: "Apply to ride" },
          { href: "#requirements", label: "See requirements" },
        ]}
      />

      {/* 2. Why ride with JMS */}
      <Suspense fallback={<BelowFold />}>
        <FeatureGrid
          id="why"
          tone="white"
          eyebrow="Why ride with JMS"
          title="Your bike. Your hours. Our deliveries."
          highlight={["Our deliveries."]}
          columns={4}
          items={WHY}
        />
      </Suspense>

      {/* 3. Earnings and benefits */}
      <Suspense>
        <BlockSection
          id="earnings"
          eyebrow="Earnings and benefits"
          title="A commission on every job, straight to your wallet."
          highlight={["straight to your wallet"]}
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
            {[
              {
                icon: Bike,
                title: "Per-job commission",
                body: "You earn a commission on every completed delivery. The amount for each job is shown before you accept.",
                note: "[PLACEHOLDER: commission rate or structure, supplied by JMS]",
              },
              {
                icon: Wallet,
                title: "Commission wallet",
                body: "Earnings are added to your JMS rider wallet when a delivery is confirmed, with a full history of every job.",
                note: null,
              },
              {
                icon: Navigation,
                title: "Withdraw to your bank",
                body: "Withdraw your balance to a verified bank account in your own name, from the app.",
                note: "[PLACEHOLDER: withdrawal timing, limits and any fees]",
              },
            ].map((c) => (
              <div key={c.title} className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
                <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
                  <c.icon aria-hidden className="size-6" />
                </span>
                <h3 className="font-display text-xl font-bold text-slate-900">{c.title}</h3>
                <p className="leading-relaxed text-slate-600">{c.body}</p>
                {c.note ? <PlaceholderBadge className="w-fit whitespace-normal">{c.note}</PlaceholderBadge> : null}
              </div>
            ))}
          </div>
          <Callout title="No made-up earnings figures">
            We won&apos;t quote typical earnings until we have real numbers from JMS riders. What you earn depends on
            how many jobs you take and where.
          </Callout>
        </BlockSection>
      </Suspense>

      {/* 4. Requirements */}
      <Suspense>
        <ChecklistColumns
          id="requirements"
          tone="white"
          eyebrow="Requirements"
          title="What we'll ask for when you apply."
          highlight={["when you apply"]}
          description="Have these ready. You can photograph documents with your phone during the application."
          columns={[
            {
              title: "About you",
              items: [
                "A valid government-issued photo ID",
                "A clear selfie, taken in the app, to match your ID",
                "Your phone number, verified by a one-time code",
                "A home address",
              ],
            },
            {
              title: "Your vehicle",
              items: [
                "A valid licence for the vehicle you'll use",
                "Vehicle registration papers",
                "Proof you own the vehicle or are allowed to use it",
                "Any insurance documents for the vehicle",
              ],
            },
            {
              title: "To get paid and work",
              items: [
                "A bank account in your own name",
                "A smartphone with a working camera and mobile data",
                "Willingness to follow the JMS rider standards below",
              ],
            },
          ]}
          footer={
            <PlaceholderBadge className="w-fit whitespace-normal">
              [PLACEHOLDER: minimum age, accepted ID types and any guarantor requirement, confirmed by JMS]
            </PlaceholderBadge>
          }
        />
      </Suspense>

      {/* 5. How approval works */}
      <Suspense>
        <Steps
          id="approval"
          eyebrow="How approval works"
          title="JMS reviews every application."
          highlight={["every application"]}
          description="You can't take jobs until a member of the JMS team approves you. It keeps customers, parcels and riders safe."
          steps={approvalSteps("rider")}
          footer={
            <p className="text-slate-600">
              Review time: <PlaceholderBadge>[PLACEHOLDER: typical review time]</PlaceholderBadge>. While you wait, the
              app shows your application status.
            </p>
          }
        />
      </Suspense>

      {/* 6. App features */}
      <Suspense>
        <SplitFeature
          id="app"
          tone="dark"
          eyebrow="The rider app"
          title="Everything for the job, in one app."
          highlight={["one app"]}
          body={
            <p>
              The JMS rider app runs in your phone&apos;s browser and installs to your home screen. No app store
              download needed.
            </p>
          }
          bullets={[
            "New-job alerts with sound and vibration, and a countdown to accept or decline",
            "Pickup and drop-off details, with one tap to open directions in Google Maps or Apple Maps",
            "Scan parcel QR codes and take proof-of-delivery photos with your camera",
            "Collect the receiver's delivery code, a signature or a photo",
            "Works with weak signal: actions are saved and sent when you're back online",
            "Your earnings wallet, job history, documents and ratings",
          ]}
          image={{
            src: "/images/hero/blue-and-gold-courier-at-golden-hour.jpg",
            alt: "A courier in blue and gold checking a delivery on a phone",
          }}
        />
      </Suspense>

      {/* 7. Honest limits */}
      <Suspense>
        <FeatureGrid
          id="good-to-know"
          tone="white"
          eyebrow="Good to know"
          title="How the app works on your phone."
          highlight={["on your phone"]}
          items={[
            {
              icon: Smartphone,
              title: "Keep JMS open on a delivery",
              body: "Your location is shared only while the app is open. During an active job, keep it open; the app keeps your screen awake so customers can follow along.",
            },
            {
              icon: Bell,
              title: "Turn on notifications",
              body: "Allow notifications so you don't miss new jobs. On iPhone, add JMS to your Home Screen first; iOS only sends alerts to installed web apps.",
            },
            {
              icon: WifiOff,
              title: "Weak signal is fine",
              body: "Scans and photos wait safely on your phone and sync when your connection returns. Look for the pending sync badge.",
            },
            {
              icon: ScanLine,
              title: "Any phone camera works",
              body: "The scanner reads QR codes and barcodes on Android and iPhone using your camera.",
            },
          ]}
          columns={4}
        />
      </Suspense>

      {/* 8. Safety and conduct */}
      <Suspense>
        <FeatureGrid
          id="conduct"
          eyebrow="Safety and conduct"
          title="The JMS rider standards."
          highlight={["rider standards"]}
          description="Customers trust JMS with their goods because every rider keeps these standards."
          items={CONDUCT}
        />
      </Suspense>

      {/* 9. FAQ */}
      <Suspense>
        <FaqSection
          id="rider-faq"
          eyebrow="Rider questions"
          title="Questions from riders."
          highlight={["riders"]}
          faqs={FAQS}
        />
      </Suspense>

      {/* 10. Apply CTA */}
      <CtaBand
        id="rider-cta"
        title="Ready to ride? Apply in minutes."
        highlight="Apply in minutes."
        body="JMS reviews every application. We'll let you know as soon as you're approved."
        actions={[
          { href: RIDER_APPLY, label: "Apply to ride" },
          { href: "/partners/couriers", label: "Apply as a company" },
        ]}
      />
    </main>
  );
}
