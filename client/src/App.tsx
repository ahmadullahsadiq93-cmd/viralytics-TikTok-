import { useEffect, useMemo, useState } from "react";
import { Route, Switch, useLocation } from "wouter";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  CircleX,
  Clock3,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileVideo2,
  Filter,
  Heart,
  Home,
  Info,
  Lightbulb,
  Link2,
  LockKeyhole,
  LogOut,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Play,
  Plus,
  ReceiptText,
  Save,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trash2,
  UserRound,
  Users,
  Video,
  WalletCards,
  Upload,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { startLogin } from "./const";
import { useAuth } from "./_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import { BestTimeToPost, PostingReminderRunner } from "./components/BestTimeToPost";
import ShareViralyticsModal from "./components/ShareViralyticsModal";

type Page =
  | "overview"
  | "videos"
  | "insights"
  | "best-time"
  | "creator"
  | "settings"
  | "pricing"
  | "admin";
const navItems: { id: Page; label: string; icon: typeof Home; path: string }[] =
  [
    { id: "overview", label: "Overview", icon: Home, path: "/" },
    { id: "videos", label: "My videos", icon: Video, path: "/videos" },
    { id: "insights", label: "Insights", icon: BarChart3, path: "/insights" },
    { id: "best-time", label: "Best time to post", icon: Clock3, path: "/best-time" },
    {
      id: "creator",
      label: "Creator profile",
      icon: UserRound,
      path: "/creator",
    },
  ];
const sparkline = [18, 26, 22, 38, 31, 44, 36, 50, 46, 68, 56, 76];
const chartData = [
  { day: "Mon", views: 1800 },
  { day: "Tue", views: 2600 },
  { day: "Wed", views: 2200 },
  { day: "Thu", views: 4100 },
  { day: "Fri", views: 3300 },
  { day: "Sat", views: 5400 },
  { day: "Sun", views: 4900 },
];
const videos = [
  {
    title: "Three things I wish I knew sooner",
    date: "Nov 28, 2026",
    views: "128.4K",
    likes: "18.2K",
    comments: "642",
    duration: "0:24",
    color: "peach",
    icon: "✳",
  },
  {
    title: "A little reminder for your next chapter",
    date: "Nov 25, 2026",
    views: "84.6K",
    likes: "11.8K",
    comments: "391",
    duration: "0:18",
    color: "violet",
    icon: "✦",
  },
  {
    title: "Come with me — a day in Kabul",
    date: "Nov 22, 2026",
    views: "62.1K",
    likes: "7.4K",
    comments: "218",
    duration: "0:41",
    color: "sage",
    icon: "◉",
  },
  {
    title: "The easiest way to start again",
    date: "Nov 19, 2026",
    views: "41.8K",
    likes: "5.1K",
    comments: "174",
    duration: "0:29",
    color: "blue",
    icon: "〰",
  },
];
const metrics = [
  {
    label: "Video views",
    value: "316.9K",
    change: "+18.6%",
    up: true,
    icon: Eye,
    color: "lavender",
    values: [18, 26, 22, 35, 28, 49, 45, 56, 43, 72, 61, 76],
  },
  {
    label: "Likes",
    value: "42.5K",
    change: "+12.4%",
    up: true,
    icon: Heart,
    color: "rose",
    values: [20, 24, 33, 27, 42, 36, 51, 45, 60, 54, 71, 76],
  },
  {
    label: "Comments",
    value: "1,425",
    change: "+8.2%",
    up: true,
    icon: MessageCircle,
    color: "mint",
    values: [35, 29, 39, 32, 44, 41, 52, 49, 55, 60, 58, 73],
  },
  {
    label: "Followers",
    value: "—",
    change: "Connect account",
    up: false,
    icon: Users,
    color: "yellow",
    values: [18, 19, 22, 21, 25, 23, 26, 27, 25, 29, 30, 32],
  },
];
type TikTokProfile = {
  open_id?: string;
  union_id?: string;
  display_name?: string;
  avatar_url?: string;
  bio_description?: string;
  profile_deep_link?: string;
  is_verified?: boolean;
  follower_count?: number;
  following_count?: number;
  likes_count?: number;
  video_count?: number;
};
type TikTokVideo = {
  id?: string;
  create_time?: number;
  view_count?: number;
  like_count?: number;
  comment_count?: number;
  share_count?: number;
  title?: string;
  video_description?: string;
  duration?: number;
  cover_image_url?: string;
  share_url?: string;
  embed_link?: string;
};
type LiveDataState = "loading" | "error" | "disconnected" | "locked" | "empty" | "live";

