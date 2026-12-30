import type { Meta, StoryObj } from "@storybook/react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./Tabs";

const meta: Meta<typeof Tabs> = {
  title: "Core/Tabs",
  component: Tabs,
  tags: ["autodocs"],
};
export default meta;
type Story = StoryObj<typeof Tabs>;

export const Basic: Story = {
  render: () => (
    <Tabs defaultValue="fetch" style={{ width: 360 }}>
      <TabsList>
        <TabsTrigger value="fetch">Tải về</TabsTrigger>
        <TabsTrigger value="change">Đổi ver</TabsTrigger>
        <TabsTrigger value="export">Xuất</TabsTrigger>
      </TabsList>
      <TabsContent value="fetch">Dán URL truyện để tải.</TabsContent>
      <TabsContent value="change">Đổi tên nhân vật / phiên bản.</TabsContent>
      <TabsContent value="export">Xuất EPUB, PDF, TXT.</TabsContent>
    </Tabs>
  ),
};
