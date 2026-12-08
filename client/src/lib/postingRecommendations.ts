export type PostingHistoryVideo = {
  create_time?: number;
  view_count?: number;
  like_count?: number;
  comment_count?: number;
  share_count?: number;
};

export type DayRecommendation = {
  hour: number;
  sampleCount: number;
  averageEngagementRate: number;
  windowStartHour: number;
};

export type HeatmapCell = {
  day: number;
  windowStartHour: number;
  sampleCount: number;
  averageEngagementRate: number | null;
};

export type PostingAnalysis = {
  qualifiedPostCount: number;
  recommendations: Array<{
    day: number;
    morning: DayRecommendation | null;
    evening: DayRecommendation | null;
  }>;
  heatmap: HeatmapCell[];
  hasEnoughData: boolean;
  timezone: string;
};

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const THREE_HOUR_WINDOWS = [0, 3, 6, 9, 12, 15, 18, 21] as const;
const MIN_POSTS_FOR_ANALYSIS = 5;
const MIN_POSTS_PER_WINDOW = 2;

type Observation = {
  day: number;
  hour: number;
  windowStartHour: number;
  engagementRate: number;
};

function localDayAndHour(timestampSeconds: number, timezone: string): { day: number; hour: number } | null {
  const date = new Date(timestampSeconds * 1000);
  if (!Number.isFinite(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "short",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const weekday = parts.find(part => part.type === "weekday")?.value;
    const hour = Number(parts.find(part => part.type === "hour")?.value);
    const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday ?? "");
    return day >= 0 && Number.isInteger(hour) && hour >= 0 && hour <= 23 ? { day, hour } : null;
  } catch {
    return null;
  }
}

function engagementRate(video: PostingHistoryVideo): number | null {
  const counts = [video.view_count, video.like_count, video.comment_count, video.share_count];
  if (counts.some(value => typeof value !== "number" || !Number.isFinite(value) || value < 0)) return null;
  const [views, likes, comments, shares] = counts as number[];
  if (views <= 0) return null;
  return (likes + comments + shares) / views;
}

function aggregate(observations: Observation[]) {
  if (observations.length < MIN_POSTS_PER_WINDOW) return null;
  const averageEngagementRate = observations.reduce((sum, item) => sum + item.engagementRate, 0) / observations.length;
  if (averageEngagementRate <= 0) return null;
  const windowStartHour = observations[0]!.windowStartHour;
  return {
    // Recommend the middle of the observed three-hour window, rounded down.
    hour: (windowStartHour + 1) % 24,
    windowStartHour,
    sampleCount: observations.length,
    averageEngagementRate,
  };
}

/**
 * Analyze the creator's own TikTok video results. This measures historical
 * post engagement, not audience presence or a guaranteed future outcome.
 */
export function analyzePostingHistory(videos: PostingHistoryVideo[], timezone: string): PostingAnalysis {
  const observations: Observation[] = [];
  for (const video of videos) {
    if (typeof video.create_time !== "number" || !Number.isFinite(video.create_time)) continue;
    const rate = engagementRate(video);
    if (rate === null) continue;
    const local = localDayAndHour(video.create_time, timezone);
    if (!local) continue;
    observations.push({
      ...local,
      windowStartHour: Math.floor(local.hour / 3) * 3,
      engagementRate: rate,
    });
  }

  const enough = observations.length >= MIN_POSTS_FOR_ANALYSIS;
  const heatmap: HeatmapCell[] = [];
  const recommendations: PostingAnalysis["recommendations"] = [];

  for (let day = 0; day < 7; day += 1) {
    const dayObservations = observations.filter(item => item.day === day);
    for (const windowStartHour of THREE_HOUR_WINDOWS) {
      const cell = dayObservations.filter(item => item.windowStartHour === windowStartHour);
      heatmap.push({
        day,
        windowStartHour,
        sampleCount: cell.length,
        averageEngagementRate: cell.length
          ? cell.reduce((sum, item) => sum + item.engagementRate, 0) / cell.length
          : null,
      });
    }

    const choosePeriod = (start: number, end: number) => {
      if (!enough) return null;
      const candidates = THREE_HOUR_WINDOWS
        .filter(windowStart => windowStart >= start && windowStart < end)
        .map(windowStart => aggregate(dayObservations.filter(item => item.windowStartHour === windowStart)))
        .filter((value): value is DayRecommendation => value !== null);
      return candidates.sort((a, b) => b.averageEngagementRate - a.averageEngagementRate)[0] ?? null;
    };

    recommendations.push({
      day,
      morning: choosePeriod(6, 12),
      evening: choosePeriod(18, 24),
    });
  }

  return { qualifiedPostCount: observations.length, recommendations, heatmap, hasEnoughData: enough, timezone };
}

export function formatLocalHour(hour: number) {
  return new Intl.DateTimeFormat("en", { hour: "numeric", hour12: true, timeZone: "UTC" })
    .format(new Date(Date.UTC(2020, 0, 1, hour)));
}

export function formatWindow(startHour: number) {
  const endHour = (startHour + 3) % 24;
  return `${formatLocalHour(startHour)}–${formatLocalHour(endHour)}`;
}
