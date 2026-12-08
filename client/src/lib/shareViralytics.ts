export const VIRALYTICS_PRODUCTION_URL = "https://viralytics-tiktok-production.up.railway.app/";
export const VIRALYTICS_INVITATION = "Discover Viralytics – Your TikTok Analytics Platform. Analyze your content, understand your audience, and improve your growth.";

export function getViralyticsShareLinks() {
  const encodedUrl = encodeURIComponent(VIRALYTICS_PRODUCTION_URL);
  const encodedInvitation = encodeURIComponent(`${VIRALYTICS_INVITATION} ${VIRALYTICS_PRODUCTION_URL}`);
  return [
    { name: "WhatsApp", href: `https://wa.me/?text=${encodedInvitation}`, icon: "WA" },
    { name: "Telegram", href: `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(VIRALYTICS_INVITATION)}`, icon: "TG" },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`, icon: "f" },
  ] as const;
}
