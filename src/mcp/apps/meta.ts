export interface AppCsp {
  connectDomains: string[];
  resourceDomains: string[];
  frameDomains?: string[];
}

export interface AntigravityEntrypoint {
  type: "aux_pane" | "global";
  title: string;
}

export interface AppToolMetaOptions {
  visibility?: ("model" | "app")[];
  invoking?: string;
  invoked?: string;
  entrypoints?: readonly AntigravityEntrypoint[];
}

export function appToolMeta(resourceUri: string, options: AppToolMetaOptions = {}): Record<string, unknown> {
  const appOnly = options.visibility !== undefined && !options.visibility.includes("model");
  return {
    ui: { resourceUri, ...(options.visibility ? { visibility: options.visibility } : {}) },
    "ui/resourceUri": resourceUri,
    ...(options.entrypoints?.length ? { "com.google.antigravity/ui": { entrypoints: options.entrypoints } } : {}),
    ...(appOnly ? {} : { "openai/outputTemplate": resourceUri }),
    "openai/widgetAccessible": true,
    ...(options.invoking ? { "openai/toolInvocation/invoking": options.invoking } : {}),
    ...(options.invoked ? { "openai/toolInvocation/invoked": options.invoked } : {}),
  };
}

export function appResourceMeta(csp: AppCsp, prefersBorder: boolean, description: string): Record<string, unknown> {
  return {
    ui: { csp, prefersBorder },
    "openai/widgetDescription": description,
    "openai/widgetPrefersBorder": prefersBorder,
    "openai/widgetCSP": { connect_domains: csp.connectDomains, resource_domains: csp.resourceDomains, ...(csp.frameDomains ? { frame_domains: csp.frameDomains } : {}) },
  };
}
