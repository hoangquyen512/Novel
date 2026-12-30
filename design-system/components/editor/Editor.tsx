import * as React from "react";
import { cn } from "../../src/lib/cn";
import "./editor.css";

export function EditorToolbar({ children, className }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("ds-editor-toolbar", className)} data-testid="editor-toolbar" role="toolbar">
      {children}
    </div>
  );
}

export function EditorCanvas({
  children,
  inset = 0,
  className,
}: React.HTMLAttributes<HTMLDivElement> & { inset?: number }) {
  return (
    <div className={cn("ds-editor-canvas", className)} data-testid="editor-canvas" style={{ paddingBottom: inset }}>
      {children}
    </div>
  );
}

export type SaveState = "idle" | "saving" | "saved" | "error";

export function SaveStatusIndicator({
  state,
  savedAtLabel,
  onRetry,
}: {
  state: SaveState;
  savedAtLabel?: string;
  onRetry?: () => void;
}) {
  const text =
    state === "saving" ? "Đang lưu" : state === "error" ? "Lỗi lưu — thử lại" : state === "saved" ? `Đã lưu lúc ${savedAtLabel || ""}`.trim() : "Chưa có thay đổi";
  return (
    <p className={`ds-save ds-save--${state}`} data-testid="save-status" role="status">
      {text}
      {state === "error" && onRetry ? (
        <button type="button" className="ds-save__retry" onClick={onRetry}>
          Thử lại
        </button>
      ) : null}
    </p>
  );
}

export function WordCount({ count }: { count: number }) {
  return (
    <span className="ds-word-count" data-testid="word-count">
      {count.toLocaleString("vi-VN")} từ
    </span>
  );
}

export function Banner({
  tone = "info",
  children,
  testId = "banner",
}: {
  tone?: "info" | "warning";
  children: React.ReactNode;
  testId?: string;
}) {
  return (
    <div className={`ds-banner ds-banner--${tone}`} data-testid={testId} data-tone={tone} role="status">
      {children}
    </div>
  );
}

export function VersionHistoryPanel() {
  return (
    <aside className="ds-version-panel" data-testid="version-history-panel">
      <p>Lịch sử phiên bản chưa mở trong phiên bản này.</p>
    </aside>
  );
}
