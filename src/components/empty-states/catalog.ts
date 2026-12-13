export type EmptyStateAction = {
  label: string;
  href?: string;
  secondary?: boolean;
};

const EMPTY_STATE_CATALOG_RAW = [
  {
    variant: "no-shipments",
    group: "Customer portal",
    title: "No shipments yet",
    description: "When you book a delivery, it will appear here with live tracking.",
    action: { label: "Send a package", href: "/app/ship/new" },
  },
  {
    variant: "no-active-shipments",
    group: "Customer portal",
    title: "Nothing on the move right now",
    description: "Your active deliveries will show here as soon as they are collected.",
    action: { label: "Send a package", href: "/app/ship/new" },
  },
  {
    variant: "no-addresses",
    group: "Customer portal",
    title: "No saved addresses",
    description: "Save an address to make your next booking quicker.",
    action: { label: "Add address", href: "/app/addresses" },
  },
  {
    variant: "no-payments",
    group: "Customer portal",
    title: "No payments yet",
    description: "Receipts and payment activity will appear here after your first booking.",
  },
  {
    variant: "no-notifications",
    group: "Customer portal",
    title: "You're all caught up",
    description: "We'll let you know when there is an update about your account or delivery.",
  },
  {
    variant: "no-tickets",
    group: "Customer portal",
    title: "No support tickets",
    description: "If you need a hand, our support team can help with your shipment or account.",
    action: { label: "Contact support", href: "/app/support" },
  },
  {
    variant: "no-buy-and-ship",
    group: "Customer portal",
    title: "No Buy & Ship requests yet",
    description: "Start a request to get help buying an item from an overseas store.",
    action: { label: "Start a request", href: "/app/buy-and-ship" },
  },
  {
    variant: "no-claims",
    group: "Customer portal",
    title: "No claims. That's a good thing.",
    description: "If something needs attention, you can start a claim from the shipment details.",
  },
  {
    variant: "no-receive",
    group: "Customer portal",
    title: "No incoming parcels",
    description: "Share your receiving address with the sender to see incoming parcels here.",
    action: { label: "Share your address", href: "/app/addresses" },
  },
  {
    variant: "wallet-empty",
    group: "Customer portal",
    title: "Your wallet is empty",
    description: "Add funds when you're ready to pay for a delivery from your JMS wallet.",
    action: { label: "Top up", href: "/app/wallet" },
  },
  {
    variant: "search-no-results",
    group: "Search & tracking",
    title: "No results for that search",
    description: "Try a different word or check the spelling and search again.",
  },
  {
    variant: "tracking-not-found",
    group: "Search & tracking",
    title: "We can't find that tracking ID",
    description: "Check the full ID on your receipt. It starts with JMS and includes two country codes.",
    action: { label: "Check the format", href: "/track" },
  },
  {
    variant: "route-unavailable",
    group: "Search & tracking",
    title: "We don't deliver to this location yet",
    description: "This route is not open for booking. You can ask us to let you know if it becomes available.",
    action: { label: "Notify me when it opens", href: "/network" },
  },
  {
    variant: "filters-no-match",
    group: "Search & tracking",
    title: "Nothing matches these filters",
    description: "Clear one or more filters to see more results.",
    action: { label: "Clear filters" },
  },
  {
    variant: "biz-no-shipments",
    group: "Merchant portal",
    title: "No business shipments yet",
    description: "Create a shipment or upload a file to start seeing your business deliveries here.",
    action: { label: "Create shipment", href: "/biz/shipments/new" },
    secondaryAction: { label: "Bulk upload", href: "/biz/bulk", secondary: true },
  },
  {
    variant: "biz-no-team",
    group: "Merchant portal",
    title: "Invite your team",
    description: "Give colleagues the access they need to manage bookings and billing.",
    action: { label: "Invite team member", href: "/biz/team" },
  },
  {
    variant: "biz-no-api-keys",
    group: "Merchant portal",
    title: "No API keys yet",
    description: "Create a key when you're ready to connect your systems to JMS.",
    action: { label: "Create key", href: "/biz/developers" },
  },
  {
    variant: "biz-no-webhooks",
    group: "Merchant portal",
    title: "No webhook endpoints",
    description: "Add an endpoint to receive shipment and payment updates in your system.",
    action: { label: "Add endpoint", href: "/biz/developers" },
  },
  {
    variant: "biz-no-analytics",
    group: "Merchant portal",
    title: "Analytics appear after your first shipments",
    description: "Once you start shipping, this page will show your volume, spend and delivery performance.",
    action: { label: "Create shipment", href: "/biz/shipments/new" },
  },
  {
    variant: "biz-no-invoices",
    group: "Merchant portal",
    title: "No invoices yet",
    description: "Invoices will appear here when your business account has a billable shipment.",
  },
  {
    variant: "bulk-upload-idle",
    group: "Merchant portal",
    title: "Drop your CSV or Excel file here",
    description: "You can also choose a file from your device. We'll check each row before booking.",
    action: { label: "Choose a file" },
  },
  {
    variant: "rider-offline",
    group: "Rider portal",
    title: "You're offline",
    description: "Reconnect to receive new jobs. Saved actions will sync when you are back online.",
    action: { label: "Go online" },
  },
  {
    variant: "rider-no-jobs",
    group: "Rider portal",
    title: "Waiting for new jobs nearby",
    description: "Keep JMS open while you are available. We'll show a job here when one is offered.",
  },
  {
    variant: "rider-no-earnings",
    group: "Rider portal",
    title: "Complete a delivery to start earning",
    description: "Your completed jobs and earnings will appear here.",
  },
  {
    variant: "rider-pending-sync",
    group: "Rider portal",
    title: "Saved offline. We'll sync when you're back online",
    description: "Your saved rider actions are waiting safely on this device.",
  },
  {
    variant: "partner-no-contracts",
    group: "Partner company",
    title: "No contracts available right now",
    description: "New contracts for your approved routes will appear here when they are offered.",
  },
  {
    variant: "partner-no-settlements",
    group: "Partner company",
    title: "No settlements yet",
    description: "Completed work and settlement records will show here when they are ready.",
  },
  {
    variant: "admin-no-exceptions",
    group: "Admin",
    title: "No exceptions. Operations are running clean.",
    description: "Shipment issues that need attention will appear here.",
  },
  {
    variant: "admin-no-approvals",
    group: "Admin",
    title: "No applications waiting for review",
    description: "New rider and courier applications will appear in this queue.",
  },
  {
    variant: "admin-no-claims",
    group: "Admin",
    title: "No open claims",
    description: "Claims that need a decision will appear here.",
  },
  {
    variant: "admin-no-tickets",
    group: "Admin",
    title: "No open tickets",
    description: "Support requests assigned to your team will appear here.",
  },
  {
    variant: "admin-no-audit",
    group: "Admin",
    title: "No activity for this filter",
    description: "Try a wider date range or remove a filter to review more audit events.",
  },
  {
    variant: "pending-approval",
    group: "Account states",
    title: "Your application is under review",
    description: "We'll contact you when the review is complete. You can check this page for updates.",
  },
  {
    variant: "verification-required",
    group: "Account states",
    title: "Verify your account to continue",
    description: "Complete the identity checks requested for your account.",
    action: { label: "Start verification", href: "/onboarding" },
  },
  {
    variant: "account-suspended",
    group: "Account states",
    title: "Your account is paused",
    description: "Contact support if you think this is a mistake or need help understanding the pause.",
    action: { label: "Contact support", href: "/support" },
  },
  {
    variant: "email-check",
    group: "Account states",
    title: "Check your email",
    description: "Open the message we sent and follow its link to verify your email address.",
  },
  {
    variant: "phone-otp",
    group: "Account states",
    title: "We sent a code to your phone",
    description: "Enter the one-time code before it expires. Don't share it with anyone.",
  },
  {
    variant: "success",
    group: "Account states",
    title: "You're all set",
    description: "Your update is complete. You can continue to your JMS account.",
    action: { label: "Continue", href: "/app" },
  },
  {
    variant: "404",
    group: "Full-page errors",
    title: "This page took a wrong turn",
    description: "We couldn't find the page you asked for. You can go home or track a parcel instead.",
    action: { label: "Go home", href: "/" },
    secondaryAction: { label: "Track a parcel", href: "/track", secondary: true },
  },
  {
    variant: "500",
    group: "Full-page errors",
    title: "Something broke on our side. We're on it",
    description: "Your information is safe. Try again in a moment, or contact support if this keeps happening.",
    action: { label: "Try again" },
    secondaryAction: { label: "Contact support", href: "/support", secondary: true },
  },
  {
    variant: "offline",
    group: "Full-page errors",
    title: "You're offline. Saved pages still work.",
    description: "Reconnect to load new information. Pages you opened recently may still be available.",
    action: { label: "Try again" },
  },
  {
    variant: "maintenance",
    group: "Full-page errors",
    title: "We're doing scheduled maintenance",
    description: "Some JMS features are temporarily unavailable. Please check back soon.",
  },
  {
    variant: "forbidden",
    group: "Full-page errors",
    title: "You don't have access to this page",
    description: "Check that you're using the right JMS account or ask an administrator for access.",
    action: { label: "Go to your dashboard", href: "/app" },
  },
  {
    variant: "session-expired",
    group: "Full-page errors",
    title: "Your session expired",
    description: "Sign in again to continue. Your saved work will still be here when possible.",
    action: { label: "Sign in again", href: "/login" },
  },
  {
    variant: "payment-failed",
    group: "Full-page errors",
    title: "Payment didn't go through",
    description: "Your booking is still saved. Check your payment details or try another method.",
    action: { label: "Try again", href: "/app/payments" },
  },
  {
    variant: "page-loader",
    group: "Loaders",
    title: "Loading your JMS workspace",
    description: "This should only take a moment.",
  },
  {
    variant: "inline-loader",
    group: "Loaders",
    title: "Loading",
    description: "Please wait while this section updates.",
  },
  {
    variant: "skeletons",
    group: "Loaders",
    title: "Loading your data",
    description: "A preview of the list, table, card and detail placeholders used across JMS.",
  },
  {
    variant: "pull-to-refresh",
    group: "Loaders",
    title: "Pull to refresh",
    description: "On a touch screen, drag down from the top of a list to refresh it.",
  },
] as const satisfies readonly {
  variant: string;
  group: string;
  title: string;
  description: string;
  action?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
}[];

export type EmptyStateVariant = (typeof EMPTY_STATE_CATALOG_RAW)[number]["variant"];
export type EmptyStateSize = 160 | 240 | 320;
export type EmptyStateDefinition = {
  variant: EmptyStateVariant;
  group: string;
  title: string;
  description: string;
  action?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
};

export const EMPTY_STATE_CATALOG: readonly EmptyStateDefinition[] = EMPTY_STATE_CATALOG_RAW;

export const EMPTY_STATE_BY_VARIANT = Object.fromEntries(
  EMPTY_STATE_CATALOG.map((definition) => [definition.variant, definition]),
) as Record<EmptyStateVariant, EmptyStateDefinition>;

export const EMPTY_STATE_GROUPS = [...new Set(EMPTY_STATE_CATALOG.map((definition) => definition.group))];
