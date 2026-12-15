import { faAirbnb, faAmazon, faApple, faDiscord, faDropbox, faEbay, faEtsy, faFacebook, faFigma, faGithub, faGoogle, faInstagram, faLinkedin, faLyft, faMedium, faPaypal, faPinterest, faRedditAlien, faShopify, faSlack, faSnapchat, faSoundcloud, faSpotify, faStripe, faTelegram, faTiktok, faTrello, faTumblr, faTwitch, faUber, faWhatsapp, faXTwitter, faYoutube } from "@fortawesome/free-brands-svg-icons";
import type { IconDefinition } from "@fortawesome/free-brands-svg-icons";
import { faBookOpen } from "@fortawesome/free-solid-svg-icons";
import { LOG_MAP_KIT_AVATAR_PATH } from "../types.ts";

interface KitIcon {
  icon: IconDefinition;
  color: string;
}

const gmailIcon = { prefix: "fab", iconName: "gmail", icon: [24, 24, [], "", "M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z"] } as unknown as IconDefinition;

export const KIT_ICONS: Readonly<Record<string, KitIcon>> = {
  x: { icon: faXTwitter, color: "#000000" },
  twitter: { icon: faXTwitter, color: "#000000" },
  discord: { icon: faDiscord, color: "#5865F2" },
  instagram: { icon: faInstagram, color: "#E4405F" },
  slack: { icon: faSlack, color: "#4A154B" },
  facebook: { icon: faFacebook, color: "#1877F2" },
  reddit: { icon: faRedditAlien, color: "#FF4500" },
  linkedin: { icon: faLinkedin, color: "#0A66C2" },
  tiktok: { icon: faTiktok, color: "#000000" },
  youtube: { icon: faYoutube, color: "#FF0000" },
  spotify: { icon: faSpotify, color: "#1DB954" },
  amazon: { icon: faAmazon, color: "#232F3E" },
  google: { icon: faGoogle, color: "#4285F4" },
  gmail: { icon: gmailIcon, color: "#EA4335" },
  googlecalendar: { icon: faGoogle, color: "#1A73E8" },
  uber: { icon: faUber, color: "#000000" },
  lyft: { icon: faLyft, color: "#FF00BF" },
  figma: { icon: faFigma, color: "#1E1E1E" },
  apple: { icon: faApple, color: "#000000" },
  ebay: { icon: faEbay, color: "#E53238" },
  github: { icon: faGithub, color: "#181717" },
  stripe: { icon: faStripe, color: "#635BFF" },
  paypal: { icon: faPaypal, color: "#003087" },
  telegram: { icon: faTelegram, color: "#26A5E4" },
  whatsapp: { icon: faWhatsapp, color: "#25D366" },
  dropbox: { icon: faDropbox, color: "#0061FF" },
  trello: { icon: faTrello, color: "#0052CC" },
  twitch: { icon: faTwitch, color: "#9146FF" },
  airbnb: { icon: faAirbnb, color: "#FF5A5F" },
  pinterest: { icon: faPinterest, color: "#E60023" },
  snapchat: { icon: faSnapchat, color: "#FFFC00" },
  medium: { icon: faMedium, color: "#000000" },
  tumblr: { icon: faTumblr, color: "#36465D" },
  soundcloud: { icon: faSoundcloud, color: "#FF5500" },
  etsy: { icon: faEtsy, color: "#F16521" },
  shopify: { icon: faShopify, color: "#7AB55C" },
};

export const KIT_ICON_FALLBACK: KitIcon = { icon: faBookOpen, color: "#1A1A1A" };

const dataUrl = (svg: string): string => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

const AVATAR_HASH = /^[0-9a-f]{16,128}$/;

export function kitPictureUrl(avatar: string | null): string {
  return avatar && AVATAR_HASH.test(avatar) ? `${LOG_MAP_KIT_AVATAR_PATH}${avatar}` : "";
}

export const KIT_FACE_TONES: readonly (readonly [string, string])[] = [
  ["#aab6cc", "#7f8ca6"],
  ["#c4b89c", "#958769"],
  ["#9ec0ba", "#6a938c"],
  ["#b4aed2", "#8780ad"],
  ["#cdaaa6", "#a57d78"],
  ["#a9c4a8", "#789b77"],
];

export const KIT_LOOKS = { iconOf: (appKey: string): string => kitIconUrl(appKey), faceOf: (name: string): string => kitFaceUrl(name), knownIconOf: (appKey: string): string => (KIT_ICONS[appKey.replace(/[^a-z0-9]/g, "")] ? kitIconUrl(appKey.replace(/[^a-z0-9]/g, "")) : ""), pictureOf: (avatar: string | null): string => kitPictureUrl(avatar) };

export function kitIconUrl(appKey: string): string {
  const { icon, color } = KIT_ICONS[appKey] ?? KIT_ICON_FALLBACK;
  const [width, height, , , path] = icon.icon;
  const drawn = Array.isArray(path) ? path.join(" ") : path;
  const side = Math.max(width, height) * 1.7;
  const x = (width - side) / 2;
  const y = (height - side) / 2;
  const round = side * 0.23;
  const rim = side * 0.025;
  const box = `x="${x}" y="${y}" width="${side}" height="${side}" rx="${round}"`;
  const shine = `<linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.26"/><stop offset="0.55" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.16"/></linearGradient>`;
  const edge = `<rect x="${x + rim / 2}" y="${y + rim / 2}" width="${side - rim}" height="${side - rim}" rx="${round - rim / 2}" fill="none" stroke="#ffffff" stroke-opacity="0.3" stroke-width="${rim}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${side} ${side}"><defs>${shine}</defs><rect ${box} fill="${color}"/><rect ${box} fill="url(#shine)"/><path fill="#ffffff" d="${drawn}"/>${edge}</svg>`;
  return dataUrl(svg);
}

export function kitFaceUrl(name: string): string {
  const letter = (/[\p{L}\p{N}]/u.exec(name)?.[0] ?? "?").toUpperCase();
  const tone = KIT_FACE_TONES[[...name].reduce((mixed, char) => (Math.imul(mixed, 31) + (char.codePointAt(0) ?? 0)) >>> 0, 7) % KIT_FACE_TONES.length] ?? KIT_FACE_TONES[0];
  const fill = `<linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tone[0]}"/><stop offset="1" stop-color="${tone[1]}"/></linearGradient>`;
  const glow = `<radialGradient id="glow" cx="0.5" cy="0.2" r="0.75"><stop offset="0" stop-color="#ffffff" stop-opacity="0.4"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>${fill}${glow}</defs><circle cx="32" cy="32" r="32" fill="url(#fill)"/><circle cx="32" cy="32" r="32" fill="url(#glow)"/><circle cx="32" cy="32" r="31.4" fill="none" stroke="#000000" stroke-opacity="0.08" stroke-width="1.2"/><text x="32" y="41.5" text-anchor="middle" font-family="-apple-system, Segoe UI, Helvetica, Arial, sans-serif" font-size="26" font-weight="500" fill="#262a33" fill-opacity="0.72">${letter.replace(/[<>&"']/g, "")}</text></svg>`;
  return dataUrl(svg);
}
