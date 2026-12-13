import * as React from "react";
import { Column, Img, Link, Row, Section, Text } from "@react-email/components";

import { JmsEmailLayout } from "./layout";
import type { EmailComponentProps, EmailProps, EmailSeed, EmailTone } from "./types";

const BRAND = {
  blue: "#1B3FA0",
  navy: "#0A1A3F",
  gold: "#F2A900",
  lightBlue: "#DCE6FF",
  slate: "#4A5670",
  white: "#FFFFFF",
  border: "#E8ECF3",
};

const MILESTONES = [
  "Booked",
  "Collected",
  "Origin hub",
  "Export cleared",
  "In transit",
  "Destination hub",
  "Out for delivery",
  "Delivered",
] as const;

function ToneColors(tone: EmailTone) {
  switch (tone) {
    case "success":
      return { bg: "#EAF7EF", border: "#A9DDB9", title: "#176B37" };
    case "warning":
      return { bg: "#FFF4D1", border: "#F2D78B", title: "#6B4700" };
    case "danger":
      return { bg: "#FEF0F0", border: "#F2B7B7", title: "#9B2020" };
    default:
      return { bg: "#EDF2FF", border: "#C7D5FF", title: "#142F7A" };
  }
}

function EmailHero({ seed, props, theme }: { seed: EmailSeed; props: EmailProps; theme: "light" | "dark" }) {
  const text = theme === "dark" ? "#EEF2FA" : "#111827";
  const muted = theme === "dark" ? "#B9C3D8" : "#4A5670";
  return (
    <Section>
      <Text
        style={{
          margin: "0 0 10px",
          color: BRAND.blue,
          fontFamily: "Inter, Arial, sans-serif",
          fontSize: "12px",
          lineHeight: "18px",
          fontWeight: 700,
          letterSpacing: "1.3px",
          textTransform: "uppercase",
        }}
      >
        {seed.eyebrow}
      </Text>
      <h1
        style={{
          margin: "0 0 14px",
          color: text,
          fontFamily: "Plus Jakarta Sans, Arial, sans-serif",
          fontSize: "28px",
          lineHeight: "36px",
          fontWeight: 700,
          letterSpacing: "-0.5px",
        }}
      >
        {seed.heading}
      </h1>
      {props.recipientName ? (
        <Text
          className="email-copy"
          style={{
            margin: "0 0 10px",
            color: text,
            fontFamily: "Inter, Arial, sans-serif",
            fontSize: "16px",
            lineHeight: "24px",
          }}
        >
          Hi {props.recipientName},
        </Text>
      ) : null}
      <Text
        className="email-muted"
        style={{
          margin: 0,
          color: muted,
          fontFamily: "Inter, Arial, sans-serif",
          fontSize: "16px",
          lineHeight: "25px",
        }}
      >
        {seed.paragraph}
      </Text>
    </Section>
  );
}

function AlertCallout({
  tone,
  label,
  text,
  theme,
}: {
  tone: EmailTone;
  label: string;
  text: string;
  theme: "light" | "dark";
}) {
  const colors = ToneColors(tone);
  return (
    <Section
      style={{
        margin: "22px 0 0",
        border: `1px solid ${colors.border}`,
        borderRadius: "10px",
        backgroundColor: theme === "dark" ? "#17264B" : colors.bg,
        padding: "15px 17px",
      }}
    >
      <Text
        style={{
          margin: "0 0 5px",
          color: theme === "dark" ? "#FFC21A" : colors.title,
          fontFamily: "Inter, Arial, sans-serif",
          fontSize: "16px",
          lineHeight: "20px",
          fontWeight: 700,
        }}
      >
        {label}
      </Text>
      <Text
        className="email-copy"
        style={{
          margin: 0,
          color: theme === "dark" ? "#EEF2FA" : "#111827",
          fontFamily: "Inter, Arial, sans-serif",
          fontSize: "16px",
          lineHeight: "24px",
        }}
      >
        {text}
      </Text>
    </Section>
  );
}

