"use client";
import { Mail } from "lucide-react";
import {
  buildGeneralWhatsAppUrl,
  DEFAULT_STORE_SETTINGS,
  formatWhatsAppDisplay,
  getActiveSocialUrls,
} from "@/lib/store/contact";
import type { SocialPlatformId, StoreSettings } from "@/lib/store/types";
import { useStore } from "./provider";

export function WhatsAppIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.5 11.8a8.5 8.5 0 0 1-12.5 7.5L3.5 20.5l1.3-4.3a8.5 8.5 0 1 1 15.7-4.4Z" />
      <path d="M9.4 8.9c-.2-.5-.4-.5-.7-.5h-.6c-.2 0-.6.1-.8.4-.3.3-1 1-1 2.4s1.1 2.8 1.2 3c.2.2 2.1 3.3 5.1 4.5 2.5 1 3 .8 3.6.7.5-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4l-1.8-.9c-.2-.1-.4-.2-.6.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.5-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.8-2Z" />
    </svg>
  );
}

function PlatformIcon({
  id,
  size = 18,
}: {
  id: SocialPlatformId;
  size?: number;
}) {
  if (id === "instagram") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (id === "tiktok") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M14 4v10.5a3.5 3.5 0 1 1-3-3.46" />
        <path d="M14 4c.8 2.6 2.8 4.4 5.5 4.8" />
      </svg>
    );
  }
  if (id === "x") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4.5 4.5 19.5 19.5" />
        <path d="M19.5 4.5 4.5 19.5" />
      </svg>
    );
  }
  if (id === "youtube") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2.5" y="5.5" width="19" height="13" rx="3.5" />
        <polygon points="10,9.5 15.5,12 10,14.5" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (id === "facebook") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M15 3.5h-2.5A4.5 4.5 0 0 0 8 8v3H5.5v3.5H8V21h3.8v-6.5h2.9l.5-3.5h-3.4V8.2c0-.8.5-1.2 1.3-1.2H15V3.5Z" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 12a7 7 0 1 0-3 5.7" />
      <path d="M15.5 12.2c0 2.3-1.4 3.8-3.5 3.8s-3.3-1.3-3.3-3.1 1.4-3.1 3.4-3.1c1.3 0 2.4.5 3.2 1.4" />
      <path d="M15.5 12.2V9.8c0-2-1.3-3.3-3.4-3.3-1.6 0-2.8.7-3.4 1.8" />
    </svg>
  );
}

export function SocialLinks({
  variant = "surface",
  settings: overrideSettings,
}: {
  variant?: "footer" | "surface";
  settings?: StoreSettings;
}) {
  const { state } = useStore();
  const settings = overrideSettings || state.settings || DEFAULT_STORE_SETTINGS;
  const waUrl = buildGeneralWhatsAppUrl(settings.whatsapp);
  const waDisplay = formatWhatsAppDisplay(settings.whatsapp);
  const socials = getActiveSocialUrls(settings);
  const className =
    variant === "footer" ? "social-links-footer" : "social-links-surface";

  return (
    <div className={className} aria-label="Media sosial dan kontak Fritzoria">
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`WhatsApp Fritzoria (${waDisplay})`}
        title={`WhatsApp (${waDisplay})`}
      >
        <WhatsAppIcon size={18} />
        {variant === "surface" && <span>WhatsApp</span>}
      </a>
      {socials.map((item) => (
        <a
          key={item.id}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${item.label} Fritzoria`}
          title={item.label}
        >
          <PlatformIcon id={item.id} size={18} />
          {variant === "surface" && <span>{item.label}</span>}
        </a>
      ))}
      {settings.email && (
        <a
          href={`mailto:${settings.email}`}
          aria-label={`Email Fritzoria (${settings.email})`}
          title={`Email (${settings.email})`}
        >
          <Mail size={18} aria-hidden="true" />
          {variant === "surface" && <span>Email</span>}
        </a>
      )}
    </div>
  );
}