function MiniChart({
  values,
  color = "#7b6cf6",
}: {
  values: number[];
  color?: string;
}) {
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 80},${34 - v * 0.34}`)
    .join(" ");
  return (
    <svg viewBox="0 0 80 36" className="mini-chart" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function formatCsv(liveVideos: TikTokVideo[], connected: boolean) {
  if (!connected) {
    window.alert("Connect TikTok before exporting your authorized video list.");
    return;
  }
  const rows = [
    ["Video ID", "Title", "Description", "Duration (seconds)", "Cover URL", "Share URL", "Embed URL", "Data source"],
    ...liveVideos.map(video => [
      video.id || "",
      video.title || "",
      video.video_description || "",
      typeof video.duration === "number" ? String(video.duration) : "",
      video.cover_image_url || "",
      video.share_url || "",
      video.embed_link || "",
      "Authorized TikTok Display API data",
    ]),
  ];
  const blob = new Blob(
    [
      rows
        .map(r => r.map(x => `"${x.replaceAll('"', '""')}"`).join(","))
        .join("\n"),
    ],
    { type: "text/csv" }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tiktok-authorized-videos.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function formatMetricValue(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function sumVideoMetric(videos: TikTokVideo[], key: "view_count" | "like_count" | "comment_count") {
  return videos.reduce((total, video) => total + (typeof video[key] === "number" ? video[key]! : 0), 0);
}

function App() {
  const [location, navigate] = useLocation();
  const auth = useAuth();
  const utils = trpc.useUtils();
  const [range, setRange] = useState("Last 7 days");
  const rangeDays: 7 | 30 | 90 = range === "Last 30 days" ? 30 : range === "Last 90 days" ? 90 : 7;
  const subscription = trpc.subscription.me.useQuery(undefined, { enabled: auth.isAuthenticated, retry: false });
  const tiktokStatus = trpc.tiktok.status.useQuery(undefined, { enabled: auth.isAuthenticated, retry: false });
  const canLoadLiveAnalytics = auth.isAuthenticated && tiktokStatus.data?.connected === true && subscription.data?.analyticsEnabled === true;
  const liveProfile = trpc.analytics.profile.useQuery(undefined, { enabled: canLoadLiveAnalytics, retry: false });
  const liveVideos = trpc.analytics.videos.useQuery({ days: rangeDays }, { enabled: canLoadLiveAnalytics, retry: false });
  const postingVideos = (liveVideos.data?.videos ?? []) as TikTokVideo[];
  const tiktokConnected = tiktokStatus.data?.connected === true;
  const liveMetricValues = useMemo(() => ({
    views: formatMetricValue(sumVideoMetric(postingVideos, "view_count")),
    likes: formatMetricValue(sumVideoMetric(postingVideos, "like_count")),
    comments: formatMetricValue(sumVideoMetric(postingVideos, "comment_count")),
    followers: formatMetricValue(typeof (liveProfile.data as TikTokProfile | undefined)?.follower_count === "number" ? (liveProfile.data as TikTokProfile).follower_count! : 0),
  }), [liveProfile.data, postingVideos]);
  const localTimezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", []);
  const liveVideosState: LiveDataState = !auth.isAuthenticated || tiktokStatus.isSuccess && !tiktokStatus.data?.connected
    ? "disconnected"
    : tiktokStatus.isLoading || subscription.isLoading
      ? "loading"
      : tiktokStatus.isError || subscription.isError
        ? "error"
        : subscription.data?.analyticsEnabled !== true
          ? "locked"
          : liveVideos.isLoading
            ? "loading"
            : liveVideos.isError
              ? "error"
              : (liveVideos.data?.videos?.length ?? 0) === 0
                ? "empty"
                : "live";
  const liveProfileState: LiveDataState = !auth.isAuthenticated || tiktokStatus.isSuccess && !tiktokStatus.data?.connected
    ? "disconnected"
    : tiktokStatus.isLoading || subscription.isLoading
      ? "loading"
      : tiktokStatus.isError || subscription.isError
        ? "error"
        : subscription.data?.analyticsEnabled !== true
          ? "locked"
          : liveProfile.isLoading
            ? "loading"
            : liveProfile.isError
              ? "error"
              : "live";
  const [connectOpen, setConnectOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    if (!auth.isAuthenticated || new URLSearchParams(window.location.search).get("tiktok") !== "connected") return;
    void Promise.all([
      utils.tiktok.status.invalidate(),
      utils.analytics.profile.invalidate(),
      utils.analytics.videos.invalidate(),
    ]).then(() => window.history.replaceState({}, document.title, window.location.pathname));
  }, [auth.isAuthenticated, utils]);
  const page: Page =
    navItems.find(n => n.path === location)?.id ??
    (location === "/settings"
      ? "settings"
      : location === "/pricing"
        ? "pricing"
        : location === "/admin"
        ? "admin"
        : "overview");
  const foundVideos = useMemo(
    () =>
      videos.filter(v => v.title.toLowerCase().includes(search.toLowerCase())),
    [search]
  );
  const go = (path: string) => {
    navigate(path);
    setMobileNav(false);
  };
  const signin = () => {
    if (auth.isAuthenticated) {
      void auth.logout();
      return;
    }
    try {
      startLogin();
    } catch {
      setConnectOpen(true);
    }
  };

  useEffect(() => {
    if (auth.loading) return;
    if (!auth.isAuthenticated && location !== "/login") {
      navigate("/login", { replace: true });
    } else if (auth.isAuthenticated && location === "/login") {
      navigate("/", { replace: true });
    }
  }, [auth.isAuthenticated, auth.loading, location, navigate]);

  if (auth.loading) {
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f8f7fc", color: "#68657a", fontFamily: "inherit" }}>
        <p>Checking your sign-in…</p>
      </main>
    );
  }

  if (!auth.isAuthenticated) {
    const loginFailed = new URLSearchParams(window.location.search).get("error") === "google_login_failed";
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "linear-gradient(145deg, #f8f7fc, #f1efff)", fontFamily: "inherit" }}>
        <section style={{ width: "100%", maxWidth: 420, padding: 32, borderRadius: 24, background: "#fff", boxShadow: "0 16px 50px rgba(42, 34, 83, .12)", textAlign: "center" }}>
          <img src="/tiktok-viral-analyzer-icon.png" alt="" style={{ width: 56, height: 56, margin: "0 auto 18px", borderRadius: 16 }} />
          <h1 style={{ margin: 0, color: "#24212f", fontSize: 28, fontWeight: 750 }}>Welcome to Viralytics</h1>
          <p style={{ margin: "12px 0 24px", color: "#777487", lineHeight: 1.6 }}>
            Sign in with Google to create your account and open your private workspace. Your name and email will be added to your profile automatically.
          </p>
          {loginFailed && <p role="alert" style={{ color: "#b42318", marginBottom: 16 }}>Sign-in did not finish. Please try again, or contact the site administrator.</p>}
          <button onClick={signin} style={{ width: "100%", minHeight: 48, border: 0, borderRadius: 12, background: "#7563e8", color: "white", fontSize: 16, fontWeight: 650, cursor: "pointer" }}>
            Continue with Google
          </button>
          <p style={{ margin: "18px 0 0", color: "#9693a2", fontSize: 12 }}>New here? Your account is created after Google confirms your sign-in.</p>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div
          className="brand"
          onClick={() => go("/")}
          role="button"
          tabIndex={0}
        >
          <img
            className="brand-mark"
            src="/tiktok-viral-analyzer-icon.png"
            alt=""
          />
          <span className="brand-name">
            viral<span>ytics</span>
          </span>
        </div>
        <div className="workspace-pill">
          <span className="workspace-avatar">A</span>
          <span>
            <b>Creator workspace</b>
            <small>Free workspace</small>
          </span>
          <ChevronDown size={15} />
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav">
          {navItems.map(({ id, label, icon: Icon, path }) => (
            <button
              key={id}
              className={`nav-link ${page === id ? "active" : ""}`}
              onClick={() => go(path)}
            >
              <Icon size={18} />
              <span>{label}</span>
              {id === "videos" && <span className="nav-count">{tiktokConnected ? postingVideos.length : 0}</span>}
            </button>
          ))}
        </nav>
        <button className={`nav-link ${page === "pricing" ? "active" : ""}`} onClick={() => go("/pricing")}>
          <Sparkles size={18} /><span>Plans & pricing</span>
        </button>
        <button className="nav-link" onClick={() => { setShareOpen(true); setMobileNav(false); }}>
          <Share2 size={18} /><span>Share Viralytics</span>
        </button>
        <div className="nav-caption nav-caption-spaced">PREFERENCES</div>
        <nav className="side-nav">
          <button
            className={`nav-link ${page === "settings" ? "active" : ""}`}
            onClick={() => go("/settings")}
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>
          {auth.user?.role === "admin" && (
            <button
              className={`nav-link ${page === "admin" ? "active" : ""}`}
              onClick={() => go("/admin")}
            >
              <ShieldCheck size={18} />
              <span>Admin Panel</span>
            </button>
          )}
        </nav>
        <div className="sidebar-grow" />
        <div className="sidebar-tip">
          <div className="tip-icon">
            <Lightbulb size={17} />
          </div>
          <b>Make every post count</b>
          <p>Bring your TikTok data together and spot what resonates.</p>
          {!tiktokConnected && <button onClick={() => setConnectOpen(true)}>
            Connect your account <ArrowRight size={14} />
          </button>}
        </div>
        <button className="sidebar-help" onClick={() => setConnectOpen(true)}>
          <CircleHelp size={17} /> Help & setup guide
        </button>
        <button className="user-row" onClick={signin}>
          <span className="user-avatar">
            {auth.isAuthenticated
              ? (auth.user?.name || auth.user?.email || "U")
                  .slice(0, 2)
                  .toUpperCase()
              : "AS"}
          </span>
          <span className="user-text">
            <b>
              {auth.isAuthenticated
                ? auth.user?.name || auth.user?.email || "Creator account"
                : "Guest creator"}
            </b>
            <small>
              {auth.isAuthenticated ? "Sign out" : "Sign in to continue"}
            </small>
          </span>
          <MoreHorizontal size={18} />
        </button>
      </aside>
      {mobileNav && (
        <button
          className="mobile-scrim"
          onClick={() => setMobileNav(false)}
          aria-label="Close menu"
        />
      )}
      <main className="main-area">
        <header className="topbar">
          <button
            className="mobile-menu icon-btn"
            onClick={() => setMobileNav(true)}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumbs">
            <span>Workspace</span>
            <span className="crumb-slash">/</span>
            <b>
              {navItems.find(n => n.id === page)?.label ??
                (page === "admin" ? "Admin Panel" : page === "pricing" ? "Plans & pricing" : "Settings")}
            </b>
          </div>
          <div className="topbar-right">
            <label className="top-search">
              <Search size={16} />
              <input
                aria-label="Search videos"
                placeholder="Search videos…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <kbd>⌘ K</kbd>
            </label>
            <button
              className="icon-btn notification"
              aria-label="Notifications"
            >
              <Bell size={18} />
              <i />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="avatar-button" aria-label="Open profile menu">
                  {(auth.user?.name || auth.user?.email || "U").slice(0, 2).toUpperCase()}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="profile-dropdown">
                <DropdownMenuLabel>
                  <div>{auth.user?.name || "Creator account"}</div>
                  <small>{auth.user?.email || ""}</small>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void auth.logout()}>
                  <LogOut size={15} /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <div className="content-wrap">
          {!tiktokConnected && <div className="demo-notice">
            <Info size={15} />
            <span>
              <b>Preview workspace</b> — figures shown are illustrative, not
              live TikTok account data.
            </span>
            <button onClick={() => setConnectOpen(true)}>
              Connect TikTok <ArrowRight size={14} />
            </button>
          </div>}
          {auth.isAuthenticated && subscription.isSuccess && !subscription.data.analyticsEnabled && ["overview", "videos", "insights", "best-time"].includes(page) ? (
            <TrialExpiredPage onUpgrade={() => go("/pricing")} />
          ) : <>
          {page === "overview" && (
            <Overview
              onConnect={() => setConnectOpen(true)}
              onShare={() => setShareOpen(true)}
              onNavigate={go}
              onExport={() => formatCsv((liveVideos.data?.videos ?? []) as TikTokVideo[], tiktokStatus.data?.connected === true)}
              onRange={setRange}
              range={range}
              foundVideos={foundVideos}
              liveProfile={liveProfile.data as TikTokProfile | null | undefined}
              liveVideos={(liveVideos.data?.videos ?? []) as TikTokVideo[]}
              tiktokConnected={tiktokConnected}
              liveMetricValues={liveMetricValues}
              liveVideosState={liveVideosState}
              liveProfileState={liveProfileState}
            />
          )}
          {page === "videos" && (
            <VideosPage
              foundVideos={foundVideos}
              onExport={() => formatCsv((liveVideos.data?.videos ?? []) as TikTokVideo[], tiktokStatus.data?.connected === true)}
              onConnect={() => setConnectOpen(true)}
              tiktokConnected={tiktokConnected}
              search={search}
              setSearch={setSearch}
              liveVideos={(liveVideos.data?.videos ?? []) as TikTokVideo[]}
              liveVideosState={liveVideosState}
            />
          )}
          {page === "insights" && (
            <InsightsPage
              range={range}
              setRange={setRange}
              onConnect={() => setConnectOpen(true)}
              tiktokConnected={tiktokConnected}
              onBestTime={() => go("/best-time")}
            />
          )}
          {page === "best-time" && <BestTimeToPost videos={postingVideos} state={liveVideosState} userId={auth.user?.id} />}
          {page === "creator" && (
            <CreatorPage onConnect={() => setConnectOpen(true)} tiktokConnected={tiktokConnected} liveProfile={liveProfile.data as TikTokProfile | null | undefined} liveProfileState={liveProfileState} />
          )}
          {page === "settings" && (
            <SettingsPage
              onConnect={() => setConnectOpen(true)}
              onSignOut={signin}
              user={auth.user}
              isAuthenticated={auth.isAuthenticated}
              isAdmin={auth.user?.role === "admin"}
              onOpenAdmin={() => go("/admin")}
            />
          )}
          {page === "pricing" && <PricingPage isAuthenticated={auth.isAuthenticated} onSignin={signin} />}
          {page === "admin" && auth.user?.role === "admin" && <AdminPage adminEmail={auth.user?.email} />}
          {page === "admin" && auth.user?.role !== "admin" && <AdminAccessDenied onSignin={signin} />}
          </>}
          <footer className="footer">
            <span>
              © 2026 Viralytics <span className="footer-dot">·</span> Built for
              creators, with care.
            </span>
            <span>
              <a
                href="https://developers.tiktok.com/"
                target="_blank"
                rel="noreferrer"
              >
                TikTok developer docs <ExternalLink size={12} />
              </a>
              <a
                href="https://www.tiktok.com/@afghan_1111111111"
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src="/tiktok-mark.png"
                  alt=""
                  className="footer-tiktok-mark"
                />{" "}
                TikTok <ExternalLink size={12} />
              </a>
            </span>
          </footer>
        </div>
      </main>
      {connectOpen && (
        <ConnectModal onClose={() => setConnectOpen(false)} onSignin={signin} />
      )}
      <PostingReminderRunner videos={postingVideos} userId={auth.user?.id} timezone={localTimezone} active={canLoadLiveAnalytics} />
      {shareOpen && <ShareViralyticsModal onClose={() => setShareOpen(false)} />}
    </div>
  );
}

