import { describe, expect, it } from "vitest";

import type { JobOpening } from "@/lib/content/schema";
import { applyMailto, jobPostingJsonLd } from "./careers";

const job: JobOpening = {
  slug: "ops",
  title: "Operations Coordinator",
  team: "Operations",
  location: "Lagos",
  employmentType: "Full-time",
  summary: "Plan pickups & deliveries.",
  responsibilities: ["Plan <daily> routes"],
  requirements: ["Experience"],
  city: null,
  countryCode: null,
  workMode: "on_site",
  salary: null,
  benefits: [],
  openings: 1,
  closesAt: null,
  applyEmail: null,
  postedAt: "2026-12-13",
  isActive: true,
  placeholder: false,
};

describe("applyMailto", () => {
  it("puts the role in the subject and encodes spaces as %20", () => {
    const href = applyMailto(job, "jobs@example.com");
    expect(href.startsWith("mailto:jobs@example.com?")).toBe(true);
    const params = new URLSearchParams(href.split("?")[1]);
    expect(params.get("subject")).toBe("Application: Operations Coordinator");
    expect(href).not.toContain("+");
  });

  it("has a general subject without a role", () => {
    const params = new URLSearchParams(applyMailto(undefined, "a@b.co").split("?")[1]);
    expect(params.get("subject")).toMatch(/general/);
  });
});

describe("jobPostingJsonLd", () => {
  it("is null for placeholder roles and placeholder locations", () => {
    expect(jobPostingJsonLd("https://x.test", { ...job, placeholder: true })).toBeNull();
    expect(jobPostingJsonLd("https://x.test", { ...job, location: "[PLACEHOLDER: location]" })).toBeNull();
  });

  it("builds a JobPosting with escaped HTML and a mapped employment type", () => {
    const ld = jobPostingJsonLd("https://x.test", job)!;
    expect(ld["@type"]).toBe("JobPosting");
    expect(ld.employmentType).toBe("FULL_TIME");
    expect(ld.url).toBe("https://x.test/careers/ops");
    expect(String(ld.description)).toContain("&lt;daily&gt;");
    expect(String(ld.description)).toContain("&amp;");
  });

  it("tells Google the city, the closing date, the pay and that the job is remote", () => {
    const ld = jobPostingJsonLd("https://x.test", {
      ...job,
      city: "Accra",
      countryCode: "GH",
      workMode: "remote",
      salary: "GH₵3,000 a month",
      closesAt: "2027-01-31",
    })!;
    expect(ld.jobLocation).toMatchObject({ address: { addressLocality: "Accra", addressCountry: "GH" } });
    expect(ld).toMatchObject({ validThrough: "2027-01-31T23:59:59+01:00", jobLocationType: "TELECOMMUTE" });
    expect(String(ld.description)).toContain("Pay: GH₵3,000 a month");
    expect(String(ld.description)).not.toContain("Benefits");
  });

  it("omits an unknown employment type", () => {
    expect(jobPostingJsonLd("https://x.test", { ...job, employmentType: "Shift work" })).not.toHaveProperty(
      "employmentType",
    );
  });
});
