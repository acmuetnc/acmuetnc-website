import type { Metadata } from "next";
import { AdminForgotPasswordView } from "@/components/admin/admin-password-recovery";

export const metadata: Metadata = {
  title: "Forgot Password | Core Team Admin — ACM UET NC",
  description: "Request a Supabase password reset link for the ACM UET NC admin console.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminForgotPasswordPage() {
  return <AdminForgotPasswordView />;
}
