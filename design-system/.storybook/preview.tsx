import type { Preview } from "@storybook/react";
import "../tokens/build/tokens.css";
import "./preview.css";

const preview: Preview = {
  parameters: {
    layout: "centered",
    controls: { matchers: { color: /(background|color)$/i } },
    backgrounds: { disable: true },
  },
  globalTypes: {
    theme: {
      description: "UI theme",
      defaultValue: "light",
      toolbar: {
        title: "Theme",
        icon: "circlehollow",
        items: [
          { value: "dark", title: "Dark" },
          { value: "light", title: "Light" },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (Story, context) => {
      const theme = context.globals.theme || "light";
      if (typeof document !== "undefined") {
        document.documentElement.setAttribute("data-theme", theme);
        document.body.style.background = "var(--color-surface-canvas)";
        document.body.style.color = "var(--color-text-primary)";
        document.body.style.fontFamily = "var(--font-ui)";
      }
      return (
        <div data-theme={theme} style={{ padding: 16, minWidth: 280 }}>
          <Story />
        </div>
      );
    },
  ],
};

export default preview;
