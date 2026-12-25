export const METHODS_FILE = "src/sdk/client/generated/methods.ts";

export const CLIENT_WORDS = ["call", "play", "finish", "close"] as const;

export interface FieldSchema {
  type?: string;
  enum?: readonly string[];
  items?: FieldSchema;
}

export interface SdkMethod {
  tool: string;
  path: readonly [string] | readonly [string, string];
  json: boolean;
  properties: Record<string, FieldSchema>;
  required: readonly string[];
}
