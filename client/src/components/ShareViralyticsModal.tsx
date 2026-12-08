import React, { useState } from "react";
import { Check, Copy, ExternalLink, Share2, X } from "lucide-react";
import { getViralyticsShareLinks, VIRALYTICS_INVITATION, VIRALYTICS_PRODUCTION_URL } from "../lib/shareViralytics";

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  if (!copied) throw new Error("Clipboard access is unavailable");
}

export default function ShareViralyticsModal({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const socialLinks = getViralyticsShareLinks();

  const copyWebsite = async () => {
    try {
      await copyText(VIRALYTICS_PRODUCTION_URL);
      setCopied(true);
      setMessage("Production website link copied.");
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setMessage("Copy was blocked by this browser. Select the link above to copy it manually.");
    }
  };

  const nativeShare = async () => {
    if (!navigator.share) {
      setMessage("Native sharing is not available here. Choose an app below or copy the link.");
      return;
    }
    try {
      await navigator.share({ title: "Viralytics", text: VIRALYTICS_INVITATION, url: VIRALYTICS_PRODUCTION_URL });
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") setMessage("The share sheet could not be opened. Choose an app below or copy the link.");
    }
  };

  return (
    <div className="share-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <button className="share-close" onClick={onClose} aria-label="Close share dialog"><X size={18} /></button>
        <div className="share-dialog-icon"><Share2 size={20} /></div>
        <h2 id="share-title">Share Viralytics</h2>
        <p className="share-description">Invite another creator to explore TikTok analytics and growth insights.</p>
        <label className="share-link-label" htmlFor="viralytics-share-link">Production website</label>
        <input id="viralytics-share-link" className="share-url-field" readOnly value={VIRALYTICS_PRODUCTION_URL} onFocus={event => event.currentTarget.select()} />
        <button className="button-primary share-copy-button" onClick={() => void copyWebsite()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copied" : "Copy Website Link"}</button>
        <button className="button-outline share-native-button" onClick={() => void nativeShare()}><Share2 size={16} /> Share using your device</button>
        <div className="share-divider"><span>OR SHARE WITH</span></div>
        <div className="share-social-grid">
          {socialLinks.map(link => <a key={link.name} className={`share-social-link ${link.name.toLowerCase()}`} href={link.href} target="_blank" rel="noopener noreferrer" onClick={() => setMessage(`Opening ${link.name}…`)}><span aria-hidden="true">{link.icon}</span>{link.name}<ExternalLink size={13} /></a>)}
        </div>
        <blockquote className="share-invitation">{VIRALYTICS_INVITATION}</blockquote>
        {message && <p className="share-status" role="status">{message}</p>}
      </section>
    </div>
  );
}
