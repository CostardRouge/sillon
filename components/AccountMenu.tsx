"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSync } from "@/components/SyncProvider";
import { usePrefs } from "@/components/usePrefs";
import { useDismiss } from "@/components/useDismiss";
import Icon from "@/components/Icons";
import { phaseLabel } from "@/lib/sync";
import { THEMES, type Theme } from "@/lib/prefs";

const REPO = "https://github.com/CostardRouge/sillon";

// One /api/me read per page, shared by both account buttons (side rail and
// phone header). The name comes from a cookie set at login, so this costs no
// Spotify request; older sessions get "" and a generic label.
let namePromise: Promise<string> | null = null;
function loadName(): Promise<string> {
  namePromise ??= fetch("/api/me")
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (typeof j?.name === "string" ? j.name : ""))
    .catch(() => "");
  return namePromise;
}

const THEME_LABEL: Record<Theme, string> = { auto: "Auto", night: "Night", day: "Day" };
const THEME_ICON = { auto: "auto", night: "night", day: "day-theme" } as const;
const DOT: Record<string, string> = {
  running: "var(--accent)",
  paused: "var(--amber)",
  error: "var(--danger)",
  done: "var(--ok)",
};

/**
 * Who is signed in, the library and its sync, the theme, the version, the
 * code, and the way out — one place instead of a top bar that mixed them. The
 * side rail shows it as a button at its foot that opens upward; the phone
 * header as an avatar that opens a sheet from the bottom (app/globals.css).
 */
export default function AccountMenu({
  version,
  variant,
}: {
  version: string;
  variant: "rail" | "avatar";
}) {
  const { job, items, isRunning, start, refresh, pause, forget } = useSync();
  const { theme, setTheme } = usePrefs();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  // "Forget my data" asks first, inside the menu: it deletes what this
  // instance keeps (the server copy and this browser's), then signs out.
  const [confirming, setConfirming] = useState(false);
  const [forgetting, setForgetting] = useState(false);
  const [forgetFailed, setForgetFailed] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
    setConfirming(false);
    setForgetFailed(false);
  }, []);
  useDismiss(ref, open, close);

  useEffect(() => {
    let live = true;
    void loadName().then((n) => live && setName(n));
    return () => {
      live = false;
    };
  }, []);

  const display = name || "Your account";
  const initial = (name.trim()[0] ?? "♪").toUpperCase();
  const albums = items.filter((i) => i.kind !== "track").length;
  const songs = items.length - albums;
  const status = phaseLabel(job);
  const dot = DOT[job.status] ?? "var(--muted)";

  const syncAction = isRunning
    ? { label: "Pause sync", run: pause }
    : job.status === "done"
      ? { label: "Check for new saves", run: refresh }
      : job.status === "paused"
        ? { label: "Resume sync", run: start }
        : { label: "Start sync", run: start };

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  async function forgetAndLogout() {
    setForgetting(true);
    setForgetFailed(false);
    const ok = await forget();
    if (!ok) {
      // The browser copy is gone, the server one is not: say so and stay
      // signed in, so the person can try again rather than believe it done.
      setForgetting(false);
      setForgetFailed(true);
      return;
    }
    await logout();
  }

  return (
    <div className={"account account-" + variant} ref={ref}>
      <button
        className="account-btn"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account: ${display}. ${status}, ${items.length} saves`}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span className="avatar" aria-hidden="true">
          {initial}
          <span className="avatar-dot" style={{ background: dot }} />
        </span>
        {variant === "rail" && (
          <>
            <span className="account-text">
              <span className="account-name">{display}</span>
              <span className="account-sub">
                {status} · {items.length} saves
              </span>
            </span>
            <span className="account-chev">
              <Icon name="chevron" />
            </span>
          </>
        )}
      </button>

      {open && (
        <>
          <button className="account-scrim" aria-label="Close" onClick={close} />
          <div className="account-menu" role="menu" aria-label="Account">
            <span className="sheet-grip" aria-hidden="true" />
            {confirming ? (
              <div className="am-forget" role="alertdialog" aria-labelledby={`forget-${variant}`}>
                <h3 id={`forget-${variant}`}>Forget my data?</h3>
                <p>
                  So it opens without a full sync, Sillon keeps a copy of your saved albums and songs on
                  the server that runs it and in this browser. This deletes both, then logs you out.
                </p>
                <p className="am-muted">
                  Your Spotify library is not touched. To also take back Sillon&apos;s access, remove it
                  from <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noreferrer">your Spotify apps</a>.
                </p>
                {forgetFailed && (
                  <p className="err" role="alert">
                    The copy on the server could not be deleted. This browser&apos;s copy is gone; try again.
                  </p>
                )}
                <div className="am-actions">
                  <button className="btn" onClick={() => setConfirming(false)} disabled={forgetting}>
                    Cancel
                  </button>
                  <button className="btn danger" onClick={forgetAndLogout} disabled={forgetting}>
                    {forgetting ? "Forgetting…" : "Forget and log out"}
                  </button>
                </div>
              </div>
            ) : (
            <>
            <div className="am-head">
              <span className="avatar big" aria-hidden="true">
                {initial}
              </span>
              <span className="am-who">
                <span className="am-name">{display}</span>
                <span className="am-sub">Signed in with Spotify</span>
              </span>
            </div>

            <div className="am-library">
              <div className="am-count">
                <b>{items.length.toLocaleString()}</b>
                <span>
                  saves · {albums.toLocaleString()} albums, {songs.toLocaleString()} songs
                </span>
              </div>
              <div className="am-status">
                <span className="sync-dot" style={{ background: dot }} />
                {status}
              </div>
              <div className="am-actions">
                <button className="btn primary" onClick={syncAction.run}>
                  {syncAction.label}
                </button>
                <Link className="btn" href="/sync" onClick={close}>
                  Sync details
                </Link>
              </div>
            </div>

            <div className="am-theme">
              <span className="am-label" id={`theme-${variant}`}>
                Theme
              </span>
              <div className="seg" role="radiogroup" aria-labelledby={`theme-${variant}`}>
                {THEMES.map((t) => (
                  <button
                    key={t}
                    role="radio"
                    aria-checked={theme === t}
                    className={theme === t ? "on" : ""}
                    onClick={() => setTheme(t)}
                  >
                    <Icon name={THEME_ICON[t]} />
                    {THEME_LABEL[t]}
                  </button>
                ))}
              </div>
            </div>

            <div className="am-sep" />
            <a className="am-item" role="menuitem" href={REPO} target="_blank" rel="noreferrer">
              <Icon name="github" />
              Sillon on GitHub
              <span className="am-aside" aria-hidden="true">
                ↗
              </span>
            </a>
            <a className="am-item" role="menuitem" href={`${REPO}/releases`} target="_blank" rel="noreferrer">
              <Icon name="news" />
              What&apos;s new
              <span className="am-aside">v{version}</span>
            </a>
            <div className="am-sep" />
            <button className="am-item" role="menuitem" onClick={() => setConfirming(true)}>
              <Icon name="forget" />
              Forget my data
            </button>
            <button className="am-item danger" role="menuitem" onClick={logout}>
              <Icon name="logout" />
              Log out
            </button>
            </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
