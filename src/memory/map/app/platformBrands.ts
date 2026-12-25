import { faLinkedinIn, faSlack } from "@fortawesome/free-brands-svg-icons";
import { siDiscord, siFacebook, siFiverr, siGmail, siInstagram, siReddit, siTelegram, siTiktok, siX, siYoutube } from "simple-icons";
import { PLATFORMS, PLATFORM_LABELS, type Platform } from "../../../cli/runner/helpers/platforms.ts";

export interface BrandIcon {
  viewBox: string;
  path: string;
}

export interface PlatformBrand {
  platform: Platform;
  label: string;
  background: string;
  glow: string;
  icon: BrandIcon;
}

const simple = (icon: { path: string }): BrandIcon => ({ viewBox: "0 0 24 24", path: icon.path });
const awesome = (icon: { icon: [number, number, string[], string, string | string[]] }): BrandIcon => {
  const [width, height, , , path] = icon.icon;
  return { viewBox: `0 0 ${width} ${height}`, path: Array.isArray(path) ? path.join(" ") : path };
};

const lit = (colour: string): string => `linear-gradient(180deg,rgba(255,255,255,.34),rgba(255,255,255,0) 54%,rgba(0,0,0,.2)),${colour}`;

const brands: Readonly<Record<Platform, Omit<PlatformBrand, "platform" | "label">>> = {
  facebook: { background: "#0866FF", glow: "rgba(8,102,255,.35)", icon: simple(siFacebook) },
  twitter: { background: "#000000", glow: "rgba(0,0,0,.35)", icon: simple(siX) },
  reddit: { background: "#FF4500", glow: "rgba(255,69,0,.35)", icon: simple(siReddit) },
  discord: { background: "#5865F2", glow: "rgba(88,101,242,.35)", icon: simple(siDiscord) },
  linkedin: { background: "#0A66C2", glow: "rgba(10,102,194,.35)", icon: awesome(faLinkedinIn) },
  slack: { background: "#4A154B", glow: "rgba(74,21,75,.35)", icon: awesome(faSlack) },
  instagram: { background: "radial-gradient(circle at 30% 107%,#FDF497 0%,#FDF497 5%,#FD5949 45%,#D6249F 60%,#285AEB 90%)", glow: "rgba(214,36,159,.35)", icon: simple(siInstagram) },
  tiktok: { background: "#000000", glow: "rgba(0,0,0,.35)", icon: simple(siTiktok) },
  youtube: { background: "#FF0000", glow: "rgba(255,0,0,.35)", icon: simple(siYoutube) },
  fiverr: { background: "#1DBF73", glow: "rgba(29,191,115,.35)", icon: simple(siFiverr) },
  telegram: { background: "#26A5E4", glow: "rgba(38,165,228,.35)", icon: simple(siTelegram) },
  gmail: { background: "#EA4335", glow: "rgba(234,67,53,.35)", icon: simple(siGmail) },
};

export const PLATFORM_BRANDS: readonly PlatformBrand[] = PLATFORMS.map((platform) => ({ platform, label: PLATFORM_LABELS[platform], ...brands[platform], background: lit(brands[platform].background) }));
