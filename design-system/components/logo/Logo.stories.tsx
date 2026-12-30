import type { Meta, StoryObj } from "@storybook/react";
import { Logo } from "./Logo";

const meta: Meta<typeof Logo> = {
  title: "Brand/Logo",
  component: Logo,
  tags: ["autodocs"],
};
export default meta;
type Story = StoryObj<typeof Logo>;

export const Mark: Story = { args: { variant: "mark", size: "xl" } };
export const MarkOnDark: Story = {
  args: { variant: "mark", size: "xl", onDark: true },
  parameters: { backgrounds: { default: "dark" } },
};
export const Lockup: Story = { args: { variant: "lockup", size: "lg" } };
export const LockupDark: Story = { args: { variant: "lockup-dark", size: "lg" } };
export const Mascot: Story = { args: { variant: "mascot", size: "xl" } };
export const Favicon: Story = { args: { variant: "favicon", size: "md" } };