function TikTokDataState({ state, kind, onConnect }: { state: LiveDataState; kind: "profile" | "videos"; onConnect: () => void }) {
  if (state === "live") return null;
  const messages: Record<Exclude<LiveDataState, "live">, { title: string; body: string; action?: string }> = {
    loading: { title: `Loading TikTok ${kind}…`, body: "Fetching data from your authorized TikTok connection." },
    error: { title: `Unable to load TikTok ${kind}`, body: "The authorized TikTok request failed. No preview data is shown in its place.", action: "Review connection" },
    disconnected: { title: "TikTok is not connected", body: "Connect TikTok to load your authorized account data. Preview data is kept separate from this state.", action: "Connect TikTok" },
    locked: { title: "TikTok analytics are locked", body: "An active trial or subscription is required to request protected TikTok data." },
    empty: { title: "No TikTok videos found", body: "Your authorized TikTok account returned zero videos. No sample videos are shown as real data." },
  };
  const message = messages[state];
  return (
    <div className={`tiktok-data-state ${state}`}>
      {state === "loading" ? <Activity size={18} /> : state === "error" ? <CircleX size={18} /> : state === "empty" ? <FileVideo2 size={18} /> : <Link2 size={18} />}
      <div><b>{message.title}</b><span>{message.body}</span></div>
      {message.action && <button className="text-button" onClick={onConnect}>{message.action} <ArrowRight size={14} /></button>}
    </div>
  );
}

