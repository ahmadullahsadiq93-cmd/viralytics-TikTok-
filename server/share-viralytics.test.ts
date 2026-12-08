import { describe, expect, it } from "vitest";
import { getViralyticsShareLinks, VIRALYTICS_INVITATION, VIRALYTICS_PRODUCTION_URL } from "../client/src/lib/shareViralytics";

describe("Viralytics sharing", () => {
  it("uses the production website address rather than a placeholder domain", () => {
    expect(VIRALYTICS_PRODUCTION_URL).toBe("https://viralytics-tiktok-production.up.railway.app/");
    expect(VIRALYTICS_PRODUCTION_URL).not.toMatch(/example|placeholder|localhost/i);
  });

  it("includes WhatsApp, Telegram, and Facebook links with the production URL and invitation", () => {
    const links = getViralyticsShareLinks();
    expect(links.map(link => link.name)).toEqual(["WhatsApp", "Telegram", "Facebook"]);
    expect(decodeURIComponent(links[0].href)).toContain(VIRALYTICS_PRODUCTION_URL);
    expect(decodeURIComponent(links[0].href)).toContain(VIRALYTICS_INVITATION);
    expect(decodeURIComponent(links[1].href)).toContain(VIRALYTICS_PRODUCTION_URL);
    expect(decodeURIComponent(links[1].href)).toContain(VIRALYTICS_INVITATION);
    expect(decodeURIComponent(links[2].href)).toContain(VIRALYTICS_PRODUCTION_URL);
    expect(VIRALYTICS_INVITATION).toContain("Discover Viralytics");
  });
});
