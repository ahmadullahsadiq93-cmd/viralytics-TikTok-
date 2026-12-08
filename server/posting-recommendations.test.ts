import { describe, expect, it } from "vitest";
import { analyzePostingHistory, formatLocalHour } from "../client/src/lib/postingRecommendations";

function post(date: string, views: number, likes: number, comments = 0, shares = 0) {
  return {
    create_time: Math.floor(new Date(date).getTime() / 1000),
    view_count: views,
    like_count: likes,
    comment_count: comments,
    share_count: shares,
  };
}

describe("posting-time analysis", () => {
  it("uses connected video outcomes and selects evidence-backed morning/evening windows", () => {
    const videos = [
      post("2026-04-06T07:10:00Z", 1000, 30),
      post("2026-04-13T07:20:00Z", 1000, 35),
      post("2026-04-20T18:15:00Z", 1000, 100),
      post("2026-04-27T18:20:00Z", 1000, 120),
      post("2026-05-04T18:40:00Z", 1000, 90),
    ];
    const result = analyzePostingHistory(videos, "UTC");
    const monday = result.recommendations[1];

    expect(result.qualifiedPostCount).toBe(5);
    expect(result.hasEnoughData).toBe(true);
    expect(monday?.morning).toMatchObject({ hour: 7, sampleCount: 2, windowStartHour: 6 });
    expect(monday?.evening).toMatchObject({ hour: 19, sampleCount: 3, windowStartHour: 18 });
    expect(monday?.evening?.averageEngagementRate).toBeGreaterThan(monday?.morning?.averageEngagementRate ?? 0);
  });

  it("converts timestamps into the selected local timezone for weekday and hour", () => {
    const result = analyzePostingHistory([post("2026-04-06T00:30:00Z", 100, 10, 1)], "America/Los_Angeles");
    const sundayAfternoon = result.heatmap.find(cell => cell.day === 0 && cell.windowStartHour === 15);
    expect(sundayAfternoon?.sampleCount).toBe(1);
    expect(result.heatmap.find(cell => cell.day === 1 && cell.windowStartHour === 0)?.sampleCount).toBe(0);
  });

  it("does not recommend times with too few posts or missing engagement data", () => {
    const videos = [
      post("2026-04-06T18:15:00Z", 1000, 20),
      { create_time: Math.floor(Date.now() / 1000), view_count: 1000 },
    ];
    const result = analyzePostingHistory(videos, "UTC");
    expect(result.qualifiedPostCount).toBe(1);
    expect(result.hasEnoughData).toBe(false);
    expect(result.recommendations.every(day => day.morning === null && day.evening === null)).toBe(true);
  });

  it("formats time labels in a stable 12-hour clock", () => {
    expect(formatLocalHour(19)).toBe("7 PM");
    expect(formatLocalHour(7)).toBe("7 AM");
  });
});
