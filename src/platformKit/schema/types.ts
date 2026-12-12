import type { Platform } from "../../cli/runner/helpers/platforms.ts";
import type { ToolEffect } from "../../cli/runner/types.ts";

export const SCHEMA_FILE = "schema.yaml";
export const TREG_REPO = "superdesigndev/treg";

export const FIELD_TYPES = ["string", "integer", "number", "boolean", "array", "object"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const ACTION_EFFECTS: readonly ToolEffect[] = ["read", "write", "delete", "browser", "spend"];

export const ACTION_KINDS = ["account", "publicRead"] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

export const TREG_BALANCE = "tregBalance";

export const FACEBOOK_SESSION_COOKIES: readonly string[] = ["c_user", "xs"];

export const TREG_PLATFORM_NAMES: Readonly<Partial<Record<Platform, string>>> = {
  twitter: "x",
  facebook: "facebook",
  instagram: "instagram",
  tiktok: "tiktok",
  reddit: "reddit",
  linkedin: "linkedin",
  youtube: "youtube",
  slack: "slack",
};

export interface SchemaField {
  type: FieldType;
  required?: boolean;
}

export interface AccountAction {
  tool: string;
  kind: "account";
  effect: ToolEffect;
  fills?: string;
}

export interface PublicRead {
  kind: "publicRead";
  contract: boolean;
  thing?: string;
  identity?: string[][];
  fields?: Record<string, SchemaField>;
  fieldsFrom?: Record<string, string>;
  providers: string[];
}

export interface TregPart {
  repo: string;
  commit: string;
  platform: string | null;
  reads: Record<string, PublicRead>;
}

export interface PlatformSchema {
  platform: Platform;
  actions: AccountAction[];
  treg: TregPart;
}

export interface SessionNeeds {
  cookies: string[];
  storage: string[];
}

export interface ActionView extends AccountAction {
  needs: SessionNeeds;
}

export interface ReadView extends PublicRead {
  capability: string;
  needs: typeof TREG_BALANCE;
}

export interface PlatformSchemaView {
  platform: Platform;
  label: string;
  session: SessionNeeds;
  treg: { repo: string; commit: string; platform: string | null };
  actions: ActionView[];
  reads: ReadView[];
}

export interface ThingView {
  platform: Platform;
  thing: string;
  reads: ReadView[];
}

export const SCHEMA_ERRORS = ["schemaMissing", "schemaInvalid", "schemaThingUnknown"] as const;
export type SchemaErrorCode = (typeof SCHEMA_ERRORS)[number];
