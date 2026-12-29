import { PaymentReturn } from "@/components/booking/payment-return";

export default async function Page({ searchParams }: { searchParams: Promise<{ reference?: string; transaction_id?: string }> }) {
  return <PaymentReturn searchParams={searchParams} basePath="/app" />;
}
