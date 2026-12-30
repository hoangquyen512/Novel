import type { Meta, StoryObj } from "@storybook/react";
import { ChapterNavigator } from "./ChapterNavigator";

const meta: Meta<typeof ChapterNavigator> = {
  title: "Reader/ChapterNavigator",
  component: ChapterNavigator,
  tags: ["autodocs"],
  args: { currentLabel: "Chương 12 / 128" },
};
export default meta;
type Story = StoryObj<typeof ChapterNavigator>;
export const Default: Story = {};
export const FirstChapter: Story = { args: { hasPrev: false } };
