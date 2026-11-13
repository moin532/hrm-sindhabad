import type { Metadata } from "next";
import MyAccount from "@/components/account/MyAccount";

export const metadata: Metadata = {
  title: "My account | Dannii",
  description: "Log in or register for your Dannii account.",
  alternates: { canonical: "/my-account" },
};

export default function MyAccountPage() {
  return <MyAccount />;
}
