import "../../widgetKit/jitless.ts";
import { App as HostApp, applyDocumentTheme, applyHostStyleVariables } from "@modelcontextprotocol/ext-apps";
import type { McpUiHostContext } from "@modelcontextprotocol/ext-apps";
import { Component, StrictMode } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Blocks } from "../../../../../vendor/hermesGenui/web/src/core/Blocks.tsx";
import { readBlocks } from "../../../../../vendor/hermesGenui/web/src/core/readBlocks.ts";
import { BlockActions } from "../../../../../vendor/hermesGenui/web/src/host/actions.ts";
import type { Actions } from "../../../../../vendor/hermesGenui/web/src/host/actions.ts";
import genuiCss from "../../../../../vendor/hermesGenui/web/src/styles/index.ts";
import { registerLogBlocks } from "./register.ts";

interface Payload {
  title?: string;
  subtitle?: string;
  blocks?: unknown[];
}

interface ToolAnswer {
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
  content?: { type: string; text?: string }[];
}

registerLogBlocks();

const style = document.createElement("style");
style.textContent = genuiCss;
document.head.appendChild(style);

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {}
  render() {
    if (this.state.error) return <div className="hb-blocks"><div className="hb-card">These blocks broke while drawing: {this.state.error.message}</div></div>;
    return this.props.children;
  }
}

const app = new HostApp({ name: "logBlocks", version: "1.0.0" }, {}, { autoResize: true });
const root = createRoot(document.getElementById("root") as HTMLElement);
const sent: string[] = ((window as unknown as { __logBlocksSent?: string[] }).__logBlocksSent = []);

let actions: Actions = { send: (text) => void sent.push(`send: ${text}`), fill: (text) => void sent.push(`fill: ${text}`) };

function hostActions(): void {
  const can = app.getHostCapabilities() ?? {};
  const say = (text: string) => void app.sendMessage({ role: "user", content: [{ type: "text", text }] }).catch(() => {});
  const tell = (text: string) => void app.updateModelContext({ content: [{ type: "text", text }] }).catch(() => {});
  actions = {
    send: can.message ? say : (text) => void sent.push(`send: ${text}`),
    fill: can.message ? say : can.updateModelContext ? tell : (text) => void sent.push(`fill: ${text}`),
  };
}

function draw(payload: Payload) {
  const blocks = readBlocks(payload.blocks ?? []);
  root.render(
    <StrictMode>
      <BlockActions.Provider value={actions}>
        <Boundary>
          <div className="logview logBlocks">
            {payload.title ? <div className="logBlocksHead"><div className="logBlocksTitle">{payload.title}</div>{payload.subtitle ? <div className="logBlocksSub">{payload.subtitle}</div> : null}</div> : null}
            <Blocks blocks={blocks} />
          </div>
        </Boundary>
      </BlockActions.Provider>
    </StrictMode>,
  );
}

function themed(context: McpUiHostContext | undefined) {
  if (context?.styles?.variables) applyHostStyleVariables(context.styles.variables);
  if (!context?.theme) return;
  applyDocumentTheme(context.theme);
  document.documentElement.style.colorScheme = context.theme;
  document.documentElement.classList.toggle("dark", context.theme === "dark");
}

app.ontoolresult = (result) => {
  const answer = result as ToolAnswer;
  if (answer.isError) {
    root.render(<div className="hb-blocks"><div className="hb-card">{(answer.content ?? []).map((part) => part.text ?? "").join("\n") || "The blocks were refused."}</div></div>);
    return;
  }
  draw((answer.structuredContent ?? {}) as Payload);
};
app.onhostcontextchanged = (context) => themed(context as McpUiHostContext);
app.onteardown = async () => ({});

const baked = document.getElementById("log:blocks-data")?.textContent;
if (baked) {
  const preview = JSON.parse(baked) as Payload & { theme?: "light" | "dark" };
  if (preview.theme) {
    document.documentElement.classList.toggle("dark", preview.theme === "dark");
    document.body.style.background = preview.theme === "dark" ? "#0f1115" : "#ffffff";
  }
  draw(preview);
} else {
  await app.connect();
  hostActions();
  themed(app.getHostContext());
}