function ProgressTracker({
  currentStep,
  currentStepLabel,
  theme,
}: {
  currentStep: number;
  currentStepLabel?: string;
  theme: "light" | "dark";
}) {
  const upcoming = theme === "dark" ? "#39486B" : "#C8D0DE";
  const completed = theme === "dark" ? "#7A9CFF" : BRAND.blue;
  const current = BRAND.gold;
  const label = currentStepLabel ?? MILESTONES[currentStep] ?? "In progress";
  return (
    <Section style={{ marginTop: "17px" }}>
      <table
        className="desktop-progress"
        role="presentation"
        width="100%"
        cellPadding="0"
        cellSpacing="0"
        border={0}
        style={{ width: "100%", tableLayout: "fixed" }}
      >
        <tbody>
          <tr>
            {MILESTONES.map((milestone, index) => {
              const isComplete = index < currentStep;
              const isCurrent = index === currentStep;
              const color = isCurrent ? current : isComplete ? completed : upcoming;
              return (
                <td
                  key={milestone}
                  width="12.5%"
                  align="center"
                  valign="top"
                  style={{ width: "12.5%", padding: "0 1px" }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      display: "inline-block",
                      width: isCurrent ? "13px" : "9px",
                      height: isCurrent ? "13px" : "9px",
                      borderRadius: "50%",
                      backgroundColor: color,
                      border: isCurrent ? "3px solid #FFE3A1" : `1px solid ${color}`,
                      boxSizing: "content-box",
                    }}
                  />
                </td>
              );
            })}
          </tr>
          <tr>
            {MILESTONES.map((milestone, index) => (
              <td
                key={milestone}
                width="12.5%"
                align="center"
                valign="top"
                style={{
                  width: "12.5%",
                  paddingTop: "7px",
                  color: index === currentStep ? (theme === "dark" ? "#FFC21A" : BRAND.navy) : upcoming,
                  fontFamily: "Inter, Arial, sans-serif",
                  fontSize: "12px",
                  lineHeight: "16px",
                }}
              >
                {index === currentStep ? milestone : " "}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <Text
        className="mobile-progress"
        style={{
          display: "none",
          maxHeight: 0,
          overflow: "hidden",
          margin: "10px 0 0",
          color: theme === "dark" ? "#EEF2FA" : BRAND.navy,
          fontFamily: "Inter, Arial, sans-serif",
          fontSize: "16px",
          lineHeight: "20px",
          fontWeight: 600,
        }}
      >
        Step {currentStep + 1} of 8: {label}
      </Text>
      <Text
        style={{
          margin: "11px 0 0",
          color: theme === "dark" ? "#B9C3D8" : BRAND.slate,
          fontFamily: "Inter, Arial, sans-serif",
          fontSize: "16px",
          lineHeight: "20px",
        }}
      >
        Current step: <strong style={{ color: theme === "dark" ? "#FFC21A" : BRAND.navy }}>{label}</strong>
      </Text>
    </Section>
  );
}

function TrackingPanel({ props, theme }: { props: EmailProps; theme: "light" | "dark" }) {
  const text = theme === "dark" ? "#EEF2FA" : "#111827";
  const muted = theme === "dark" ? "#B9C3D8" : "#4A5670";
  const line = theme === "dark" ? "#263A6E" : BRAND.border;
  const currentStep = Math.max(0, Math.min(7, props.currentStep ?? 0));
  const origin = props.origin ?? "[ORIGIN]";
  const destination = props.destination ?? "[DESTINATION]";
  const currencyValue = props.declaredValue ? `${props.declaredValue}` : "Not provided";

  return (
    <Section
      style={{
        marginTop: "24px",
        border: `1px solid ${line}`,
        borderRadius: "12px",
        padding: "18px",
        backgroundColor: theme === "dark" ? "#0E1D42" : "#FBFCFE",
      }}
    >
      <Text
        style={{
          margin: "0 0 7px",
          color: muted,
          fontFamily: "Inter, Arial, sans-serif",
          fontSize: "11px",
          lineHeight: "16px",
          fontWeight: 700,
          letterSpacing: "1px",
          textTransform: "uppercase",
        }}
      >
        Tracking ID
      </Text>
      <Text
        style={{
          display: "inline-block",
          margin: 0,
          borderRadius: "8px",
          backgroundColor: theme === "dark" ? "#1D315F" : BRAND.lightBlue,
          color: theme === "dark" ? "#E5ECFF" : BRAND.navy,
          padding: "9px 12px",
          fontFamily: "JetBrains Mono, Courier New, monospace",
          fontSize: "16px",
          lineHeight: "22px",
          fontWeight: 700,
          letterSpacing: "0.2px",
        }}
      >
        {props.trackingId}
      </Text>
      <ProgressTracker currentStep={currentStep} currentStepLabel={props.currentStepLabel} theme={theme} />
      <Section
        style={{
          margin: "20px 0 0",
          borderTop: `1px solid ${line}`,
          borderBottom: `1px solid ${line}`,
          padding: "15px 0",
        }}
      >
        <Row>
          <Column width="44%" valign="top">
            <Text
              className="email-muted"
              style={{
                margin: "0 0 5px",
                color: muted,
                fontSize: "12px",
                lineHeight: "18px",
                textTransform: "uppercase",
                letterSpacing: "0.7px",
              }}
            >
              From
            </Text>
            <Text
              className="route-city email-copy"
              style={{
                margin: 0,
                color: text,
                fontFamily: "Plus Jakarta Sans, Arial, sans-serif",
                fontSize: "18px",
                lineHeight: "24px",
                fontWeight: 700,
              }}
            >
              {origin}
            </Text>
          </Column>
          <Column width="12%" align="center" valign="middle">
            <Text
              style={{ margin: "10px 0 0", color: BRAND.gold, fontSize: "22px", lineHeight: "24px", fontWeight: 700 }}
            >
              →
            </Text>
          </Column>
          <Column width="44%" align="right" valign="top">
            <Text
              className="email-muted"
              style={{
                margin: "0 0 5px",
                color: muted,
                fontSize: "12px",
                lineHeight: "18px",
                textTransform: "uppercase",
                letterSpacing: "0.7px",
              }}
            >
              To
            </Text>
            <Text
              className="route-city email-copy"
              style={{
                margin: 0,
                color: text,
                fontFamily: "Plus Jakarta Sans, Arial, sans-serif",
                fontSize: "18px",
                lineHeight: "24px",
                fontWeight: 700,
              }}
            >
              {destination}
            </Text>
          </Column>
        </Row>
        <Text
          className="email-muted"
          style={{ margin: "10px 0 0", color: muted, fontSize: "16px", lineHeight: "20px", textAlign: "center" }}
        >
          {props.service ?? "[SERVICE]"}
          {props.eta ? ` · Estimated delivery ${props.eta}` : ""}
        </Text>
      </Section>
      <Text
        style={{
          margin: "15px 0 8px",
          color: text,
          fontFamily: "Inter, Arial, sans-serif",
          fontSize: "16px",
          lineHeight: "20px",
          fontWeight: 700,
        }}
      >
        Parcel summary
      </Text>
      <table
        role="presentation"
        width="100%"
        cellPadding="0"
        cellSpacing="0"
        border={0}
        style={{ width: "100%", fontFamily: "Inter, Arial, sans-serif", fontSize: "16px", lineHeight: "20px" }}
      >
        <tbody>
          <tr>
            <td style={{ padding: "5px 0", color: muted }}>Weight</td>
            <td align="right" style={{ padding: "5px 0", color: text }}>
              {props.weightKg ?? "[WEIGHT]"} kg
            </td>
          </tr>
          <tr>
            <td style={{ padding: "5px 0", color: muted }}>Pieces</td>
            <td align="right" style={{ padding: "5px 0", color: text }}>
              {props.pieces ?? 1}
            </td>
          </tr>
          <tr>
            <td style={{ padding: "5px 0", color: muted }}>Service</td>
            <td align="right" style={{ padding: "5px 0", color: text }}>
              {props.service ?? "[SERVICE]"}
            </td>
          </tr>
          <tr>
            <td style={{ padding: "5px 0", color: muted }}>Declared value</td>
            <td align="right" style={{ padding: "5px 0", color: text }}>
              {currencyValue}
            </td>
          </tr>
        </tbody>
      </table>
      {props.deliveryOtp ? (
        <Section
          style={{
            marginTop: "15px",
            borderRadius: "9px",
            backgroundColor: theme === "dark" ? "#18295A" : "#FFF4D1",
            padding: "12px 14px",
          }}
        >
          <Text
            style={{
              margin: "0 0 3px",
              color: theme === "dark" ? "#FFC21A" : BRAND.navy,
              fontSize: "12px",
              lineHeight: "18px",
              fontWeight: 700,
              letterSpacing: "0.6px",
              textTransform: "uppercase",
            }}
          >
            Delivery code
          </Text>
          <Text
            style={{
              margin: 0,
              color: text,
              fontFamily: "JetBrains Mono, Courier New, monospace",
              fontSize: "22px",
              lineHeight: "30px",
              fontWeight: 700,
              letterSpacing: "3px",
            }}
          >
            {props.deliveryOtp}
          </Text>
          <Text style={{ margin: "4px 0 0", color: muted, fontSize: "16px", lineHeight: "19px" }}>
            Share this code with the courier when your parcel arrives. Do not share it before delivery.
          </Text>
        </Section>
      ) : null}
      {props.proofImageUrl ? (
        <Section style={{ marginTop: "16px" }}>
          <Img
            src={props.proofImageUrl}
            alt={props.proofImageAlt ?? "Proof of delivery"}
            width="160"
            style={{ width: "160px", height: "auto", borderRadius: "8px", display: "block" }}
          />
          <Text
            className="email-muted"
            style={{ margin: "6px 0 0", color: muted, fontSize: "16px", lineHeight: "19px" }}
          >
            {props.confirmationType ? `Confirmed by ${props.confirmationType}` : "Proof of delivery"}
            {props.deliveredAt ? ` · ${props.deliveredAt}` : ""}
          </Text>
        </Section>
      ) : props.deliveredAt || props.confirmationType ? (
        <Text
          className="email-muted"
          style={{ margin: "12px 0 0", color: muted, fontSize: "16px", lineHeight: "20px" }}
        >
          {props.confirmationType ? `Confirmed by ${props.confirmationType}` : "Delivery confirmed"}
          {props.deliveredAt ? ` at ${props.deliveredAt}` : ""}.
        </Text>
      ) : null}
    </Section>
  );
}

function MoneyReceipt({ props, theme }: { props: EmailProps; theme: "light" | "dark" }) {
  const text = theme === "dark" ? "#EEF2FA" : "#111827";
  const muted = theme === "dark" ? "#B9C3D8" : "#4A5670";
  const border = theme === "dark" ? "#263A6E" : BRAND.border;
  const items = props.lineItems ?? [];
  const rowStyle: React.CSSProperties = {
    padding: "8px 0",
    borderBottom: `1px solid ${border}`,
    color: muted,
    fontFamily: "Inter, Arial, sans-serif",
    fontSize: "16px",
    lineHeight: "20px",
  };
  return (
    <Section
      style={{
        marginTop: "22px",
        border: `1px solid ${border}`,
        borderRadius: "12px",
        padding: "18px",
        backgroundColor: theme === "dark" ? "#0E1D42" : "#FBFCFE",
      }}
    >
      <Text
        style={{
          margin: "0 0 12px",
          color: text,
          fontFamily: "Plus Jakarta Sans, Arial, sans-serif",
          fontSize: "18px",
          lineHeight: "24px",
          fontWeight: 700,
        }}
      >
        Payment summary
      </Text>
      <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" border={0} style={{ width: "100%" }}>
        <tbody>
          {items.map((item, index) => (
            <tr key={`${item.label}-${index}`}>
              <td style={rowStyle}>{item.label}</td>
              <td align="right" style={rowStyle}>
                {item.amount}
              </td>
            </tr>
          ))}
          {(
            [
              ["Fuel surcharge", props.fuelSurcharge],
              ["Handling", props.handling],
              ["Insurance", props.insurance],
            ] as const
          ).map(([label, amount]) =>
            amount ? (
              <tr key={label}>
                <td style={rowStyle}>{label}</td>
                <td align="right" style={rowStyle}>
                  {amount}
                </td>
              </tr>
            ) : null,
          )}
          <tr>
            <td
              style={{
                padding: "12px 0 5px",
                color: text,
                fontFamily: "Inter, Arial, sans-serif",
                fontSize: "16px",
                lineHeight: "22px",
                fontWeight: 700,
              }}
            >
              Total ({props.currency ?? "[CURRENCY]"})
            </td>
            <td
              align="right"
              style={{
                padding: "12px 0 5px",
                color: text,
                fontFamily: "Inter, Arial, sans-serif",
                fontSize: "16px",
                lineHeight: "22px",
                fontWeight: 700,
              }}
            >
              {props.total ?? props.amount ?? "[TOTAL]"}
            </td>
          </tr>
        </tbody>
      </table>
      {props.paymentMethodLast4 ? (
        <Text
          className="email-muted"
          style={{ margin: "12px 0 0", color: muted, fontSize: "16px", lineHeight: "20px" }}
        >
          Payment method ending in {props.paymentMethodLast4}
        </Text>
      ) : null}
      {props.reference ? (
        <Text className="email-muted" style={{ margin: "4px 0 0", color: muted, fontSize: "16px", lineHeight: "19px" }}>
          Reference:{" "}
          <span style={{ fontFamily: "JetBrains Mono, Courier New, monospace", color: text }}>{props.reference}</span>
        </Text>
      ) : null}
    </Section>
  );
}

function CustomDetails({ details, theme }: { details?: EmailProps["details"]; theme: "light" | "dark" }) {
  if (!details?.length) return null;
  const muted = theme === "dark" ? "#B9C3D8" : "#4A5670";
  const text = theme === "dark" ? "#EEF2FA" : "#111827";
  return (
    <Section
      style={{
        marginTop: "20px",
        borderTop: `1px solid ${theme === "dark" ? "#263A6E" : BRAND.border}`,
        paddingTop: "14px",
      }}
    >
      <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" border={0} style={{ width: "100%" }}>
        <tbody>
          {details.map(({ label, value }) => (
            <tr key={label}>
              <td
                style={{
                  padding: "5px 0",
                  color: muted,
                  fontFamily: "Inter, Arial, sans-serif",
                  fontSize: "16px",
                  lineHeight: "20px",
                }}
              >
                {label}
              </td>
              <td
                align="right"
                style={{
                  padding: "5px 0",
                  color: text,
                  fontFamily: "Inter, Arial, sans-serif",
                  fontSize: "16px",
                  lineHeight: "20px",
                }}
              >
                {value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}

function TemplateSpecificContent({
  seed,
  props,
  theme,
}: {
  seed: EmailSeed;
  props: EmailProps;
  theme: "light" | "dark";
}) {
  const text = theme === "dark" ? "#EEF2FA" : "#111827";
  const muted = theme === "dark" ? "#B9C3D8" : "#4A5670";
  const origin = props.siteOrigin?.replace(/\/$/, "") ?? "https://www.jmslogistics.com";

  if (seed.id === "newsletter") {
    return (
      <Section style={{ marginTop: "22px" }}>
        {props.bannerImageUrl ? (
          <Img
            src={props.bannerImageUrl}
            alt="JMS newsletter feature"
            width="520"
            style={{ display: "block", width: "100%", maxWidth: "520px", height: "auto", borderRadius: "10px" }}
          />
        ) : null}
        <Text
          style={{
            margin: "20px 0 12px",
            color: text,
            fontFamily: "Plus Jakarta Sans, Arial, sans-serif",
            fontSize: "19px",
            lineHeight: "26px",
            fontWeight: 700,
          }}
        >
          This month at JMS
        </Text>
        {(props.articles ?? []).slice(0, 3).map((article) => (
          <Section
            key={article.title}
            style={{
              margin: "0 0 12px",
              border: `1px solid ${theme === "dark" ? "#263A6E" : BRAND.border}`,
              borderRadius: "10px",
              padding: "14px",
            }}
          >
            {article.imageUrl ? (
              <Img
                src={article.imageUrl}
                alt={article.title}
                width="460"
                style={{
                  display: "block",
                  width: "100%",
                  maxWidth: "460px",
                  height: "auto",
                  borderRadius: "7px",
                  marginBottom: "10px",
                }}
              />
            ) : null}
            <Text
              style={{
                margin: "0 0 5px",
                color: text,
                fontFamily: "Plus Jakarta Sans, Arial, sans-serif",
                fontSize: "17px",
                lineHeight: "23px",
                fontWeight: 700,
              }}
            >
              {article.title}
            </Text>
            <Text
              style={{
                margin: "0 0 8px",
                color: muted,
                fontFamily: "Inter, Arial, sans-serif",
                fontSize: "16px",
                lineHeight: "23px",
              }}
            >
              {article.excerpt}
            </Text>
            <Link
              href={article.url}
              style={{
                color: BRAND.blue,
                fontFamily: "Inter, Arial, sans-serif",
                fontSize: "16px",
                lineHeight: "22px",
                fontWeight: 700,
              }}
            >
              Read the article
            </Link>
          </Section>
        ))}
      </Section>
    );
  }

  if (seed.id === "announcement" && props.bannerImageUrl) {
    return (
      <Section style={{ marginTop: "22px" }}>
        <Img
          src={props.bannerImageUrl}
          alt="JMS service announcement"
          width="520"
          style={{ display: "block", width: "100%", maxWidth: "520px", height: "auto", borderRadius: "10px" }}
        />
      </Section>
    );
  }

  if (seed.id === "sign-in-code" || seed.id === "verify-email") {
    return props.code ? (
      <Section
        style={{
          marginTop: "22px",
          borderRadius: "10px",
          backgroundColor: theme === "dark" ? "#18295A" : "#EDF2FF",
          padding: "16px",
        }}
      >
        <Text
          style={{
            margin: "0 0 5px",
            color: muted,
            fontSize: "12px",
            lineHeight: "18px",
            fontWeight: 700,
            letterSpacing: "1px",
            textTransform: "uppercase",
          }}
        >
          Your verification code
        </Text>
        <Text
          style={{
            margin: 0,
            color: text,
            fontFamily: "JetBrains Mono, Courier New, monospace",
            fontSize: "24px",
            lineHeight: "32px",
            fontWeight: 700,
            letterSpacing: "4px",
          }}
        >
          {props.code}
        </Text>
        {props.expiresInMinutes ? (
          <Text style={{ margin: "5px 0 0", color: muted, fontSize: "16px", lineHeight: "20px" }}>
            This code expires in {props.expiresInMinutes} minutes.
          </Text>
        ) : null}
      </Section>
    ) : null;
  }

  if (seed.id === "dropoff-pass" && props.qrCodeUrl) {
    return (
      <Section
        style={{
          marginTop: "22px",
          padding: "18px",
          border: `1px solid ${theme === "dark" ? "#263A6E" : BRAND.border}`,
          borderRadius: "12px",
          textAlign: "center",
        }}
      >
        <Img
          src={props.qrCodeUrl}
          alt="Drop-off pass QR code"
          width="180"
          height="180"
          style={{ display: "inline-block", width: "180px", height: "180px" }}
        />
        <Text style={{ margin: "10px 0 0", color: text, fontSize: "16px", lineHeight: "22px", fontWeight: 700 }}>
          {props.officeName ?? "Drop-off office"}
        </Text>
        {props.officeAddress ? (
          <Text style={{ margin: "4px 0 0", color: muted, fontSize: "16px", lineHeight: "20px" }}>
            {props.officeAddress}
          </Text>
        ) : null}
        {props.officeHours ? (
          <Text style={{ margin: "4px 0 0", color: muted, fontSize: "16px", lineHeight: "20px" }}>
            Hours: {props.officeHours}
          </Text>
        ) : null}
      </Section>
    );
  }

  if (seed.id === "booking-confirmed" && props.labelPdfUrl) {
    return (
      <Section
        style={{
          marginTop: "22px",
          borderRadius: "10px",
          backgroundColor: theme === "dark" ? "#13244B" : "#F4F6FA",
          padding: "16px",
        }}
      >
        <Text style={{ margin: "0 0 6px", color: text, fontSize: "16px", lineHeight: "22px", fontWeight: 700 }}>
          Your shipping label
        </Text>
        <Text style={{ margin: 0, color: muted, fontSize: "16px", lineHeight: "23px" }}>
          Print the attached label or open the secure download link before pickup or drop-off.
        </Text>
        <p style={{ margin: "12px 0 0" }}>
          <Link
            href={props.labelPdfUrl}
            style={{ color: BRAND.blue, fontSize: "16px", lineHeight: "22px", fontWeight: 700 }}
          >
            Download shipping label (PDF)
          </Link>
        </p>
      </Section>
    );
  }

  if (seed.id === "buy-ship-item-received" && props.photos?.length) {
    return (
      <Section style={{ marginTop: "22px" }}>
        <Text
          style={{
            margin: "0 0 10px",
            color: text,
            fontFamily: "Plus Jakarta Sans, Arial, sans-serif",
            fontSize: "17px",
            lineHeight: "24px",
            fontWeight: 700,
          }}
        >
          Photos from the receiving hub
        </Text>
        <Row>
          {props.photos.slice(0, 3).map((photo, index) => (
            <Column key={`${photo.url}-${index}`} align="left" style={{ paddingRight: "8px" }}>
              <Img
                src={photo.url}
                alt={photo.alt}
                width="150"
                style={{ display: "block", width: "100%", maxWidth: "150px", height: "auto", borderRadius: "8px" }}
              />
            </Column>
          ))}
        </Row>
      </Section>
    );
  }

  if (seed.id === "support-reply-received" && props.replyText) {
    return (
      <Section
        style={{
          marginTop: "22px",
          padding: "16px",
          borderLeft: `4px solid ${BRAND.blue}`,
          borderRadius: "4px 10px 10px 4px",
          backgroundColor: theme === "dark" ? "#13244B" : "#F4F6FA",
        }}
      >
        <Text
          style={{
            margin: "0 0 7px",
            color: muted,
            fontSize: "12px",
            lineHeight: "18px",
            fontWeight: 700,
            textTransform: "uppercase",
          }}
        >
          Support replied
        </Text>
        <Text style={{ margin: 0, color: text, fontSize: "16px", lineHeight: "24px", whiteSpace: "pre-wrap" }}>
          {props.replyText}
        </Text>
      </Section>
    );
  }

  if (seed.id === "bulk-upload-completed" || seed.id === "bulk-upload-errors") {
    return (
      <Section
        style={{
          marginTop: "22px",
          borderRadius: "10px",
          backgroundColor: theme === "dark" ? "#13244B" : "#F4F6FA",
          padding: "16px",
        }}
      >
        <Text style={{ margin: "0 0 7px", color: text, fontSize: "16px", lineHeight: "22px", fontWeight: 700 }}>
          Upload summary
        </Text>
        <Text style={{ margin: 0, color: muted, fontSize: "16px", lineHeight: "23px" }}>
          {props.rowCount ?? 0} rows · {props.successCount ?? 0} ready · {props.errorCount ?? 0} need attention
        </Text>
        {props.errorFileUrl ? (
          <p style={{ margin: "12px 0 0" }}>
            <Link href={props.errorFileUrl} style={{ color: BRAND.blue, fontSize: "16px", fontWeight: 700 }}>
              Download the error report
            </Link>
          </p>
        ) : null}
      </Section>
    );
  }

  if (seed.id === "api-key-created" && props.apiKeyLabel) {
    return (
      <Section
        style={{
          marginTop: "22px",
          borderRadius: "10px",
          backgroundColor: theme === "dark" ? "#13244B" : "#F4F6FA",
          padding: "16px",
        }}
      >
        <Text style={{ margin: 0, color: text, fontSize: "16px", lineHeight: "22px", fontWeight: 700 }}>
          Key label: {props.apiKeyLabel}
        </Text>
        <Text style={{ margin: "6px 0 0", color: muted, fontSize: "16px", lineHeight: "20px" }}>
          For security, your full secret is only shown once when the key is created. Do not email or share it.
        </Text>
      </Section>
    );
  }

  if (seed.id === "webhook-endpoint-failing" && props.endpointUrl) {
    return (
      <Section
        style={{
          marginTop: "22px",
          borderRadius: "10px",
          backgroundColor: theme === "dark" ? "#13244B" : "#F4F6FA",
          padding: "16px",
        }}
      >
        <Text
          style={{
            margin: 0,
            color: text,
            fontFamily: "JetBrains Mono, Courier New, monospace",
            fontSize: "16px",
            lineHeight: "21px",
            overflowWrap: "anywhere",
          }}
        >
          {props.endpointUrl}
        </Text>
        {props.lastError ? (
          <Text style={{ margin: "8px 0 0", color: muted, fontSize: "16px", lineHeight: "21px" }}>
            Last error: {props.lastError}
          </Text>
        ) : null}
      </Section>
    );
  }

  if (seed.id === "rate-your-delivery") {
    return (
      <Section style={{ marginTop: "22px", textAlign: "center" }}>
        <Row>
          {[1, 2, 3, 4, 5].map((rating) => (
            <Column key={rating} align="center">
              <Link
                href={props.ratingUrl ?? `${origin}/app/shipments`}
                aria-label={`Rate ${rating} out of 5`}
                style={{
                  display: "inline-block",
                  width: "38px",
                  height: "38px",
                  lineHeight: "38px",
                  borderRadius: "19px",
                  backgroundColor: theme === "dark" ? "#1A2D5B" : "#FFF4D1",
                  color: BRAND.navy,
                  textAlign: "center",
                  textDecoration: "none",
                  fontSize: "20px",
                }}
              >
                ★
              </Link>
            </Column>
          ))}
        </Row>
      </Section>
    );
  }

  return null;
}

function CallToAction({ href, label }: { href?: string; label?: string }) {
  if (!href || !label) return null;
  return (
    <Section style={{ padding: "24px 0 0" }}>
      <table role="presentation" align="left" cellPadding="0" cellSpacing="0" border={0}>
        <tbody>
          <tr>
            <td align="center" style={{ backgroundColor: BRAND.blue, borderRadius: "8px" }}>
              <Link
                href={href}
                style={{
                  display: "inline-block",
                  padding: "14px 28px",
                  borderRadius: "8px",
                  color: BRAND.white,
                  fontFamily: "Inter, Arial, sans-serif",
                  fontSize: "16px",
                  lineHeight: "20px",
                  fontWeight: 700,
                  textAlign: "center",
                  textDecoration: "none",
                }}
              >
                {label}
              </Link>
            </td>
          </tr>
        </tbody>
      </table>
    </Section>
  );
}

function ExtraDetails({ props, theme }: { props: EmailProps; theme: "light" | "dark" }) {
  const details: { label: string; value: string | number | undefined }[] = [
    ["Status", props.status],
    ["Reference", props.reference],
    ["Reason", props.reason],
    ["Next step", props.nextStep],
    ["Code expiry", props.expiresInMinutes ? `${props.expiresInMinutes} minutes` : undefined],
    ["Device", props.device],
    ["Location", props.location],
    ["Email address", props.newEmail ?? props.oldEmail],
    ["Order", props.orderId],
    ["Claim", props.claimId],
    ["Ticket", props.ticketId],
    ["Due date", props.dueDate],
    ["Period", props.period],
    ["Wallet balance", props.walletBalance],
    ["Pickup window", props.pickupWindow],
    ["Estimated delivery", props.newEta ?? props.eta],
    ["Contract", props.contractId],
    ["Route", props.route],
    ["Applicant", props.applicantName],
    ["New rate", props.newPrice],
  ].map(([label, value]) => ({ label: String(label), value: value as string | number | undefined }));
  const filtered = details.filter((item) => item.value !== undefined && item.value !== "");
  const combined = [...filtered, ...(props.details ?? [])];
  return (
    <CustomDetails details={combined.map(({ label, value }) => ({ label, value: String(value) }))} theme={theme} />
  );
}

/** Data-driven branded message shared by the 86 event-specific template exports. */
export function JmsEmailDocument({
  template,
  previewTheme = "light",
  siteOrigin,
  ...props
}: EmailComponentProps & { template: EmailSeed }) {
  const theme = previewTheme;
  const resolvedProps = { ...props, siteOrigin };
  const toneText = props.reason ?? props.nextStep ?? template.paragraph;
  return (
    <JmsEmailLayout
      previewText={template.previewText}
      theme={theme}
      marketing={template.marketing}
      preferenceUrl={props.preferenceUrl}
      unsubscribeUrl={props.unsubscribeUrl}
      supportEmail={props.supportEmail}
      supportPhone={props.supportPhone}
      supportWhatsApp={props.supportWhatsApp}
      siteOrigin={siteOrigin}
    >
      <EmailHero seed={template} props={resolvedProps} theme={theme} />
      {template.tone ? (
        <AlertCallout
          tone={template.tone}
          label={template.toneLabel ?? "What you need to know"}
          text={toneText}
          theme={theme}
        />
      ) : null}
      {template.withShipment ? <TrackingPanel props={resolvedProps} theme={theme} /> : null}
      {template.withMoney ? <MoneyReceipt props={resolvedProps} theme={theme} /> : null}
      {template.id === "sign-in-code" ||
      template.id === "verify-email" ||
      template.id === "dropoff-pass" ||
      template.id === "booking-confirmed" ||
      template.id === "buy-ship-item-received" ||
      template.id === "support-reply-received" ||
      template.id === "bulk-upload-completed" ||
      template.id === "bulk-upload-errors" ||
      template.id === "api-key-created" ||
      template.id === "webhook-endpoint-failing" ||
      template.id === "rate-your-delivery" ||
      template.id === "newsletter" ||
      template.id === "announcement" ? (
        <TemplateSpecificContent seed={template} props={resolvedProps} theme={theme} />
      ) : null}
      <ExtraDetails props={resolvedProps} theme={theme} />
      <CallToAction href={props.actionUrl} label={template.actionLabel} />
    </JmsEmailLayout>
  );
}
