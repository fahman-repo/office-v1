import type { Metadata } from "next";
import { SettingsPage } from "./settings-page";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your account preferences and workspace configuration.",
};

export default function Page() {
  return <SettingsPage />;
}
