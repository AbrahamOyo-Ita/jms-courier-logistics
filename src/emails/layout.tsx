import * as React from "react";
import { Body, Column, Container, Head, Html, Img, Link, Preview, Row, Section, Text } from "@react-email/components";

import { brand, siteUrl } from "@/lib/config/brand";

import type { EmailTheme } from "./types";

const BASE_CSS = `
  html, body { margin: 0 !important; padding: 0 !important; width: 100% !important; }
  table { border-collapse: collapse !important; }
  a { color: #1B3FA0; }
  @media only screen and (max-width: 600px) {
    .email-shell { width: 100% !important; }
    .email-content { padding: 26px 20px !important; }
    .email-footer { padding: 22px 20px !important; }
    .desktop-progress { display: none !important; max-height: 0 !important; overflow: hidden !important; }
    .mobile-progress { display: block !important; max-height: none !important; overflow: visible !important; }
    .route-city { font-size: 16px !important; }
  }
  @media only screen and (min-width: 601px) {
    .mobile-progress { display: none !important; max-height: 0 !important; overflow: hidden !important; }
  }
  @media (prefers-color-scheme: dark) {
    .email-page { background-color: #07142C !important; }
    .email-card { background-color: #0A1A3F !important; color: #EEF2FA !important; }
    .email-copy { color: #EEF2FA !important; }
    .email-muted { color: #B9C3D8 !important; }
    .email-divider { border-color: #263A6E !important; }
  }
`;

const socialProfiles = [
  { name: "Facebook", symbol: "f", href: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK },
  { name: "X", symbol: "𝕏", href: process.env.NEXT_PUBLIC_SOCIAL_X },
  { name: "LinkedIn", symbol: "in", href: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN },
  { name: "Instagram", symbol: "◎", href: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM },
] as const;

