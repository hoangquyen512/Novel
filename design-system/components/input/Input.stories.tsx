import type { Meta, StoryObj } from "@storybook/react";
import { Input } from "./Input";

const meta: Meta<typeof Input> = {
  title: "Core/Input",
  component: Input,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Input>;

export const Default: Story = {
  args: { placeholder: "Tiêu đề truyện", "aria-label": "Tiêu đề truyện" },
};
export const Error: Story = {
  args: {
    error: true,
    defaultValue: "a",
    "aria-label": "Email",
    "aria-describedby": "err",
  },
  render: (args) => (
    <div style={{ width: 320 }}>
      <Input {...args} />
      <p id="err" style={{ color: "var(--color-text-danger)", fontSize: 12, marginTop: 6 }}>
        Email không hợp lệ
      </p>
    </div>
  ),
};
export const Disabled: Story = {
  args: { disabled: true, placeholder: "Không chỉnh sửa", "aria-label": "Disabled" },
};
