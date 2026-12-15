import { describe, expect, it } from "vitest";
import { webhookUrlProblem } from "./webhook-url";

describe("webhook URL policy", () => {
  it("accepts public HTTPS endpoints", () => {
    expect(webhookUrlProblem("https://shop.example.com/jms/webhooks")).toBeNull();
  });
  it.each([
    "http://shop.example.com/hook",
    "https://localhost/hook",
    "https://127.0.0.1/hook",
    "https://10.0.0.5/hook",
    "https://192.168.1.2/hook",
    "https://172.20.0.1/hook",
    "https://169.254.169.254/latest/meta-data",
    "https://[::1]/hook",
    "https://user:pass@shop.example.com/hook",
    "https://shop.example.com:8443/hook",
    "not a url",
  ])("rejects %s", (url) => {
    expect(webhookUrlProblem(url)).not.toBeNull();
  });
});