function Overview({
  onConnect,
  onShare,
  onNavigate,
  onExport,
  range,
  onRange,
  foundVideos,
  liveProfile,
  liveVideos,
  tiktokConnected,
  liveMetricValues,
  liveVideosState,
  liveProfileState,
}: {
  onConnect: () => void;
  onShare: () => void;
  onNavigate: (path: string) => void;
  onExport: () => void;
  range: string;
  onRange: (value: string) => void;
  foundVideos: typeof videos;
  liveProfile?: TikTokProfile | null;
  liveVideos: TikTokVideo[];
  tiktokConnected: boolean;
  liveMetricValues: { views: string; likes: string; comments: string; followers: string };
  liveVideosState: LiveDataState;
  liveProfileState: LiveDataState;
}) {
  const overviewChartData = tiktokConnected
    ? [...liveVideos]
        .sort((a, b) => (a.create_time ?? 0) - (b.create_time ?? 0))
        .map(video => ({
          day: video.create_time ? new Date(video.create_time * 1000).toLocaleDateString("en-US", { weekday: "short" }) : "—",
          views: typeof video.view_count === "number" && video.view_count > 0 ? video.view_count : 0,
        }))
    : chartData;
  const totalChartViews = overviewChartData.reduce((total, point) => total + point.views, 0);

  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> YOUR CREATOR SNAPSHOT
          </div>
          <h1>
            Good things are <span>growing.</span>
          </h1>
          <p className="heading-sub">
            A clear view of your content, your momentum, and what to try next.
          </p>
        </div>
        <div className="heading-actions">
          <select
            className="select-control"
            aria-label="Date range"
            value={range}
            onChange={e => onRange(e.target.value)}
          >
            <option>Last 7 days</option>
            <option>Last 30 days</option>
            <option>Last 90 days</option>
          </select>
          <button className="button-outline" onClick={onShare}><Share2 size={15} /> Share Viralytics</button>
          {!tiktokConnected && <button className="button-primary" onClick={onConnect}>
            <Link2 size={16} /> Connect TikTok
          </button>}
        </div>
      </section>
      <section className="metric-grid">
        {metrics.map((m, i) => (
          <article className="metric-card" key={m.label}>
            <div className="metric-top">
              <span className={`metric-icon ${m.color}`}>
                <m.icon size={17} />
              </span>
              <button
                className="dots-btn"
                aria-label={`More ${m.label} options`}
              >
                <MoreHorizontal size={18} />
              </button>
            </div>
            <div className="metric-label">{m.label} {!tiktokConnected && <span className="sample-chip">SAMPLE</span>}</div>
            <div className="metric-value-row">
              <strong>{tiktokConnected ? [liveMetricValues.views, liveMetricValues.likes, liveMetricValues.comments, liveMetricValues.followers][i] : m.value}</strong>
              {!tiktokConnected && <MiniChart
                values={m.values}
                color={i === 1 ? "#ef8e9d" : i === 2 ? "#4ebf9e" : "#7b6cf6"}
              />}
            </div>
            <div className="metric-foot">
              {tiktokConnected ? (
                <span className="muted-link">Authorized TikTok data</span>
              ) : m.up ? (
                <span className="positive">
                  <ArrowUpRight size={14} />
                  {m.change}
                </span>
              ) : (
                <span className="muted-link" onClick={onConnect}>
                  {m.change}
                </span>
              )}
              <span>vs previous period</span>
            </div>
          </article>
        ))}
      </section>
      <section className="insight-banner">
        <div className="insight-flower">
          <Sparkles size={20} />
        </div>
        <div className="insight-copy">
          <span className="insight-kicker">A LITTLE MOMENTUM</span>
          <b>Your latest videos found an audience.</b>
          <p>
            Keep leaning into personal stories — they're a useful format to
            explore in your next post.
          </p>
        </div>
        <button onClick={() => onNavigate("/insights")}>
          Explore insights <ArrowRight size={15} />
        </button>
        <span className="banner-confetti confetti-one">✳</span>
        <span className="banner-confetti confetti-two">✦</span>
      </section>
      <section className="overview-columns">
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Views over time</h2>
              <p>A day-by-day snapshot of your recent reach</p>
            </div>
            <button
              className="more-action"
              onClick={() => onNavigate("/insights")}
            >
              Details <ArrowRight size={14} />
            </button>
          </div>
          <div className="chart-legend">
            <span className="legend-swatch" />
            Video views {!tiktokConnected && <span className="sample-chip">SAMPLE</span>}
          </div>
          <div className="main-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={overviewChartData}
                margin={{ top: 10, right: 8, left: -14, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8272f6" stopOpacity={0.19} />
                    <stop
                      offset="100%"
                      stopColor="#8272f6"
                      stopOpacity={0.01}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#f0eff5"
                  strokeDasharray="4 5"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#a4a2af", fontSize: 11 }}
                  dy={9}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#a4a2af", fontSize: 11 }}
                  tickFormatter={v => `${v / 1000}k`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #efedf3",
                    fontSize: 12,
                  }}
                  formatter={(value: number) => [
                    `${value.toLocaleString()} views`,
                    tiktokConnected ? "TikTok views" : "Sample views",
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="views"
                  stroke="#8170f3"
                  strokeWidth={2.7}
                  fill="url(#viewsFill)"
                  activeDot={{
                    r: 5,
                    fill: "#8170f3",
                    stroke: "white",
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-bottom">
            <span>Nov 30 — Dec 6</span>
            <span className="chart-total">
              <b>{tiktokConnected ? formatMetricValue(totalChartViews) : "24.3K"}</b> {tiktokConnected ? "TikTok views" : "sample views"}
            </span>
          </div>
        </article>
        <article className="panel audience-panel">
          <div className="panel-heading">
            <div>
              <h2>Audience snapshot</h2>
              <p>Coming into focus</p>
            </div>
            {!tiktokConnected && <span className="mini-status">
              <span /> SAMPLE
            </span>}
          </div>
            <div className="audience-empty">
            <div className="audience-illustration">
              <div className="circle-pale">
                <Users size={26} />
              </div>
              <div className="orbit orbit-a" />
              <div className="orbit orbit-b" />
              <span className="orbit-dot dot-a" />
              <span className="orbit-dot dot-b" />
              <span className="orbit-dot dot-c" />
            </div>
              {liveProfileState === "live" ? <>
                <b>{liveProfile?.display_name ? `${liveProfile.display_name}'s TikTok profile` : "TikTok profile connected"}</b>
                <p>Profile data is live from your authorized TikTok account. Audience statistics are not requested by the current approved scope.</p>
              </> : <TikTokDataState state={liveProfileState} kind="profile" onConnect={onConnect} />}
          </div>
        </article>
      </section>
      <section className="panel videos-panel">
        <div className="panel-heading">
          <div>
            <h2>Recent videos</h2>
            <p>Your latest content in one place</p>
          </div>
          <div className="panel-actions">
            <button className="button-outline" onClick={onExport}>
              <Download size={15} /> Export
            </button>
            <button
              className="more-action"
              onClick={() => onNavigate("/videos")}
            >
              All videos <ArrowRight size={14} />
            </button>
          </div>
        </div>
        {liveVideosState === "live" ? <LiveVideoTable list={liveVideos.slice(0, 3)} /> : <>
          <TikTokDataState state={liveVideosState} kind="videos" onConnect={onConnect} />
          {liveVideosState === "disconnected" && <div className="preview-only-block"><span className="sample-chip">PREVIEW ONLY</span><VideoTable list={foundVideos.slice(0, 3)} /></div>}
        </>}
        <div className="table-demo-note">
          <Info size={13} /> {liveVideosState === "live" ? "Authorized TikTok videos. TikTok Display API does not provide the dashboard engagement metrics requested by this preview." : "Only rows marked PREVIEW ONLY are illustrative and are never exported as account data."}
        </div>
      </section>
    </>
  );
}
function VideoTable({ list }: { list: typeof videos }) {
  return (
    <div className="table-scroll">
      <table className="video-table">
        <thead>
          <tr>
            <th>VIDEO</th>
            <th>DATE</th>
            <th>
              <Eye size={13} /> VIEWS
            </th>
            <th>
              <Heart size={13} /> LIKES
            </th>
            <th>
              <MessageCircle size={13} /> COMMENTS
            </th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.map((v, i) => (
            <tr key={v.title}>
              <td>
                <div className="video-title-cell">
                  <div className={`video-thumb ${v.color}`}>
                    <span>{v.icon}</span>
                    <i>
                      <Play size={10} fill="currentColor" />
                    </i>
                    <small>{v.duration}</small>
                  </div>
                  <div className="video-name">
                    <b>{v.title}</b>
                    <span>Video {String(i + 1).padStart(2, "0")}</span>
                  </div>
                </div>
              </td>
              <td className="date-cell">{v.date}</td>
              <td className="table-num">{v.views}</td>
              <td className="table-num">{v.likes}</td>
              <td className="table-num">{v.comments}</td>
              <td>
                <button className="dots-btn" aria-label="Video options">
                  <MoreHorizontal size={17} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {list.length === 0 && (
        <div className="no-results">
          No videos match your search yet. Try another search.
        </div>
      )}
    </div>
  );
}
function LiveVideoTable({ list }: { list: TikTokVideo[] }) {
  return (
    <div className="table-scroll">
      <table className="video-table">
        <thead><tr><th>VIDEO</th><th>DURATION</th><th>STATUS</th><th /></tr></thead>
        <tbody>{list.map(video => (
          <tr key={video.id}>
            <td><div className="video-title-cell">
              <div className="video-thumb blue">{video.cover_image_url ? <img src={video.cover_image_url} alt="" /> : <span>TT</span>}</div>
              <div className="video-name"><b>{video.title || video.video_description || "Untitled TikTok video"}</b><span>Authorized TikTok video</span></div>
            </div></td>
            <td className="date-cell">{typeof video.duration === "number" ? `${video.duration}s` : "Not provided"}</td>
            <td><span className="sample-chip">LIVE DATA</span></td>
            <td>{(video.share_url || video.embed_link) && <a className="more-action" href={video.share_url || video.embed_link} target="_blank" rel="noreferrer">Open <ExternalLink size={13} /></a>}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
function VideosPage({
  foundVideos,
  onExport,
  onConnect,
  tiktokConnected,
  search,
  setSearch,
  liveVideos,
  liveVideosState,
}: {
  foundVideos: typeof videos;
  onExport: () => void;
  onConnect: () => void;
  tiktokConnected: boolean;
  search: string;
  setSearch: (v: string) => void;
  liveVideos: TikTokVideo[];
  liveVideosState: LiveDataState;
}) {
  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> YOUR CONTENT LIBRARY
          </div>
          <h1>
            Every video, <span>in view.</span>
          </h1>
          <p className="heading-sub">
            Review your posts and see which formats are sparking conversation.
          </p>
        </div>
        <div className="heading-actions">
          <button className="button-outline" onClick={onExport}>
            <Download size={15} /> Export CSV
          </button>
          {!tiktokConnected && <button className="button-primary" onClick={onConnect}>
            <Link2 size={16} /> Connect TikTok
          </button>}
        </div>
      </section>
      <div className="page-kpi-strip">
        <span>
          <FileVideo2 size={16} /> <b>{liveVideosState === "live" || liveVideosState === "empty" ? liveVideos.length : 4}</b> {liveVideosState === "live" ? "authorized videos" : liveVideosState === "empty" ? "authorized videos (none)" : "preview videos"}
        </span>
        <span>
          <Eye size={16} /> <b>{liveVideosState === "live" || liveVideosState === "empty" ? "Not provided" : "316.9K"}</b> {liveVideosState === "live" || liveVideosState === "empty" ? "views unavailable" : "sample views"}
        </span>
        <span>
          <Heart size={16} /> <b>{liveVideosState === "live" || liveVideosState === "empty" ? "Not provided" : "42.5K"}</b> {liveVideosState === "live" || liveVideosState === "empty" ? "likes unavailable" : "sample likes"}
        </span>
          <span className="sample-chip">{liveVideosState === "live" ? "LIVE VIDEO DATA" : liveVideosState === "empty" ? "LIVE EMPTY" : "ILLUSTRATIVE"}</span>
      </div>
      <section className="panel videos-panel full-videos">
        <div className="panel-heading">
          <div>
            <h2>Recent videos</h2>
            <p>{liveVideosState === "live" ? "Authorized TikTok video metadata. Engagement metrics are not provided by the current Display API scope." : liveVideosState === "empty" ? "Your authorized TikTok account returned zero videos." : "Metrics included in this preview are not live account data."}</p>
          </div>
          <div className="panel-actions">
            <label className="table-search">
              <Search size={15} />
              <input
                placeholder="Filter videos…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </label>
            <button className="button-outline" onClick={() => setSearch("")}>
              <Filter size={14} /> Clear
            </button>
          </div>
        </div>
        {liveVideosState === "live" ? <LiveVideoTable list={liveVideos} /> : <>
          <TikTokDataState state={liveVideosState} kind="videos" onConnect={onConnect} />
          {liveVideosState === "disconnected" && <div className="preview-only-block"><span className="sample-chip">PREVIEW ONLY</span><VideoTable list={foundVideos} /></div>}
        </>}
        <div className="table-demo-note">
          <Info size={13} /> {liveVideosState === "live" ? "TikTok only shares data included in approved scopes; unavailable metrics are intentionally not estimated." : "Only rows marked PREVIEW ONLY are illustrative and are never exported as account data."}
        </div>
      </section>
      {!tiktokConnected && <section className="soft-callout">
        <span className="callout-icon">
          <LockKeyhole size={17} />
        </span>
        <div>
          <b>Your TikTok password stays yours.</b>
          <p>
            Account connections happen on TikTok's official authorization page.
            We never ask for or store your TikTok password.
          </p>
        </div>
        <button onClick={onConnect}>
          Connection setup <ArrowRight size={14} />
        </button>
      </section>}
    </>
  );
}
function InsightsPage({
  range,
  setRange,
  onConnect,
  tiktokConnected,
  onBestTime,
}: {
  range: string;
  setRange: (v: string) => void;
  onConnect: () => void;
  tiktokConnected: boolean;
  onBestTime: () => void;
}) {
  const prompts = [
    "Try an opening line that starts with the result.",
    "Personal stories drew more conversation in this sample.",
    "Compare one short edit with your usual pacing.",
  ];
  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> PATTERNS, NOT PROMISES
          </div>
          <h1>
            Find your next <span>good idea.</span>
          </h1>
          <p className="heading-sub">
            Small, grounded signals from your content — a starting point, not a
            crystal ball.
          </p>
        </div>
        <div className="heading-actions">
          <select
            className="select-control"
            value={range}
            onChange={e => setRange(e.target.value)}
          >
            <option>Last 7 days</option>
            <option>Last 30 days</option>
            <option>Last 90 days</option>
          </select>
          <button className="button-outline" onClick={onBestTime}><Clock3 size={15} /> Best time to post</button>
          {!tiktokConnected && <button className="button-primary" onClick={onConnect}>
            <Link2 size={16} /> Connect TikTok
          </button>}
        </div>
      </section>
      <section className="insight-stat-row">
        <div className="insight-stat">
          <span className="metric-icon lavender">
            <TrendingUp size={18} />
          </span>
          <small>TOP SAMPLE POST</small>
          <b>Personal story</b>
          <p>42% of sample views</p>
        </div>
        <div className="insight-stat">
          <span className="metric-icon mint">
            <MessageCircle size={18} />
          </span>
          <small>CONVERSATION</small>
          <b>1,425</b>
          <p>sample comments</p>
        </div>
        <div className="insight-stat">
          <span className="metric-icon yellow">
            <Clock3 size={18} />
          </span>
          <small>BEST POSTING TIME</small>
          <b>History-based</b>
          <p>Not audience-active time data.</p>
        </div>
      </section>
      <section className="panel chart-panel insights-chart">
        <div className="panel-heading">
          <div>
            <h2>Recent view patterns</h2>
            <p>Illustrative data for interface preview only</p>
          </div>
          <span className="sample-chip">SAMPLE DATA</span>
        </div>
        <div className="chart-legend">
          <span className="legend-swatch" />
          Video views
        </div>
        <div className="main-chart large-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -10, bottom: 0 }}
            >
              <defs>
                <linearGradient id="insightFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8272f6" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#8272f6" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="#f0eff5"
                strokeDasharray="4 5"
                vertical={false}
              />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#a4a2af", fontSize: 12 }}
                dy={10}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#a4a2af", fontSize: 12 }}
                tickFormatter={v => `${v / 1000}k`}
              />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="views"
                stroke="#8170f3"
                strokeWidth={2.7}
                fill="url(#insightFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="ideas-section">
        <div className="ideas-heading">
          <span className="ideas-spark">
            <Sparkles size={17} />
          </span>
          <div>
            <h2>Thought starters</h2>
            <p>Gentle experiments you can adapt to your own voice.</p>
          </div>
        </div>
        <div className="ideas-grid">
          {prompts.map((p, i) => (
            <article className="idea-card" key={p}>
              <span className={`idea-number idea-${i}`}>0{i + 1}</span>
              <p>{p}</p>
              <ArrowUpRight size={17} />
            </article>
          ))}
        </div>
        <p className="disclaimer">
          <Info size={14} /> These observations use illustrative data, not a
          connected TikTok account. TikTok Display API does not guarantee
          audience-active hours or a best time to post.
        </p>
      </section>
    </>
  );
}
function CreatorPage({ onConnect, tiktokConnected, liveProfile, liveProfileState }: { onConnect: () => void; tiktokConnected: boolean; liveProfile?: TikTokProfile | null; liveProfileState: LiveDataState }) {
  const connectedProfile = liveProfileState === "live" && !!liveProfile;
  const statValue = (value: number | undefined) => connectedProfile ? formatMetricValue(typeof value === "number" ? value : 0) : "0";
  const profileUrl = liveProfile?.profile_deep_link || "https://www.tiktok.com/";

  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR CREATOR SPACE</div>
          <h1>Make it <span>yours.</span></h1>
          <p className="heading-sub">Your TikTok identity, profile details, and creator snapshot in one place.</p>
        </div>
        {!tiktokConnected && <button className="button-primary" onClick={onConnect}>
          <Link2 size={16} /> Connect TikTok
        </button>}
      </section>
      <section className="creator-hero panel">
        <div className="creator-cover">
          <span className="cover-orb orb-1" />
          <span className="cover-orb orb-2" />
          <span className="cover-kicker">CREATOR PROFILE</span>
          <Sparkles size={20} />
        </div>
        <div className="creator-body">
          <div className="creator-avatar">
            {liveProfile?.avatar_url ? <img src={liveProfile.avatar_url} alt={`${liveProfile.display_name || "TikTok"} avatar`} /> : <UserRound size={34} />}
            {connectedProfile && <span className="avatar-online" />}
          </div>
          <div className="creator-profile-text">
            <span className="sample-chip">{connectedProfile ? "LIVE TIKTOK PROFILE" : "NO LIVE PROFILE"}</span>
            {connectedProfile ? <>
              <h2>{liveProfile.display_name || "TikTok creator"} {liveProfile.is_verified && <CheckCircle2 size={18} className="profile-verified" aria-label="Verified TikTok account" />}</h2>
              <p>{liveProfile.bio_description || "No bio has been added to this TikTok profile."}</p>
            </> : <TikTokDataState state={liveProfileState} kind="profile" onConnect={onConnect} />}
          </div>
          <a className="button-outline profile-link" href={profileUrl} target="_blank" rel="noreferrer">
            <img src="/tiktok-mark.png" alt="" className="profile-tiktok-mark" /> Open on TikTok <ExternalLink size={14} />
          </a>
        </div>
        <div className="creator-stats">
          <div><small>FOLLOWERS</small><b>{statValue(liveProfile?.follower_count)}</b><span>Audience size</span></div>
          <div><small>FOLLOWING</small><b>{statValue(liveProfile?.following_count)}</b><span>Accounts followed</span></div>
          <div><small>TOTAL LIKES</small><b>{statValue(liveProfile?.likes_count)}</b><span>Lifetime likes</span></div>
          <div><small>TOTAL VIDEOS</small><b>{statValue(liveProfile?.video_count)}</b><span>Published videos</span></div>
        </div>
      </section>
      <section className="creator-footnote">
        <span className="metric-icon yellow"><Info size={17} /></span>
        <div>
          <b>Profile data comes directly from TikTok.</b>
          <p>{connectedProfile ? "These details are returned by the approved TikTok Display API scopes. Missing fields show 0 instead of estimates." : "Connect TikTok to load your profile details from the official authorization flow."}</p>
        </div>
      </section>
      <section className="soft-callout">
        <span className="callout-icon"><ShieldCheck size={17} /></span>
        <div><b>Official connection, no password sharing.</b><p>Account authorization takes place directly through TikTok's official OAuth flow.</p></div>
        {!tiktokConnected && <button onClick={onConnect}>See setup details <ArrowRight size={14} /></button>}
      </section>
    </>
  );
}
function TrialExpiredPage({ onUpgrade }: { onUpgrade: () => void }) {
  return (
    <section className="page-heading">
      <div>
        <div className="eyebrow"><span className="eyebrow-dot" /> FREE TRIAL ENDED</div>
        <h1>Your account is <span>still active.</span></h1>
        <p className="heading-sub">Your 15-day trial has ended. Your account and settings remain available, but video analytics and insights are paused until you upgrade.</p>
        <button className="button-primary" onClick={onUpgrade}>View upgrade plans <ArrowRight size={15} /></button>
      </div>
    </section>
  );
}

function PricingPage({ isAuthenticated, onSignin }: { isAuthenticated: boolean; onSignin: () => void }) {
  const utils = trpc.useUtils();
  const payment = trpc.payment.methods.useQuery();
  const mine = trpc.payment.mine.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const submit = trpc.payment.submit.useMutation({ onSuccess: async () => { await Promise.all([utils.payment.mine.invalidate(), utils.subscription.me.invalidate()]); } });
  const [selectedPlan, setSelectedPlan] = useState<"pro" | "business">("pro");
  const [selectedMethod, setSelectedMethod] = useState<"crypto" | "paypal" | "visa">("crypto");
  const [walletId, setWalletId] = useState<number | undefined>();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const methods = payment.data?.methods?.filter(method => method.enabled) ?? [];
  const plan = payment.data?.plans?.find(item => item.plan === selectedPlan);
  const method = methods.find(item => item.type === selectedMethod);
  const cryptoWallets = payment.data?.wallets ?? [];
  const readReceipt = async (file: File) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    bytes.forEach(byte => { binary += String.fromCharCode(byte); });
    return btoa(binary);
  };
  const submitPayment = async () => {
    if (!isAuthenticated) { onSignin(); return; }
    if (!plan || !reference.trim()) return;
    if (receipt && receipt.size > 5 * 1024 * 1024) return;
    await submit.mutateAsync({
      plan: selectedPlan,
      paymentMethod: selectedMethod,
      amountUsd: Number(amount || plan.priceUsd),
      walletId: selectedMethod === "crypto" ? walletId : undefined,
      transactionReference: reference.trim(),
      receipt: receipt ? { name: receipt.name, mimeType: receipt.type as "image/jpeg" | "image/png" | "image/webp" | "application/pdf", base64: await readReceipt(receipt) } : undefined,
    });
    setReference("");
    setReceipt(null);
  };
  return <>
    <section className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot" /> SIMPLE, CREATOR-FIRST PLANS</div><h1>Choose your <span>growth plan.</span></h1><p className="heading-sub">Pay manually, then wait for secure admin review.</p></div></section>
    <div className="pricing-grid">
      <article className="panel pricing-card"><div className="pricing-kicker">START HERE</div><h2>Free trial</h2><div className="pricing-price">$0 <small>/ first 15 days</small></div><p>Try the creator analytics workspace before paying.</p><ul><li><Check size={15}/> Up to 5 tracked videos</li><li><Check size={15}/> 7-day analytics preview</li><li><Check size={15}/> Basic creator insights</li><li><Check size={15}/> Account stays active after trial</li></ul><div className="pricing-current">No payment required</div></article>
      {(payment.data?.plans ?? []).map(item => <article className={`panel pricing-card ${selectedPlan === item.plan ? "pricing-featured" : ""}`} key={item.plan}><div className="pricing-kicker">{item.plan === "pro" ? "FOR ACTIVE CREATORS" : "FOR TEAMS"}</div><h2>{item.plan === "pro" ? "Pro" : "Business"}</h2><div className="pricing-price">${Number(item.priceUsd).toFixed(2)} <small>/ {item.durationDays} days</small></div><p>Paid access is activated after the admin approves your payment.</p><ul><li><Check size={15}/> Flexible admin-managed pricing</li><li><Check size={15}/> Subscription duration set by admin</li><li><Check size={15}/> Secure manual review</li></ul><button className="button-outline" onClick={() => setSelectedPlan(item.plan)}>{selectedPlan === item.plan ? "Selected plan" : `Choose ${item.plan}`}</button></article>)}
    </div>
    <section className="panel payment-checkout">
      <div className="panel-heading"><div><h2>Submit a payment</h2><p>Use the exact instructions shown by the administrator. Never send card numbers or CVV here.</p></div><ReceiptText size={20} /></div>
      {!isAuthenticated ? <button className="button-primary" onClick={onSignin}>Sign in to submit payment <ArrowRight size={15} /></button> : <>
        <div className="payment-method-grid">{methods.map(item => <button key={item.type} className={`payment-method-card ${selectedMethod === item.type ? "selected" : ""}`} onClick={() => { setSelectedMethod(item.type); setWalletId(undefined); }}><span>{item.type === "crypto" ? <WalletCards size={20} /> : <CreditCard size={20} />}</span><b>{item.type === "crypto" ? "Crypto" : item.type === "paypal" ? "PayPal" : "Visa card"}</b><small>Available</small></button>)}</div>
        {methods.length === 0 && <div className="payment-empty"><Info size={16} /> No payment method is enabled yet. Ask the administrator to configure one.</div>}
        {method && <div className="payment-instructions"><b>Payment instructions</b><p>{method.instructions || "Follow the administrator's instructions, then submit your reference."}</p>{selectedMethod === "paypal" && method.paypalEmail && <div className="payment-detail"><b>PayPal email:</b> {method.paypalEmail}<button className="icon-btn" onClick={() => void navigator.clipboard?.writeText(method.paypalEmail || "")} aria-label="Copy PayPal email"><Copy size={14} /></button></div>}{selectedMethod === "visa" && method.visaPaymentUrl && <a className="button-outline" href={method.visaPaymentUrl} target="_blank" rel="noreferrer">Open secure Visa payment link <ExternalLink size={14} /></a>}{selectedMethod === "crypto" && cryptoWallets.map(wallet => <div className="payment-detail" key={wallet.id}><b>{wallet.asset} · {wallet.network}</b><code>{wallet.address}</code><button className="icon-btn" onClick={() => void navigator.clipboard?.writeText(wallet.address)} aria-label="Copy wallet address"><Copy size={14} /></button></div>)}</div>}
        {method && <div className="payment-form-grid"><label>Amount paid (USD)<input type="number" min={Number(plan?.priceUsd ?? 0)} step="0.01" value={amount || Number(plan?.priceUsd ?? 0).toFixed(2)} onChange={event => setAmount(event.target.value)} /></label>{selectedMethod === "crypto" && <label>Wallet used<select value={walletId ?? ""} onChange={event => setWalletId(Number(event.target.value) || undefined)}><option value="">Select wallet</option>{cryptoWallets.map(wallet => <option key={wallet.id} value={wallet.id}>{wallet.asset} · {wallet.network}</option>)}</select></label>}<label className="payment-form-wide">Transaction ID / PayPal reference<input value={reference} onChange={event => setReference(event.target.value)} placeholder="Enter the payment reference" /></label><label className="payment-form-wide">Receipt screenshot (optional)<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={event => setReceipt(event.target.files?.[0] ?? null)} /></label></div>}
        {submit.error && <p className="pricing-error">{submit.error.message}</p>}<button className="button-primary" disabled={!method || !reference.trim() || submit.isPending || (selectedMethod === "crypto" && !walletId)} onClick={() => void submitPayment()}>{submit.isPending ? "Submitting…" : "Submit for admin review"} <Upload size={15} /></button>
      </>}
    </section>
    {isAuthenticated && <section className="panel payment-history"><div className="panel-heading"><div><h2>Your payment history</h2><p>Every request is reviewed manually before subscription activation.</p></div><Clock3 size={20} /></div>{mine.data?.length ? mine.data.map(item => <div className="payment-history-row" key={item.id}><span className={`payment-status ${item.status}`}>{item.status === "approved" ? <CheckCircle2 size={14} /> : item.status === "rejected" ? <CircleX size={14} /> : <Clock3 size={14} />}{item.status}</span><b>{item.plan.toUpperCase()} · ${item.amountUsd}</b><span>{item.transactionReference}</span><small>{new Date(item.createdAt).toLocaleString()}</small></div>) : <p className="heading-sub">No payment requests yet.</p>}</section>}
    <p className="pricing-disclaimer">Prices, payment methods and instructions are controlled by the administrator. Do not submit full card numbers, CVV, private keys or passwords.</p>
  </>;
}

function SettingsPage({
  onConnect,
  onSignOut,
  user,
  isAuthenticated,
  isAdmin,
  onOpenAdmin,
}: {
  onConnect: () => void;
  onSignOut: () => void;
  user: { name?: string | null; email?: string | null } | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  onOpenAdmin: () => void;
}) {
  const utils = trpc.useUtils();
  const tiktok = trpc.tiktok.status.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const disconnect = trpc.tiktok.disconnect.useMutation({ onSuccess: async () => {
    await Promise.all([
      utils.tiktok.status.invalidate(),
      utils.analytics.profile.reset(),
      utils.analytics.videos.reset(),
    ]);
  } });
  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> YOUR PREFERENCES
          </div>
          <h1>
            Settings & <span>connections.</span>
          </h1>
          <p className="heading-sub">
            Manage how you use Viraly tics and link creator tools.
          </p>
        </div>
      </section>
      <div className="settings-layout">
        <div className="settings-main">
          <section className="panel settings-panel">
            <div className="settings-title">
              <div className="settings-badge lavender">
                <UserRound size={18} />
              </div>
              <div>
                <h2>App account</h2>
                <p>Your private Viralytics account and session.</p>
              </div>
            </div>
            <div className="settings-row">
              <div>
                <b>Current status</b>
                <span>{user?.email || user?.name || "Signed in"}</span>
              </div>
              <button className="button-outline" onClick={onSignOut}>
                Sign out <LogOut size={14} />
              </button>
            </div>
          </section>
          <section className="panel settings-panel">
            <div className="settings-title">
              <div className="settings-badge mint">
                <Activity size={18} />
              </div>
              <div>
                <h2>TikTok connection</h2>
                <p>Review the connection and the data this app can access.</p>
              </div>
            </div>
            <div className="connection-status">
              <span className="status-light" />
              <div>
                  <b>{tiktok.data?.connected ? "Connected" : "Not connected"}</b>
                  <span>
                  {tiktok.data?.connected ? "TikTok Display API connection is active." : "Connect through TikTok's official authorization page."}
                  </span>
              </div>
              <div className="panel-actions">
                <a className="button-outline" href="/api/tiktok/oauth/start">{tiktok.data?.connected ? "Reconnect" : "Connection setup"} <ArrowRight size={14} /></a>
                {tiktok.data?.connected && <button className="button-outline" disabled={disconnect.isPending} onClick={() => { if (window.confirm("Disconnect TikTok and revoke this app's access?")) disconnect.mutate(); }}>{disconnect.isPending ? "Disconnecting…" : "Disconnect"}</button>}
              </div>
            </div>
            {disconnect.error && <p className="pricing-error">{disconnect.error.message}</p>}
            <div className="settings-info">
              <ShieldCheck size={16} />
              <span>
                Never enter your TikTok password here. TikTok handles sign-in on
                its own authorization page.
              </span>
            </div>
          </section>
          <OwnerIdentityPanel />
          {isAdmin && (
            <section className="panel settings-panel">
              <div className="settings-title">
                <div className="settings-badge lavender">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h2>Administration</h2>
                  <p>Owner-only workspace controls.</p>
                </div>
              </div>
              <div className="settings-row">
                <div>
                  <b>Admin Panel</b>
                  <span>Manage accounts, payment settings and workspace statistics.</span>
                </div>
                <button className="button-primary" onClick={onOpenAdmin}>
                  Open Admin Panel <ArrowRight size={14} />
                </button>
              </div>
            </section>
          )}
          <section className="panel settings-panel">
            <div className="settings-title">
              <div className="settings-badge yellow">
                <Bell size={18} />
              </div>
              <div>
                <h2>Notifications</h2>
                <p>Stay in the loop when account features are available.</p>
              </div>
            </div>
            <div className="settings-row">
              <div>
                <b>Product updates</b>
                <span>
                  Account notifications are not configured in this preview.
                </span>
              </div>
              <span className="settings-off">Not configured</span>
            </div>
          </section>
        </div>
        <aside className="settings-aside">
          <div className="panel setup-card">
            <div className="setup-mark">
              <LockKeyhole size={20} />
            </div>
            <h3>What you need to connect</h3>
            <p>
              Live TikTok features depend on app review and deployment setup.
            </p>
            <ul>
              <li>
                <Check size={14} /> TikTok developer app
              </li>
              <li>
                <Check size={14} /> Approved Login Kit & Display API
              </li>
              <li>
                <Check size={14} /> HTTPS callback URL
              </li>
              <li>
                <Check size={14} /> Server credentials configured privately
              </li>
            </ul>
            <a
              href="https://developers.tiktok.com/"
              target="_blank"
              rel="noreferrer"
            >
              Open developer portal <ExternalLink size={13} />
            </a>
          </div>
        </aside>
      </div>
    </>
  );
}

function OwnerIdentityPanel() {
  const identity = trpc.auth.identity.useQuery(undefined, { retry: false });
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!identity.data) return null;

  const copyOpenId = async () => {
    try {
      await navigator.clipboard.writeText(identity.data.openId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="panel settings-panel">
      <div className="settings-title">
        <div className="settings-badge lavender"><ShieldCheck size={18} /></div>
        <div>
          <h2>Account identity</h2>
          <p>Stable identity for support and account auditing.</p>
        </div>
      </div>
      <div className="settings-row">
        <div>
          <b>Your authenticated OpenID</b>
          {revealed ? (
            <span className="settings-open-id">{identity.data.openId}</span>
          ) : (
            <span>Hidden until you choose to reveal it</span>
          )}
        </div>
        <div className="panel-actions">
          {!revealed ? (
            <button className="button-outline" onClick={() => setRevealed(true)}>
              <Eye size={14} /> Show My Owner ID
            </button>
          ) : (
            <button className="button-outline" onClick={() => void copyOpenId()}>
              <Copy size={14} /> {copied ? "Copied" : "Copy"}
            </button>
          )}
          <span className="settings-off">{identity.data.isOwner ? "Owner admin" : "Regular user"}</span>
        </div>
      </div>
      <div className="settings-info">
        <LockKeyhole size={16} />
        <span>Only your authenticated session can request this value. It is shown for support and account auditing.</span>
      </div>
    </section>
  );
}

function AdminAccessDenied({ onSignin }: { onSignin: () => void }) {
  return (
    <section className="panel settings-panel">
      <div className="settings-title">
        <div className="settings-badge yellow"><LockKeyhole size={18} /></div>
        <div>
          <h2>Admin access is restricted</h2>
          <p>Only the configured owner account can access administration.</p>
        </div>
      </div>
      <button className="button-outline" onClick={onSignin}>Sign in with the owner account <ArrowRight size={14} /></button>
    </section>
  );
}

function AdminPage({ adminEmail }: { adminEmail?: string | null }) {
  const adminSummary = trpc.admin.summary.useQuery(undefined, { retry: false });
  const utils = trpc.useUtils();
  const live = adminSummary.isSuccess;
  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> WORKSPACE ADMINISTRATION
          </div>
          <h1>
            Admin <span>overview.</span>
          </h1>
          <p className="heading-sub">
            A protected operations space for account management.
          </p>
        </div>
        <div className="heading-actions">
          <span className="admin-badge admin-identity">
            <ShieldCheck size={12} /> {adminEmail || "Owner account"}
          </span>
          <button className="button-outline" onClick={() => void utils.admin.summary.invalidate()}>
            <Activity size={15} /> Refresh
          </button>
        </div>
      </section>
      <div className="admin-alert">
        <span className="admin-lock">
          <ShieldCheck size={20} />
        </span>
        <div>
          <b>Protected admin overview</b>
          <p>
            User, TikTok connection and pending payment totals are read from the protected server-side Admin API. Only the verified owner account can load this page.
          </p>
        </div>
        <span className={`admin-badge ${live ? "live" : ""}`}>{live ? "LIVE ADMIN DATA" : adminSummary.isError ? "SETUP REQUIRED" : "LOADING"}</span>
      </div>
      <section className="admin-cards">
        <div className="admin-card">
          <Users size={18} />
          <small>REGISTERED USERS</small>
          <b>{adminSummary.data?.totalUsers ?? "—"}</b>
          <span>{adminSummary.error ? "Admin role / database required" : "Registered accounts"}</span>
        </div>
        <div className="admin-card">
          <Activity size={18} />
          <small>TIKTOK CONNECTIONS</small>
          <b>{adminSummary.data?.tiktokConnections ?? "—"}</b>
          <span>{adminSummary.error ? "Admin role / database required" : "Authorized TikTok accounts"}</span>
        </div>
        <div className="admin-card">
          <LockKeyhole size={18} />
          <small>PRO UPGRADE REQUESTS</small>
          <b>{adminSummary.data?.pendingRequests ?? "—"}</b>
          <span>{adminSummary.error ? "Admin role / database required" : "Waiting for manual review"}</span>
        </div>
      </section>
      <section className="panel admin-checklist">
        <div className="panel-heading">
          <div>
            <h2>Recent accounts</h2>
            <p>Newest registered accounts. Review pending payment requests in the payment control section below.</p>
          </div>
          <span className="admin-badge">MANUAL REVIEW</span>
        </div>
        {adminSummary.data?.recentUsers?.length ? adminSummary.data.recentUsers.map(user => (
          <div className="check-row" key={user.id}>
            <span><Users size={13} /></span>
            <div>
              <b>{user.name || user.email || `Account #${user.id}`}</b>
              <p>{user.plan.toUpperCase()} · {user.planStatus === "pending" ? "Pro upgrade requested" : "Active plan"}</p>
            </div>
          </div>
        )) : <p className="heading-sub">{adminSummary.isLoading ? "Loading accounts…" : adminSummary.error ? "Sign in with an admin account and configure the database to view accounts." : "No registered accounts yet."}</p>}
        <div className="panel-heading">
          <div>
            <h2>Admin launch checklist</h2>
            <p>Review upgrade requests and keep privileged access protected.</p>
          </div>
          <ShieldCheck size={20} className="checklist-icon" />
        </div>
        <div className="check-row">
          <span>
            <Check size={13} />
          </span>
          <div>
            <b>Enforce admin roles on the server</b>
            <p>UI visibility alone is not an access-control boundary.</p>
          </div>
        </div>
        <div className="check-row">
          <span>
            <Check size={13} />
          </span>
          <div>
            <b>Use a private admin account</b>
            <p>Don't embed shared admin keys or secrets in browser code.</p>
          </div>
        </div>
        <div className="check-row">
          <span>
            <Check size={13} />
          </span>
          <div>
            <b>Audit sensitive operations</b>
            <p>Record access, status changes, and account events securely.</p>
          </div>
        </div>
      </section>
      <AdminPaymentsPanel />
    </>
  );
}
type MethodDraft = { enabled: boolean; instructions: string; paypalEmail: string; visaPaymentUrl: string };
function AdminPaymentsPanel() {
  const utils = trpc.useUtils();
  const config = trpc.admin.paymentConfig.useQuery(undefined, { retry: false });
  const requests = trpc.admin.paymentRequests.useQuery(undefined, { retry: false });
  const [drafts, setDrafts] = useState<Record<"crypto" | "paypal" | "visa", MethodDraft>>({
    crypto: { enabled: false, instructions: "", paypalEmail: "", visaPaymentUrl: "" },
    paypal: { enabled: false, instructions: "", paypalEmail: "", visaPaymentUrl: "" },
    visa: { enabled: false, instructions: "", paypalEmail: "", visaPaymentUrl: "" },
  });
  const [walletDraft, setWalletDraft] = useState({ asset: "USDT", network: "TRC20", address: "", instructions: "" });
  const updateMethod = trpc.admin.updatePaymentMethod.useMutation({ onSuccess: () => void utils.admin.paymentConfig.invalidate() });
  const addWallet = trpc.admin.addWallet.useMutation({ onSuccess: async () => { setWalletDraft({ asset: "USDT", network: "TRC20", address: "", instructions: "" }); await utils.admin.paymentConfig.invalidate(); } });
  const deleteWallet = trpc.admin.deleteWallet.useMutation({ onSuccess: () => void utils.admin.paymentConfig.invalidate() });
  const updateWallet = trpc.admin.updateWallet.useMutation({ onSuccess: () => void utils.admin.paymentConfig.invalidate() });
  const updatePlan = trpc.admin.updatePlan.useMutation({ onSuccess: () => void utils.admin.paymentConfig.invalidate() });
  const review = trpc.admin.reviewPayment.useMutation({ onSuccess: async () => { await Promise.all([utils.admin.paymentRequests.invalidate(), utils.admin.summary.invalidate()]); } });
  useEffect(() => {
    if (!config.data) return;
    setDrafts(current => {
      const next = { ...current };
      for (const method of config.data.methods) next[method.type] = { enabled: method.enabled, instructions: method.instructions || "", paypalEmail: method.paypalEmail || "", visaPaymentUrl: method.visaPaymentUrl || "" };
      return next;
    });
  }, [config.data]);
  const editWallet = (wallet: NonNullable<typeof config.data>["wallets"][number]) => {
    const asset = window.prompt("Asset", wallet.asset);
    const network = window.prompt("Network", wallet.network);
    const address = window.prompt("Wallet address", wallet.address);
    if (!asset || !network || !address) return;
    updateWallet.mutate({ id: wallet.id, asset, network, address, instructions: wallet.instructions || "", enabled: wallet.enabled });
  };
  return <section className="panel admin-payments-panel"><div className="panel-heading"><div><h2>Manual payment control</h2><p>Only protected admin accounts can change payment instructions, prices and approvals.</p></div><WalletCards size={21} /></div>
    <div className="admin-payment-methods">{(["crypto", "paypal", "visa"] as const).map(type => { const draft = drafts[type]; return <div className="admin-payment-method" key={type}><div className="admin-payment-method-head"><b>{type === "crypto" ? "Crypto wallets" : type === "paypal" ? "PayPal" : "Visa card"}</b><label className="switch-label"><input type="checkbox" checked={draft.enabled} onChange={event => setDrafts(current => ({ ...current, [type]: { ...current[type], enabled: event.target.checked } }))} /> Enabled</label></div><textarea value={draft.instructions} onChange={event => setDrafts(current => ({ ...current, [type]: { ...current[type], instructions: event.target.value } }))} placeholder="Payment instructions" />{type === "paypal" && <input value={draft.paypalEmail} onChange={event => setDrafts(current => ({ ...current, [type]: { ...current[type], paypalEmail: event.target.value } }))} placeholder="PayPal email" type="email" />}{type === "visa" && <input value={draft.visaPaymentUrl} onChange={event => setDrafts(current => ({ ...current, [type]: { ...current[type], visaPaymentUrl: event.target.value } }))} placeholder="https://secure-payment-link.example" type="url" />}<button className="button-outline" onClick={() => void updateMethod.mutateAsync({ type, ...draft })}><Save size={14} /> Save {type}</button></div>; })}</div>
    <div className="admin-subsection"><div className="panel-heading"><div><h3>Crypto wallets</h3><p>Add, edit or remove USDT/BTC wallet addresses and networks.</p></div></div><div className="wallet-add-form"><input value={walletDraft.asset} onChange={event => setWalletDraft({ ...walletDraft, asset: event.target.value })} placeholder="Asset (USDT/BTC)" /><input value={walletDraft.network} onChange={event => setWalletDraft({ ...walletDraft, network: event.target.value })} placeholder="Network (TRC20/ERC20)" /><input value={walletDraft.address} onChange={event => setWalletDraft({ ...walletDraft, address: event.target.value })} placeholder="Wallet address" /><button className="button-primary" disabled={walletDraft.address.length < 10} onClick={() => void addWallet.mutateAsync({ ...walletDraft, enabled: true })}><Plus size={14} /> Add wallet</button></div>{config.data?.wallets.map(wallet => <div className="wallet-row" key={wallet.id}><div><b>{wallet.asset} · {wallet.network}</b><code>{wallet.address}</code><small>{wallet.instructions}</small></div><button className="button-outline" onClick={() => editWallet(wallet)}>Edit</button><button className="icon-btn" onClick={() => { if (window.confirm("Delete this wallet?")) deleteWallet.mutate({ id: wallet.id }); }} aria-label="Delete wallet"><Trash2 size={16} /></button></div>)}</div>
    <div className="admin-subsection"><div className="panel-heading"><div><h3>Subscription prices</h3><p>Prices and duration are stored in MySQL and are not hardcoded in the user dashboard.</p></div></div>{config.data?.plans.map(plan => <div className="plan-admin-row" key={plan.id}><b>{plan.plan.toUpperCase()}</b><label>USD<input defaultValue={String(plan.priceUsd)} onBlur={event => void updatePlan.mutateAsync({ plan: plan.plan, priceUsd: Number(event.target.value), durationDays: plan.durationDays, enabled: plan.enabled })} /></label><label>Days<input defaultValue={String(plan.durationDays)} onBlur={event => void updatePlan.mutateAsync({ plan: plan.plan, priceUsd: Number(plan.priceUsd), durationDays: Number(event.target.value), enabled: plan.enabled })} /></label><label className="switch-label"><input type="checkbox" defaultChecked={plan.enabled} onChange={event => void updatePlan.mutateAsync({ plan: plan.plan, priceUsd: Number(plan.priceUsd), durationDays: plan.durationDays, enabled: event.target.checked })} /> Enabled</label></div>)}</div>
    <div className="admin-subsection"><div className="panel-heading"><div><h3>Payment requests</h3><p>Review references and receipt screenshots before activating subscriptions.</p></div><ReceiptText size={18} /></div>{requests.data?.length ? requests.data.map(request => <div className="payment-review-row" key={request.id}><div><b>{request.user?.name || request.user?.email || `User #${request.userId}`} · {request.plan.toUpperCase()}</b><span>${request.amountUsd} · {request.paymentMethod} · {request.transactionReference}</span><small>{new Date(request.createdAt).toLocaleString()}</small>{request.receiptUrl && <a href={request.receiptUrl} target="_blank" rel="noreferrer">View receipt</a>}</div><div className="review-actions"><span className={`payment-status ${request.status}`}>{request.status}</span>{request.status === "pending" && <><button className="button-primary" disabled={review.isPending} onClick={() => void review.mutateAsync({ requestId: request.id, status: "approved" })}><CheckCircle2 size={14} /> Approve</button><button className="button-outline" disabled={review.isPending} onClick={() => void review.mutateAsync({ requestId: request.id, status: "rejected" })}><CircleX size={14} /> Reject</button></>}</div></div>) : <p className="heading-sub">No payment requests yet.</p>}</div>
  </section>;
}
function ConnectModal({
  onClose,
  onSignin,
}: {
  onClose: () => void;
  onSignin: () => void;
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="connect-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-title"
      >
        <button className="modal-close" onClick={onClose} aria-label="Close">
          <X size={19} />
        </button>
        <div className="modal-visual">
          <span className="modal-orbit orbit-x" />
          <span className="modal-orbit orbit-y" />
          <span className="modal-logo">
            <Activity size={22} />
          </span>
          <span className="modal-spark spark-x">✳</span>
          <span className="modal-spark spark-y">✦</span>
        </div>
        <span className="modal-eyebrow">OFFICIAL TIKTOK CONNECTION</span>
        <h2 id="connect-title">
          Let's connect
          <br />
          your creative side.
        </h2>
        <p className="modal-description">
          Your TikTok account isn't connected yet. The live OAuth connection
          must be set up and approved for this website before data can load.
        </p>
        <div className="modal-steps">
          <div>
            <span>1</span>
            <p>
              <b>Developer approval</b>
              <small>Login Kit and Display API access</small>
            </p>
          </div>
          <div>
            <span>2</span>
            <p>
              <b>Private server setup</b>
              <small>Client credentials and HTTPS callback</small>
            </p>
          </div>
          <div>
            <span>3</span>
            <p>
              <b>Connect on TikTok</b>
              <small>Authorize access on TikTok's own page</small>
            </p>
          </div>
        </div>
        <a
          className="button-primary modal-cta"
          href="/api/tiktok/oauth/start"
          onClick={onClose}
        >
          Connect with TikTok <ArrowRight size={15} />
        </a>
        <a
          className="button-outline modal-cta"
          href="https://developers.tiktok.com/"
          target="_blank"
          rel="noreferrer"
        >
          View TikTok developer setup <ExternalLink size={15} />
        </a>
        <button
          className="modal-signin"
          onClick={() => {
            onClose();
            onSignin();
          }}
        >
          Already have an app account? <b>Sign in</b>
        </button>
        <p className="modal-privacy">
          <LockKeyhole size={13} /> We never ask for or store your TikTok
          password.
        </p>
      </section>
    </div>
  );
}
export default function AppRouter() {
  return (
    <Switch>
      <Route path="/" component={App} />
      <Route path="/videos" component={App} />
      <Route path="/insights" component={App} />
      <Route path="/best-time" component={App} />
      <Route path="/creator" component={App} />
      <Route path="/settings" component={App} />
      <Route path="/admin" component={App} />
      <Route component={App} />
    </Switch>
  );
}