function cleanOrigin(value?: string) {
  const raw = value || siteUrl() || brand.website;
  return raw.replace(/\/$/, "");
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isPhone(value: string) {
  return /^\+?[\d\s().-]{7,}$/.test(value);
}

function absoluteUrl(origin: string, path: string) {
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

export function JmsEmailLayout({
  previewText,
  children,
  theme = "light",
  marketing = false,
  preferenceUrl,
  unsubscribeUrl,
  supportEmail,
  supportPhone,
  supportWhatsApp,
  siteOrigin,
}: {
  previewText: string;
  children: React.ReactNode;
  theme?: EmailTheme;
  marketing?: boolean;
  preferenceUrl?: string;
  unsubscribeUrl?: string;
  supportEmail?: string;
  supportPhone?: string;
  supportWhatsApp?: string;
  siteOrigin?: string;
}) {
  const origin = cleanOrigin(siteOrigin);
  const colors =
    theme === "dark"
      ? { page: "#07142C", card: "#0A1A3F", text: "#EEF2FA", muted: "#B9C3D8", divider: "#263A6E" }
      : { page: "#F4F6FA", card: "#FFFFFF", text: "#111827", muted: "#4A5670", divider: "#E8ECF3" };
  const logoUrl = absoluteUrl(origin, "/brand/jms-logo-white.png");
  const phone = supportPhone ?? brand.contact.phone;
  const whatsapp = supportWhatsApp ?? brand.contact.whatsapp;
  const email = supportEmail ?? brand.contact.email;
  const preferenceHref = preferenceUrl ?? absoluteUrl(origin, "/app/settings/notifications");

  return (
    <Html lang="en" dir="ltr">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <meta httpEquiv="x-ua-compatible" content="ie=edge" />
        <style dangerouslySetInnerHTML={{ __html: BASE_CSS }} />
      </Head>
      <Preview>{previewText}</Preview>
      <Body
        className="email-page"
        style={{
          margin: 0,
          backgroundColor: colors.page,
          color: colors.text,
          fontFamily: "Inter, Arial, sans-serif",
          padding: "24px 12px",
        }}
      >
        <Container
          className="email-shell"
          style={{
            width: "100%",
            maxWidth: "600px",
            margin: "0 auto",
            borderRadius: "16px",
            overflow: "hidden",
            backgroundColor: colors.card,
            color: colors.text,
            border: `1px solid ${colors.divider}`,
          }}
        >
          <Section style={{ backgroundColor: "#0A1A3F", padding: "22px 28px" }}>
            <Row>
              <Column align="left" valign="middle">
                <Img
                  src={logoUrl}
                  alt="JMS Courier & Logistics"
                  width="140"
                  height="40"
                  style={{ display: "block", width: "140px", height: "auto", border: 0 }}
                />
              </Column>
              <Column align="right" valign="middle">
                <Text
                  style={{
                    margin: 0,
                    color: "#E8ECF3",
                    fontFamily: "Inter, Arial, sans-serif",
                    fontSize: "12px",
                    lineHeight: "18px",
                  }}
                >
                  Courier &amp; Logistics
                </Text>
              </Column>
            </Row>
          </Section>
          <Section style={{ height: "3px", padding: 0, backgroundColor: "#F2A900", fontSize: 0, lineHeight: 0 }}>
            &nbsp;
          </Section>
          <Section
            className="email-content email-card"
            style={{ backgroundColor: colors.card, color: colors.text, padding: "34px 36px 30px" }}
          >
            {children}
          </Section>
          <Section
            className="email-footer"
            style={{ backgroundColor: colors.card, padding: "0 36px 28px", color: colors.muted }}
          >
            <div
              className="email-divider"
              style={{ borderTop: `1px solid ${colors.divider}`, height: "1px", lineHeight: 0, fontSize: 0 }}
            >
              &nbsp;
            </div>
            <Text
              style={{
                margin: "20px 0 8px",
                color: colors.text,
                fontSize: "16px",
                lineHeight: "24px",
                fontWeight: 700,
              }}
            >
              Need help with this update?
            </Text>
            <Text
              className="email-muted"
              style={{ margin: "0 0 12px", color: colors.muted, fontSize: "16px", lineHeight: "24px" }}
            >
              Call{" "}
              {isPhone(phone) ? (
                <Link href={`tel:${phone.replace(/[^+\d]/g, "")}`} style={{ color: colors.text }}>
                  {phone}
                </Link>
              ) : (
                phone
              )}
              {" · "}
              WhatsApp{" "}
              {isPhone(whatsapp) ? (
                <Link href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`} style={{ color: colors.text }}>
                  {whatsapp}
                </Link>
              ) : (
                whatsapp
              )}
              {" · "}
              {isEmail(email) ? (
                <Link href={`mailto:${email}`} style={{ color: colors.text }}>
                  {email}
                </Link>
              ) : (
                email
              )}
            </Text>
            <Text
              className="email-muted"
              style={{ margin: "0 0 16px", color: colors.muted, fontSize: "16px", lineHeight: "21px" }}
            >
              {brand.headOffice.street}, {brand.headOffice.city}, {brand.headOffice.region}, {brand.headOffice.country}
            </Text>
            <Row>
              {socialProfiles.map((profile) => {
                const configured = profile.href && /^https:\/\//.test(profile.href);
                const commonStyle: React.CSSProperties = {
                  display: "inline-block",
                  width: "28px",
                  height: "28px",
                  lineHeight: "28px",
                  borderRadius: "14px",
                  marginRight: "8px",
                  backgroundColor: theme === "dark" ? "#1A2D5B" : "#E8ECF3",
                  color: colors.text,
                  textAlign: "center",
                  fontFamily: "Arial, sans-serif",
                  fontSize: "12px",
                  fontWeight: 700,
                  textDecoration: "none",
                };
                return (
                  <Column key={profile.name} width="34px" align="left">
                    {configured ? (
                      <Link href={profile.href!} aria-label={profile.name} style={commonStyle}>
                        {profile.symbol}
                      </Link>
                    ) : (
                      <span
                        aria-label={`${profile.name} profile not configured`}
                        title={`${profile.name} profile not configured`}
                        style={commonStyle}
                      >
                        {profile.symbol}
                      </span>
                    )}
                  </Column>
                );
              })}
            </Row>
            <Text
              style={{
                margin: "16px 0 8px",
                color: colors.text,
                fontSize: "16px",
                lineHeight: "20px",
                fontWeight: 700,
              }}
            >
              {brand.tagline}
            </Text>
            <Text style={{ margin: 0, color: colors.muted, fontSize: "12px", lineHeight: "18px" }}>
              <Link href={preferenceHref} style={{ color: colors.muted, textDecoration: "underline" }}>
                Manage notification preferences
              </Link>
              {marketing && unsubscribeUrl ? (
                <>
                  {" · "}
                  <Link href={unsubscribeUrl} style={{ color: colors.muted, textDecoration: "underline" }}>
                    Unsubscribe
                  </Link>
                </>
              ) : null}
            </Text>
            <Text style={{ margin: "12px 0 0", color: colors.muted, fontSize: "12px", lineHeight: "18px" }}>
              © {new Date().getFullYear()} JMS Courier &amp; Logistics. All rights reserved.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
