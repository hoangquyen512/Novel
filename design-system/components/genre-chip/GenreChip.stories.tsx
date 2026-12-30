import type { Meta, StoryObj } from "@storybook/react";
import { GenreChip } from "./GenreChip";

const meta: Meta<typeof GenreChip> = { title: "Story/GenreChip", component: GenreChip, tags: ["autodocs"] };
export default meta;
type Story = StoryObj<typeof GenreChip>;
export const Default: Story = { args: { children: "Lãng mạn" } };
export const Selected: Story = { args: { children: "Kiếm hiệp", selected: true } };
