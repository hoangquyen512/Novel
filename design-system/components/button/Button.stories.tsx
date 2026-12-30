import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "./Button";

const meta: Meta<typeof Button> = {
  title: "Core/Button",
  component: Button,
  tags: ["autodocs"],
  args: { children: "Đọc tiếp" },
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Primary: Story = { args: { variant: "primary" } };
export const Secondary: Story = { args: { variant: "secondary", children: "Theo dõi" } };
export const Ghost: Story = { args: { variant: "ghost", children: "Hủy" } };
export const Danger: Story = { args: { variant: "danger", children: "Xóa chương" } };
export const Loading: Story = { args: { loading: true, children: "Đang lưu" } };
export const Disabled: Story = { args: { disabled: true } };
export const Icon: Story = {
  args: { variant: "icon", children: "⚙", "aria-label": "Cài đặt" },
};
