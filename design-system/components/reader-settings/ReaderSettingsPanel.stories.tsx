import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { ReaderSettingsPanel, type ReaderSettingsValue } from "./ReaderSettingsPanel";

const meta: Meta<typeof ReaderSettingsPanel> = {
  title: "Reader/ReaderSettingsPanel",
  component: ReaderSettingsPanel,
  tags: ["autodocs"],
};
export default meta;
type Story = StoryObj<typeof ReaderSettingsPanel>;

export const Basic: Story = {
  render: () => {
    const [value, setValue] = useState<ReaderSettingsValue>({
      theme: "dark",
      fontSize: "lg",
      fontFamily: "literata",
      lineHeight: "reader",
    });
    return <ReaderSettingsPanel value={value} onChange={setValue} onClose={() => undefined} />;
  },
};
