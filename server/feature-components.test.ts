import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BestTimeToPost } from "../client/src/components/BestTimeToPost";
import ShareViralyticsModal from "../client/src/components/ShareViralyticsModal";

function post(date: string, likes: number) {
  return {
    create_time: Math.floor(new Date(date).getTime() / 1000),
    view_count: 1000,
    like_count: likes,
    comment_count: 3,
    share_count: 1,
  };
}

describe("feature component rendering", () => {
  it("renders historical per-day recommendations and reminder controls from supplied TikTok history", () => {
    const videos = [
      post("2026-04-06T18:10:00Z", 100),
      post("2026-04-13T18:20:00Z", 110),
      post("2026-04-20T18:30:00Z", 95),
      post("2026-04-27T07:15:00Z", 35),
      post("2026-05-04T07:25:00Z", 40),
    ];
    const html = renderToStaticMarkup(createElement(BestTimeToPost, { videos, state: "live", userId: 5 }));
    expect(html).toContain("Weekly post-performance heatmap");
    expect(html).toContain("TikTok&#x27;s authorized Display API");
    expect(html).toContain("Set a local reminder");
    expect(html).toContain("More data needed");
  });

  it("renders the production website link and the named sharing options", () => {
    const html = renderToStaticMarkup(createElement(ShareViralyticsModal, { onClose: () => undefined }));
    expect(html).toContain("https://viralytics-tiktok-production.up.railway.app/");
    expect(html).toContain("Copy Website Link");
    expect(html).toContain("WhatsApp");
    expect(html).toContain("Telegram");
    expect(html).toContain("Facebook");
    expect(html).toContain("Discover Viralytics");
  });
});
