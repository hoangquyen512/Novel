import type { Meta, StoryObj } from "@storybook/react";
import { StoryCard } from "./StoryCard";

const meta: Meta<typeof StoryCard> = {
  title: "Story/StoryCard",
  component: StoryCard,
  tags: ["autodocs"],
  args: {
    title: "Ánh Trăng Trên Phố Cổ",
    author: "QinQin",
    genres: ["Lãng mạn", "Đô thị"],
    status: "ongoing",
    chapterCount: 128,
  },
};
export default meta;
type Story = StoryObj<typeof StoryCard>;

export const Vertical: Story = { args: { layout: "vertical" } };
export const Horizontal: Story = { args: { layout: "horizontal", badgeVip: true } };
export const Compact: Story = { args: { layout: "compact" } };
