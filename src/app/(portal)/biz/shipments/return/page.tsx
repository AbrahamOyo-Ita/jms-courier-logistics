import { PaymentReturn } from "@/components/booking/payment-return";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; transaction_id?: string }>;
}) {
  return <PaymentReturn searchParams={searchParams} basePath="/biz" />;
}
