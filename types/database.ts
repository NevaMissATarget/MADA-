/**
 * Hand-written database types for MADA, mirroring supabase/schema.sql.
 * (Regenerate with the Supabase CLI later if the schema grows:
 *   npx supabase gen types typescript --project-id <ref> > types/database.ts)
 */

export type UserRole = "buyer" | "vendor" | "admin";
export type StallStatus = "open" | "closed" | "auction";
export type CatchStatus = "available" | "reserved" | "sold";
export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "seated"
  | "cancelled"
  | "completed";
export type LedgerEntryType = "donation" | "distribution" | "purchase";

export type StallService = {
  id: string;
  name_en: string;
  name_ar: string;
  price_aed: number;
  unit: "per_kg" | "flat";
};

export type Profile = {
  id: string; // mirrors auth.users.id
  full_name: string | null;
  role: UserRole;
  phone: string | null;
  locale: "en" | "ar";
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export type Stall = {
  id: string;
  code: string; // mono stall number, e.g. "ST-01"
  name_en: string;
  name_ar: string;
  zone: string; // market zone, e.g. "A1"
  vendor_id: string | null; // profiles.id of the vendor who operates it
  latitude: number;
  longitude: number;
  maps_url?: string | null; // vendor-selected Google Maps share link, public to buyers
  is_demonstration?: boolean;
  photos?: Array<{ url: string; path?: string; uploaded_at?: string }>;
  photo_consent_at?: string | null;
  photo_consent_by?: string | null;
  hours_confirmed_at?: string | null;
  hours_confirmed_by?: string | null;
  contact_verification_status?: "unsubmitted" | "pending" | "approved" | "rejected";
  has_contact_number?: boolean;
  contact_verification_requested_at?: string | null;
  contact_verified_at?: string | null;
  contact_review_note?: string | null;
  status: StallStatus;
  quota_kg_daily: number | null;
  phone: string | null;
  hours_en: string; // e.g. "06:00–14:00 · Sat–Thu"
  hours_ar: string;
  vip_contacts: string | null; // private VIP buyer list (vendor hub setup)
  vip_alert_active: boolean; // terracotta radar pulse on the harbor map
  vip_alert_at: string | null;
  services?: StallService[]; // optional add-on services (cleaning, filleting, ice pack)
  created_at: string;
  updated_at: string;
}

export type Catch = {
  id: string;
  stall_id: string;
  species_en: string;
  species_ar: string;
  quantity_kg: number;
  price_per_kg_aed: number;
  grade: "A" | "B" | "C";
  caught_on: string; // date
  auction_slot: string | null; // e.g. "sunrise", "noon", "sunset"
  photo_url: string | null;
  notes_en: string | null; // AI-parsed vendor note (EN)
  notes_ar: string | null;
  is_vip: boolean; // surfaced by the "VIP catch" filter
  status: CatchStatus;
  created_at: string;
}

export type VipReservation = {
  id: string;
  stall_id: string;
  guest_id: string | null; // profiles.id; null for walk-ins recorded by the vendor
  guest_name: string;
  guest_phone: string | null;
  reservation_date: string; // date
  time_slot: "sunrise" | "noon" | "sunset";
  party_size: number;
  status: ReservationStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type RedCrescentLedgerEntry = {
  id: string;
  entry_type: LedgerEntryType;
  donor_id: string | null; // profiles.id; null for anonymous donors
  beneficiary: string | null;
  amount_aed: number | null;
  weight_kg: number | null;
  species: string | null;
  reference: string; // human-readable, e.g. "RC-2026-00042"
  occurred_at: string;
  notes: string | null;
  created_at: string;
}

export type EscrowStatus = "reserved" | "completed" | "cancelled" | "no_show_penalty";
export type NotificationChannel = "whatsapp" | "sms" | "log";

export type VipLotReservation = {
  id: string;
  reference: string; // e.g. "VLR-7F3A2C"
  catch_id: string;
  stall_id: string;
  buyer_id: string | null; // profiles.id; null for walk-ins recorded by the vendor
  buyer_name: string;
  buyer_phone: string | null;
  total_price_aed: number;
  penalty_aed: number; // 0 until a late cancel / no-show charges 50%
  pickup_deadline: string; // reserved_at + 30 minutes
  status: EscrowStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type VipNotification = {
  id: string;
  stall_id: string;
  contact: string; // phone/WhatsApp from the stall's saved VIP list
  channel: NotificationChannel;
  message: string;
  created_at: string;
};

export type VendorReview = {
  id: string;
  stall_id: string;
  buyer_id: string;
  rating: number;
  comment: string;
  created_at: string;
  updated_at: string;
};


export type EnquiryStatus = "new" | "in_progress" | "responded" | "closed";
export type EnquiryMessageRole = "buyer" | "vendor";
export type Enquiry = {
  id: string;
  reference_number: number | string;
  buyer_id: string;
  vendor_id: string;
  stall_id: string;
  catch_id: string | null;
  listing_snapshot: Record<string, unknown>;
  initial_message: string;
  status: EnquiryStatus;
  created_at: string;
  updated_at: string;
};
export type EnquiryMessage = {
  id: string;
  enquiry_id: string;
  author_id: string;
  author_role: EnquiryMessageRole;
  body: string;
  created_at: string;
};

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Partial<Profile>;
        Update: Partial<Profile>;
        Relationships: [];
      };
      stalls: {
        Row: Stall;
        Insert: Partial<Stall>;
        Update: Partial<Stall>;
        Relationships: [];
      };
      vendor_reviews: {
        Row: VendorReview;
        Insert: Partial<VendorReview>;
        Update: Partial<VendorReview>;
        Relationships: [];
      };
      enquiries: {
        Row: Enquiry;
        Insert: Partial<Enquiry>;
        Update: Partial<Enquiry>;
        Relationships: [];
      };
      enquiry_messages: {
        Row: EnquiryMessage;
        Insert: Partial<EnquiryMessage>;
        Update: Partial<EnquiryMessage>;
        Relationships: [];
      };
      catches: {
        Row: Catch;
        Insert: Partial<Catch>;
        Update: Partial<Catch>;
        Relationships: [];
      };
      vip_reservations: {
        Row: VipReservation;
        Insert: Partial<VipReservation>;
        Update: Partial<VipReservation>;
        Relationships: [];
      };
      vip_lot_reservations: {
        Row: VipLotReservation;
        Insert: Partial<VipLotReservation>;
        Update: Partial<VipLotReservation>;
        Relationships: [];
      };
      vip_notifications: {
        Row: VipNotification;
        Insert: Partial<VipNotification>;
        Update: Partial<VipNotification>;
        Relationships: [];
      };
      red_crescent_ledger: {
        Row: RedCrescentLedgerEntry;
        Insert: Partial<RedCrescentLedgerEntry>;
        Update: Partial<RedCrescentLedgerEntry>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_enquiry_message: {
        Args: {
          p_enquiry_id: string;
          p_author_id: string;
          p_author_role: EnquiryMessageRole;
          p_body: string;
        };
        Returns: EnquiryMessage;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
