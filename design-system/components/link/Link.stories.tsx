import type { Meta, StoryObj } from "@storybook/react";
import { Link } from "./Link";

const meta: Meta<typeof Link> = {
  title: "Core/Link",
  component: Link,
  tags: ["autodocs"],
};
export default meta;
type Story = StoryObj<typeof Link>;

export const Default: Story = {
  args: { href: "#", children: "Xem toàn bộ chương" },
};
export const Muted: Story = {
  args: { href: "#", tone: "muted", children: "Quên mật khẩu?" },
};
