import type { Meta, StoryObj } from "@storybook/react";
import { ReadingProgress } from "./ReadingProgress";

const meta: Meta<typeof ReadingProgress> = {
  title: "Reader/ReadingProgress",
  component: ReadingProgress,
  tags: ["autodocs"],
  args: { value: 42 },
  decorators: [(S) => <div style={{ width: 320 }}><S /></div>],
};
export default meta;
type Story = StoryObj<typeof ReadingProgress>;
export const Mid: Story = {};
