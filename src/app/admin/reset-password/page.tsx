import type { Metadata } from "next";
import { AdminResetPasswordView } from "@/components/admin/admin-password-recovery";

export const metadata: Metadata = {
  title: "Reset Password | Core Team Admin — ACM UET NC",
  description: "Set a new password for your ACM UET NC admin console account.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminResetPasswordPage() {
  return <AdminResetPasswordView />;
}
