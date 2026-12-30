import type { Meta, StoryObj } from "@storybook/react";
import { ResumeBanner } from "./ResumeBanner";

const meta: Meta<typeof ResumeBanner> = {
  title: "Reader/ResumeBanner",
  component: ResumeBanner,
  tags: ["autodocs"],
  args: {
    chapterLabel: "Chương 12 — Thư chưa gửi",
    progressLabel: "đã đọc 42%",
    onResume: () => undefined,
    onDismiss: () => undefined,
  },
};
export default meta;
type Story = StoryObj<typeof ResumeBanner>;
export const Default: Story = {};
