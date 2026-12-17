export type AdminRole =
  | "super_admin"
  | "treasurer"
  | "registration_desk"
  | "sponsor_viewer";

export type PaymentStatus =
  | "FREE_CONFIRMED"
  | "PROOF_SUBMITTED_PENDING_VERIFY"
  | "PAYMENT_VERIFIED"
  | "PAYMENT_REJECTED";

export type RegistrationSource = "ONLINE" | "ADMIN_MANUAL";

export type PaymentMethod = "ONLINE_TRANSFER" | "CASH" | "FREE" | "COMPED";

export type DiscountType =
  | "NONE"
  | "COUPON"
  | "MANUAL_OVERRIDE"
  | "COUPON_AND_OVERRIDE";

export type InquiryStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "ARCHIVED";

export type MembershipStatus =
  | "PENDING"
  | "SHORTLISTED"
  | "ACCEPTED"
  | "REJECTED";

export interface Database {
  public: {
    Tables: {
      event_registrations: {
        Row: {
          id: string;
          pass_code: string;
          submitted_at: string;
          event_id: string;
          event_name: string;
          category: string;
          track_id: string | null;
          track_label: string | null;
          fee_pkr: number;
          original_fee_pkr: number;
          discount_pkr: number;
          discount_type: DiscountType;
          coupon_code: string | null;
          registration_source: RegistrationSource;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          full_name: string;
          email: string;
          phone: string;
          university: string;
          roll_number: string;
          team_name: string | null;
          teammates: string[];
          game_tag: string | null;
          jazzcash_tid: string | null;
          jazzcash_sender: string | null;
          proof_storage_bucket: string | null;
          proof_storage_path: string | null;
          created_by: string | null;
          verified_by: string | null;
          verified_at: string | null;
          admin_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          pass_code: string;
          submitted_at?: string;
          event_id: string;
          event_name: string;
          category: string;
          track_id?: string | null;
          track_label?: string | null;
          fee_pkr?: number;
          original_fee_pkr?: number;
          discount_pkr?: number;
          discount_type?: DiscountType;
          coupon_code?: string | null;
          registration_source?: RegistrationSource;
          payment_method?: PaymentMethod;
          payment_status: PaymentStatus;
          full_name: string;
          email: string;
          phone: string;
          university: string;
          roll_number?: string;
          team_name?: string | null;
          teammates?: string[];
          game_tag?: string | null;
          jazzcash_tid?: string | null;
          jazzcash_sender?: string | null;
          proof_storage_bucket?: string | null;
          proof_storage_path?: string | null;
          created_by?: string | null;
          verified_by?: string | null;
          verified_at?: string | null;
          admin_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          pass_code?: string;
          submitted_at?: string;
          event_id?: string;
          event_name?: string;
          category?: string;
          track_id?: string | null;
          track_label?: string | null;
          fee_pkr?: number;
          original_fee_pkr?: number;
          discount_pkr?: number;
          discount_type?: DiscountType;
          coupon_code?: string | null;
          registration_source?: RegistrationSource;
          payment_method?: PaymentMethod;
          payment_status?: PaymentStatus;
          full_name?: string;
          email?: string;
          phone?: string;
          university?: string;
          roll_number?: string;
          team_name?: string | null;
          teammates?: string[];
          game_tag?: string | null;
          jazzcash_tid?: string | null;
          jazzcash_sender?: string | null;
          proof_storage_bucket?: string | null;
          proof_storage_path?: string | null;
          created_by?: string | null;
          verified_by?: string | null;
          verified_at?: string | null;
          admin_notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      contact_inquiries: {
        Row: {
          id: string;
          ticket_code: string;
          submitted_at: string;
          topic: string;
          routed_desk: string;
          full_name: string;
          email: string;
          phone: string | null;
          organization: string;
          message: string;
          status: InquiryStatus;
          email_delivered: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          ticket_code: string;
          submitted_at?: string;
          topic: string;
          routed_desk: string;
          full_name: string;
          email: string;
          phone?: string | null;
          organization: string;
          message: string;
          status?: InquiryStatus;
          email_delivered?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          ticket_code?: string;
          submitted_at?: string;
          topic?: string;
          routed_desk?: string;
          full_name?: string;
          email?: string;
          phone?: string | null;
          organization?: string;
          message?: string;
          status?: InquiryStatus;
          email_delivered?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      membership_applications: {
        Row: {
          id: string;
          member_code: string;
          submitted_at: string;
          wing: string;
          wing_label: string;
          full_name: string;
          email: string;
          phone: string;
          roll_number: string;
          department: string;
          semester: string;
          portfolio_url: string | null;
          motivation: string;
          status: MembershipStatus;
          email_delivered: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          member_code: string;
          submitted_at?: string;
          wing: string;
          wing_label: string;
          full_name: string;
          email: string;
          phone: string;
          roll_number: string;
          department: string;
          semester: string;
          portfolio_url?: string | null;
          motivation: string;
          status?: MembershipStatus;
          email_delivered?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          member_code?: string;
          submitted_at?: string;
          wing?: string;
          wing_label?: string;
          full_name?: string;
          email?: string;
          phone?: string;
          roll_number?: string;
          department?: string;
          semester?: string;
          portfolio_url?: string | null;
          motivation?: string;
          status?: MembershipStatus;
          email_delivered?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_configs: {
        Row: {
          key: string;
          data: unknown;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          key: string;
          data: unknown;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          data?: unknown;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_user_roles: {
        Row: {
          id: string;
          user_id: string | null;
          email: string;
          role: AdminRole;
          display_name: string | null;
          sponsored_game_ids: string[];
          active: boolean;
          granted_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          email: string;
          role: AdminRole;
          display_name?: string | null;
          sponsored_game_ids?: string[];
          active?: boolean;
          granted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string | null;
          email?: string;
          role?: AdminRole;
          display_name?: string | null;
          sponsored_game_ids?: string[];
          active?: boolean;
          granted_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
