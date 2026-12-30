import type { Meta, StoryObj } from "@storybook/react";
import { ReaderToolbar } from "./ReaderToolbar";

const meta: Meta<typeof ReaderToolbar> = {
  title: "Reader/ReaderToolbar",
  component: ReaderToolbar,
  tags: ["autodocs"],
  args: {
    storyTitle: "Ánh Trăng Trên Phố Cổ",
    chapterTitle: "Chương 12 — Thư chưa gửi",
  },
};
export default meta;
type Story = StoryObj<typeof ReaderToolbar>;
export const Default: Story = {};
export const Hidden: Story = { args: { hidden: true } };
