import * as React from "react";
import { cn } from "../../src/lib/cn";
import { Button } from "../button/Button";
import type { ReaderFont, ReaderTheme } from "../reader-view/ReaderView";
import "./reader-settings.css";

export interface ReaderSettingsValue {
  theme: ReaderTheme;
  fontSize: "sm" | "md" | "lg" | "xl" | "2xl";
  fontFamily: ReaderFont;
  lineHeight: "snug" | "reader" | "loose";
}

export interface ReaderSettingsPanelProps extends Omit<React.HTMLAttributes<HTMLElement>, "onChange"> {
  open?: boolean;
  value: ReaderSettingsValue;
  onChange: (next: ReaderSettingsValue) => void;
  onClose?: () => void;
  testId?: string;
}

export function ReaderSettingsPanel({
  open = true,
  value,
  onChange,
  onClose,
  className,
  testId = "reader-settings",
  ...props
}: ReaderSettingsPanelProps) {
  if (!open) return null;
  const set = <K extends keyof ReaderSettingsValue>(key: K, v: ReaderSettingsValue[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <aside
      className={cn("ds-reader-settings", className)}
      data-testid={testId}
      aria-label="Cài đặt đọc"
      {...props}
    >
      <div className="ds-reader-settings__head">
        <h2>Cài đặt đọc</h2>
        <Button variant="icon" aria-label="Đóng" onClick={onClose} testId="reader-settings-close">
          ×
        </Button>
      </div>

      <fieldset className="ds-reader-settings__group">
        <legend>Nền</legend>
        <div className="ds-reader-settings__row">
          {(["light", "dark", "sepia"] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={cn("ds-reader-settings__swatch", `ds-reader-settings__swatch--${t}`, value.theme === t && "is-active")}
              onClick={() => set("theme", t)}
              aria-pressed={value.theme === t}
              data-testid={`reader-settings-theme-${t}`}
            >
              {t === "light" ? "Sáng" : t === "dark" ? "Tối" : "Sepia"}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="ds-reader-settings__group">
        <legend>Cỡ chữ</legend>
        <div className="ds-reader-settings__row">
          {(["sm", "md", "lg", "xl", "2xl"] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={cn("ds-reader-settings__chip", value.fontSize === s && "is-active")}
              onClick={() => set("fontSize", s)}
              aria-pressed={value.fontSize === s}
              data-testid={`reader-settings-size-${s}`}
            >
              {s}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="ds-reader-settings__group">
        <legend>Font</legend>
        <div className="ds-reader-settings__row">
          {(
            [
              ["literata", "Literata"],
              ["crimson", "Crimson"],
              ["system", "Hệ thống"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={cn("ds-reader-settings__chip", value.fontFamily === id && "is-active")}
              onClick={() => set("fontFamily", id)}
              aria-pressed={value.fontFamily === id}
              data-testid={`reader-settings-font-${id}`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="ds-reader-settings__group">
        <legend>Giãn dòng</legend>
        <div className="ds-reader-settings__row">
          {(
            [
              ["snug", "Chật"],
              ["reader", "Vừa"],
              ["loose", "Rộng"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={cn("ds-reader-settings__chip", value.lineHeight === id && "is-active")}
              onClick={() => set("lineHeight", id)}
              aria-pressed={value.lineHeight === id}
              data-testid={`reader-settings-leading-${id}`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
    </aside>
  );
}
