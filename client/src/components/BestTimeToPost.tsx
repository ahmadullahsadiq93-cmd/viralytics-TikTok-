import React, { useEffect, useMemo, useState } from "react";
import { Bell, Clock3, Info, Link2, LockKeyhole } from "lucide-react";
import {
  analyzePostingHistory,
  formatLocalHour,
  formatWindow,
  PostingHistoryVideo,
  WEEKDAYS,
} from "../lib/postingRecommendations";

type RecommendationPeriod = "morning" | "evening";
type DataState = "loading" | "error" | "disconnected" | "live" | "empty" | "locked";

function reminderStorageKey(userId: number) {
  return `viralytics.posting-reminders.${userId}`;
}

function readReminderKeys(userId: number) {
  try {
    const value = JSON.parse(localStorage.getItem(reminderStorageKey(userId)) || "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function PostingReminderRunner({ videos, userId, timezone, active }: { videos: PostingHistoryVideo[]; userId?: number; timezone: string; active: boolean }) {
  const analysis = useMemo(() => analyzePostingHistory(videos, timezone), [videos, timezone]);

  useEffect(() => {
    if (!userId || !active) return;
    const checkReminders = () => {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      const now = new Date();
      const day = now.getDay();
      const enabled = new Set(readReminderKeys(userId));
      const recommendation = analysis.recommendations[day];
      if (!recommendation) return;
      for (const period of ["morning", "evening"] as const) {
        const key = `${day}:${period}`;
        const time = recommendation[period];
        if (!enabled.has(key) || !time || now.getHours() !== time.hour || now.getMinutes() !== 0) continue;
        const today = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
        const sentKey = `viralytics.reminder-sent.${userId}.${key}`;
        try {
          if (sessionStorage.getItem(sentKey) === today) continue;
          sessionStorage.setItem(sentKey, today);
          new Notification("Your Viralytics posting reminder", {
            body: `Your own recent TikTok posts performed best around ${formatLocalHour(time.hour)} (${timezone}). This is a historical signal, not a guarantee.`,
            tag: `viralytics-${userId}-${key}-${today}`,
          });
        } catch {
          // Some mobile browsers block notifications unless installed as an app.
        }
      }
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 20_000);
    return () => window.clearInterval(timer);
  }, [active, analysis, timezone, userId]);

  return null;
}

export function BestTimeToPost({
  videos,
  state,
  userId,
}: {
  videos: PostingHistoryVideo[];
  state: DataState;
  userId?: number;
}) {
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", []);
  const analysis = useMemo(() => analyzePostingHistory(videos, timezone), [videos, timezone]);
  const [reminderKeys, setReminderKeys] = useState<string[]>([]);
  const [remindersLoaded, setRemindersLoaded] = useState(false);
  const [reminderMessage, setReminderMessage] = useState("");

  useEffect(() => {
    setRemindersLoaded(false);
    setReminderKeys(userId ? readReminderKeys(userId) : []);
    setRemindersLoaded(true);
  }, [userId]);

  useEffect(() => {
    if (!userId || !remindersLoaded) return;
    try {
      localStorage.setItem(reminderStorageKey(userId), JSON.stringify(reminderKeys));
    } catch {
      setReminderMessage("This browser could not save your reminder preferences.");
    }
  }, [reminderKeys, remindersLoaded, userId]);

  const toggleReminder = async (day: number, period: RecommendationPeriod) => {
    const key = `${day}:${period}`;
    if (reminderKeys.includes(key)) {
      setReminderKeys(current => current.filter(item => item !== key));
      setReminderMessage("Reminder turned off for this time.");
      return;
    }
    if (!("Notification" in window)) {
      setReminderMessage("This browser does not support notifications. Try a supported browser on HTTPS.");
      return;
    }
    let permission = Notification.permission;
    try {
      if (permission === "default") permission = await Notification.requestPermission();
    } catch {
      setReminderMessage("This browser could not request notification permission.");
      return;
    }
    if (permission !== "granted") {
      setReminderMessage("Allow browser notifications to enable this reminder.");
      return;
    }
    setReminderKeys(current => [...current, key]);
    setReminderMessage("Reminder saved on this device. Keep Viralytics open for the notification.");
  };

  const maxRate = Math.max(0, ...analysis.heatmap.map(cell => cell.averageEngagementRate ?? 0));
  const statusMessage = state === "disconnected"
    ? "Connect TikTok to analyze your own published videos."
    : state === "loading"
      ? "Loading your authorized TikTok video history…"
      : state === "error"
      ? "TikTok video history could not be loaded. No sample data is used here."
      : state === "locked"
        ? "TikTok analytics access is currently locked by your account plan."
      : !analysis.qualifiedPostCount
          ? "No eligible TikTok posts with both publish time and engagement counts were returned."
          : analysis.qualifiedPostCount < 5
            ? `Only ${analysis.qualifiedPostCount} eligible post${analysis.qualifiedPostCount === 1 ? "" : "s"} found. At least 5 are needed before Viralytics will suggest a time.`
            : analysis.recommendations.every(day => day.morning && day.evening)
              ? ""
              : !analysis.recommendations.some(day => day.morning || day.evening)
              ? "Five or more posts were found, but none has at least two results in the same local day-and-time window. More history is needed; no specific time is recommended."
              : "Some day/time windows still need more post history. Those cells remain unranked instead of being filled with estimates.";

  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR CREATOR HISTORY</div>
          <h1>Best time <span>to post.</span></h1>
          <p className="heading-sub">Evidence from your own TikTok videos, shown in your device's local time.</p>
        </div>
        <span className="timezone-chip"><Clock3 size={14} /> {timezone}</span>
      </section>

      <section className="panel posting-explainer">
        <div className="posting-explainer-icon"><Info size={18} /></div>
        <div>
          <b>What these recommendations mean</b>
          <p>TikTok's authorized Display API provides your video publish times and post-level interaction counts, but not when your followers are online. This feature compares your own posts' interaction rate (likes + comments + shares divided by views) in three-hour windows. It is a historical signal, not audience-activity data or a promise of future results.</p>
        </div>
      </section>

      <section className="panel posting-heatmap-panel">
        <div className="panel-heading">
          <div><h2>Weekly post-performance heatmap</h2><p>Observed post count and average interaction rate by local day and 3-hour window.</p></div>
          <span className="sample-chip">{analysis.qualifiedPostCount} REAL POSTS</span>
        </div>
        <div className="posting-heatmap-scroll">
          <div className="posting-heatmap" role="table" aria-label={`Weekly post performance in ${timezone}`}>
            <div className="posting-heatmap-head" role="row">
              <span role="columnheader">Day</span>
              {analysis.heatmap.filter((_, index) => index < 8).map(cell => <span key={cell.windowStartHour} role="columnheader">{formatWindow(cell.windowStartHour).split("–")[0]}</span>)}
            </div>
            {WEEKDAYS.map((day, dayIndex) => (
              <div className="posting-heatmap-row" role="row" key={day}>
                <b role="rowheader">{day.slice(0, 3)}</b>
                {analysis.heatmap.filter(cell => cell.day === dayIndex).map(cell => {
                  const ratio = cell.averageEngagementRate === null || maxRate <= 0 ? 0 : cell.averageEngagementRate / maxRate;
                  const backgroundColor = cell.sampleCount ? `rgba(129, 112, 243, ${0.12 + ratio * 0.66})` : "#f5f4f8";
                  const details = cell.sampleCount
                    ? `${cell.sampleCount} post${cell.sampleCount === 1 ? "" : "s"}; ${((cell.averageEngagementRate ?? 0) * 100).toFixed(1)}% average interaction rate`
                    : "No eligible posts in this window";
                  return <span
                    key={cell.windowStartHour}
                    className="posting-heatmap-cell"
                    role="cell"
                    title={`${day}, ${formatWindow(cell.windowStartHour)}: ${details}`}
                    aria-label={`${day}, ${formatWindow(cell.windowStartHour)}: ${details}`}
                    style={{ background: backgroundColor, color: ratio > 0.42 ? "#fff" : "#6e6983" }}
                  >{cell.sampleCount || "·"}</span>;
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="posting-heatmap-legend"><span><i className="heatmap-swatch low" /> Lower observed rate</span><span><i className="heatmap-swatch high" /> Higher observed rate</span><span>Number = eligible posts</span></div>
        {statusMessage && <p className="posting-data-note"><Info size={14} /> {statusMessage}</p>}
      </section>

      <section className="posting-recommendations">
        <div className="ideas-heading"><span className="ideas-spark"><Clock3 size={17} /></span><div><h2>Day-by-day posting windows</h2><p>Morning and evening shown separately when your history has enough posts in that window.</p></div></div>
        <div className="posting-day-grid">
          {analysis.recommendations.map(day => (
            <article className="panel posting-day-card" key={day.day}>
              <h3>{WEEKDAYS[day.day]}</h3>
              {(["morning", "evening"] as const).map(period => {
                const recommendation = day[period];
                const key = `${day.day}:${period}`;
                return <div className="posting-time-row" key={period}>
                  <div><small>{period === "morning" ? "MORNING" : "EVENING"}</small>{recommendation ? <><b>{formatLocalHour(recommendation.hour)}</b><span>{formatWindow(recommendation.windowStartHour)} · {recommendation.sampleCount} posts</span></> : <span className="posting-insufficient">More data needed</span>}</div>
                  {recommendation && <button className={`reminder-toggle ${reminderKeys.includes(key) ? "enabled" : ""}`} onClick={() => void toggleReminder(day.day, period)} aria-label={`${reminderKeys.includes(key) ? "Turn off" : "Set"} ${period} reminder for ${WEEKDAYS[day.day]}`} title={reminderKeys.includes(key) ? "Turn off reminder" : "Set a local reminder"}><Bell size={15} />{reminderKeys.includes(key) ? "On" : "Remind me"}</button>}
                </div>;
              })}
              {(day.morning || day.evening) && <p className="posting-why">Why: highest average interaction rate in this day-and-period window among the observed posts.</p>}
            </article>
          ))}
        </div>
        {reminderMessage && <p className="posting-data-note"><Bell size={14} /> {reminderMessage}</p>}
        <p className="posting-privacy-note"><LockKeyhole size={13} /> Reminder choices are stored on this device under your account ID. Notifications require permission and Viralytics to remain open in this browser; no server push or separate API credential is used.</p>
      </section>
      {state === "disconnected" && <button className="button-primary posting-connect" onClick={() => window.location.assign("/api/tiktok/oauth/start")}><Link2 size={15} /> Connect TikTok</button>}
    </>
  );
}
