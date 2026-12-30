/**
 * Generated from the hosted Supabase schema (supabase gen types typescript --remote
 * --schema public). Do not edit by hand; regenerate after each migration.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          city: string
          contact_name: string
          country_code: string
          created_at: string
          email: string | null
          id: string
          is_default: boolean
          label: string
          lat: number | null
          line1: string
          line2: string | null
          lng: number | null
          organization_id: string | null
          phone: string
          postal_code: string | null
          region: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city: string
          contact_name: string
          country_code: string
          created_at?: string
          email?: string | null
          id?: string
          is_default?: boolean
          label?: string
          lat?: number | null
          line1: string
          line2?: string | null
          lng?: number | null
          organization_id?: string | null
          phone: string
          postal_code?: string | null
          region?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          city?: string
          contact_name?: string
          country_code?: string
          created_at?: string
          email?: string | null
          id?: string
          is_default?: boolean
          label?: string
          lat?: number | null
          line1?: string
          line2?: string | null
          lng?: number | null
          organization_id?: string | null
          phone?: string
          postal_code?: string | null
          region?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      api_idempotency: {
        Row: {
          created_at: string
          idem_key: string
          key_id: string
          method: string
          path: string
          request_hash: string
          response: Json | null
          status: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          idem_key: string
          key_id: string
          method: string
          path: string
          request_hash: string
          response?: Json | null
          status?: number | null
        }
        Update: {
          created_at?: string
          idem_key?: string
          key_id?: string
          method?: string
          path?: string
          request_hash?: string
          response?: Json | null
          status?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "api_idempotency_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          created_at: string
          created_by: string
          id: string
          key_hash: string
          last_used_at: string | null
          mode: string
          name: string
          organization_id: string
          prefix: string
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          key_hash: string
          last_used_at?: string | null
          mode: string
          name: string
          organization_id: string
          prefix: string
          revoked_at?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          key_hash?: string
          last_used_at?: string | null
          mode?: string
          name?: string
          organization_id?: string
          prefix?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      api_quotes: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          mode: string
          options: NonNullable<Json>
          organization_id: string
          request: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          mode: string
          options: NonNullable<Json>
          organization_id: string
          request: NonNullable<Json>
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          mode?: string
          options?: NonNullable<Json>
          organization_id?: string
          request?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "api_quotes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      api_rate_counters: {
        Row: {
          hits: number
          key_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          hits?: number
          key_id: string
          window_start: string
        }
        Update: {
          hits?: number
          key_id?: string
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_rate_counters_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_request_logs: {
        Row: {
          created_at: string
          duration_ms: number
          error_code: string | null
          id: number
          ip: string | null
          key_id: string | null
          method: string
          mode: string
          organization_id: string
          path: string
          request_id: string
          status: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms: number
          error_code?: string | null
          id?: never
          ip?: string | null
          key_id?: string | null
          method: string
          mode: string
          organization_id: string
          path: string
          request_id: string
          status: number
        }
        Update: {
          created_at?: string
          duration_ms?: number
          error_code?: string | null
          id?: never
          ip?: string | null
          key_id?: string | null
          method?: string
          mode?: string
          organization_id?: string
          path?: string
          request_id?: string
          status?: number
        }
        Relationships: [
          {
            foreignKeyName: "api_request_logs_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_request_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      api_sandbox_shipments: {
        Row: {
          cancelled_at: string | null
          client_reference: string | null
          created_at: string
          currency: string
          destination_city_id: string
          id: string
          organization_id: string
          origin_city_id: string
          request: NonNullable<Json>
          status: string
          tier: string
          total_minor: number
          tracking_id: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          client_reference?: string | null
          created_at?: string
          currency: string
          destination_city_id: string
          id?: string
          organization_id: string
          origin_city_id: string
          request: NonNullable<Json>
          status?: string
          tier: string
          total_minor: number
          tracking_id: string
        }
        Update: {
          cancelled_at?: string | null
          client_reference?: string | null
          created_at?: string
          currency?: string
          destination_city_id?: string
          id?: string
          organization_id?: string
          origin_city_id?: string
          request?: NonNullable<Json>
          status?: string
          tier?: string
          total_minor?: number
          tracking_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_sandbox_shipments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_roles: Database["public"]["Enums"]["app_role"][]
          after: Json | null
          before: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          ip: unknown
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_roles?: Database["public"]["Enums"]["app_role"][]
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          ip?: unknown
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_roles?: Database["public"]["Enums"]["app_role"][]
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          ip?: unknown
          user_agent?: string | null
        }
        Relationships: []
      }
      auth_events: {
        Row: {
          created_at: string
          email: string | null
          event: string
          id: number
          ip: unknown
          meta: NonNullable<Json>
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          event: string
          id?: never
          ip?: unknown
          meta?: NonNullable<Json>
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          event?: string
          id?: never
          ip?: unknown
          meta?: NonNullable<Json>
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      balance_charges: {
        Row: {
          amount_minor: number
          checkout_url: string | null
          collected_by: string | null
          created_at: string
          currency: string
          id: string
          measurement_id: string
          paid_at: string | null
          provider: string | null
          provider_transaction_id: string | null
          reference: string
          shipment_id: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          checkout_url?: string | null
          collected_by?: string | null
          created_at?: string
          currency: string
          id?: string
          measurement_id: string
          paid_at?: string | null
          provider?: string | null
          provider_transaction_id?: string | null
          reference: string
          shipment_id: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_minor?: number
          checkout_url?: string | null
          collected_by?: string | null
          created_at?: string
          currency?: string
          id?: string
          measurement_id?: string
          paid_at?: string | null
          provider?: string | null
          provider_transaction_id?: string | null
          reference?: string
          shipment_id?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "balance_charges_measurement_id_fkey"
            columns: ["measurement_id"]
            isOneToOne: true
            referencedRelation: "shipment_measurements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "balance_charges_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          body_mdx: string | null
          category: string
          cover_alt: string
          cover_image: string
          created_at: string
          excerpt: string
          is_published: boolean
          placeholder: boolean
          published_at: string
          read_minutes: number
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body_mdx?: string | null
          category: string
          cover_alt: string
          cover_image: string
          created_at?: string
          excerpt: string
          is_published?: boolean
          placeholder?: boolean
          published_at: string
          read_minutes: number
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          body_mdx?: string | null
          category?: string
          cover_alt?: string
          cover_image?: string
          created_at?: string
          excerpt?: string
          is_published?: boolean
          placeholder?: boolean
          published_at?: string
          read_minutes?: number
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      booking_batch_rows: {
        Row: {
          amount_minor: number
          batch_id: string
          quote_id: string
          row_no: number
          shipment_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          batch_id: string
          quote_id: string
          row_no: number
          shipment_id?: string | null
        }
        Update: {
          amount_minor?: number
          batch_id?: string
          quote_id?: string
          row_no?: number
          shipment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_batch_rows_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "booking_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_batch_rows_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: true
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_batch_rows_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_batches: {
        Row: {
          checkout_url: string | null
          created_at: string
          created_by: string
          currency: string
          file_name: string | null
          id: string
          organization_id: string
          paid_at: string | null
          payment_method: string
          provider: string | null
          reference: string
          row_count: number
          status: string
          total_minor: number
        }
        ComputedFields: never
        Insert: {
          checkout_url?: string | null
          created_at?: string
          created_by: string
          currency: string
          file_name?: string | null
          id?: string
          organization_id: string
          paid_at?: string | null
          payment_method: string
          provider?: string | null
          reference: string
          row_count: number
          status?: string
          total_minor: number
        }
        Update: {
          checkout_url?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          file_name?: string | null
          id?: string
          organization_id?: string
          paid_at?: string | null
          payment_method?: string
          provider?: string | null
          reference?: string
          row_count?: number
          status?: string
          total_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_batches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_drafts: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          organization_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          organization_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          organization_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_drafts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      business_leads: {
        Row: {
          company: string
          created_at: string
          email: string
          id: string
          lanes: string | null
          message: string | null
          monthly_volume: string
          name: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          email: string
          id?: string
          lanes?: string | null
          message?: string | null
          monthly_volume: string
          name: string
          phone?: string | null
        }
        Update: {
          company?: string
          created_at?: string
          email?: string
          id?: string
          lanes?: string | null
          message?: string | null
          monthly_volume?: string
          name?: string
          phone?: string | null
        }
        Relationships: []
      }
      buy_ship_events: {
        Row: {
          actor_id: string | null
          created_at: string
          id: number
          note: string | null
          request_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: never
          note?: string | null
          request_id: string
          status: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: never
          note?: string | null
          request_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "buy_ship_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "buy_ship_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      buy_ship_fee_rules: {
        Row: {
          currency: string
          flat_fee_minor: number
          is_placeholder: boolean
          min_fee_minor: number
          percent_bps: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          currency: string
          flat_fee_minor?: number
          is_placeholder?: boolean
          min_fee_minor: number
          percent_bps: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          currency?: string
          flat_fee_minor?: number
          is_placeholder?: boolean
          min_fee_minor?: number
          percent_bps?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      buy_ship_items: {
        Row: {
          description: string
          id: string
          options: string | null
          position: number
          price_currency: string
          product_url: string
          quantity: number
          request_id: string
          unit_price_minor: number
        }
        ComputedFields: never
        Insert: {
          description: string
          id?: string
          options?: string | null
          position?: number
          price_currency: string
          product_url: string
          quantity: number
          request_id: string
          unit_price_minor: number
        }
        Update: {
          description?: string
          id?: string
          options?: string | null
          position?: number
          price_currency?: string
          product_url?: string
          quantity?: number
          request_id?: string
          unit_price_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "buy_ship_items_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "buy_ship_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      buy_ship_requests: {
        Row: {
          cancel_reason: string | null
          checkout_url: string | null
          created_at: string
          currency: string
          customer_note: string | null
          delivery_address: NonNullable<Json>
          destination_city_id: string
          duties_estimate_minor: number | null
          fee_rule: Json | null
          id: string
          inbound_tracking: string | null
          item_cost_minor: number | null
          paid_at: string | null
          payment_provider: string | null
          payment_reference: string | null
          provider_transaction_id: string | null
          quote_expires_at: string | null
          quote_note: string | null
          quoted_at: string | null
          quoted_by: string | null
          reference: string
          refunded_at: string | null
          service_fee_minor: number | null
          shipment_id: string | null
          shipping_minor: number | null
          status: string
          store_order_ref: string | null
          total_minor: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          checkout_url?: string | null
          created_at?: string
          currency: string
          customer_note?: string | null
          delivery_address: NonNullable<Json>
          destination_city_id: string
          duties_estimate_minor?: number | null
          fee_rule?: Json | null
          id?: string
          inbound_tracking?: string | null
          item_cost_minor?: number | null
          paid_at?: string | null
          payment_provider?: string | null
          payment_reference?: string | null
          provider_transaction_id?: string | null
          quote_expires_at?: string | null
          quote_note?: string | null
          quoted_at?: string | null
          quoted_by?: string | null
          reference?: string
          refunded_at?: string | null
          service_fee_minor?: number | null
          shipment_id?: string | null
          shipping_minor?: number | null
          status?: string
          store_order_ref?: string | null
          total_minor?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_reason?: string | null
          checkout_url?: string | null
          created_at?: string
          currency?: string
          customer_note?: string | null
          delivery_address?: NonNullable<Json>
          destination_city_id?: string
          duties_estimate_minor?: number | null
          fee_rule?: Json | null
          id?: string
          inbound_tracking?: string | null
          item_cost_minor?: number | null
          paid_at?: string | null
          payment_provider?: string | null
          payment_reference?: string | null
          provider_transaction_id?: string | null
          quote_expires_at?: string | null
          quote_note?: string | null
          quoted_at?: string | null
          quoted_by?: string | null
          reference?: string
          refunded_at?: string | null
          service_fee_minor?: number | null
          shipment_id?: string | null
          shipping_minor?: number | null
          status?: string
          store_order_ref?: string | null
          total_minor?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buy_ship_requests_destination_city_id_fkey"
            columns: ["destination_city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buy_ship_requests_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      canned_replies: {
        Row: {
          body: string
          id: string
          is_active: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          id?: string
          is_active?: boolean
          title: string
        }
        Update: {
          body?: string
          id?: string
          is_active?: boolean
          title?: string
        }
        Relationships: []
      }
      cities: {
        Row: {
          country_code: string
          id: string
          lat: number | null
          lng: number | null
          name: string
          region_id: string | null
        }
        ComputedFields: never
        Insert: {
          country_code: string
          id: string
          lat?: number | null
          lng?: number | null
          name: string
          region_id?: string | null
        }
        Update: {
          country_code?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          region_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cities_country_code_fkey"
            columns: ["country_code"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "cities_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_evidence: {
        Row: {
          claim_id: string
          content_type: string
          created_at: string
          id: string
          size_bytes: number
          storage_path: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          claim_id: string
          content_type: string
          created_at?: string
          id?: string
          size_bytes: number
          storage_path: string
          uploaded_by: string
        }
        Update: {
          claim_id?: string
          content_type?: string
          created_at?: string
          id?: string
          size_bytes?: number
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "claim_evidence_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
        ]
      }
      claims: {
        Row: {
          approved_amount_minor: number | null
          assigned_to: string | null
          claimant_user_id: string | null
          claimed_amount_minor: number | null
          created_at: string
          currency: string | null
          decided_at: string | null
          decision_note: string | null
          description: string
          evidence_path: string | null
          id: string
          kind: string
          shipment_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_amount_minor?: number | null
          assigned_to?: string | null
          claimant_user_id?: string | null
          claimed_amount_minor?: number | null
          created_at?: string
          currency?: string | null
          decided_at?: string | null
          decision_note?: string | null
          description: string
          evidence_path?: string | null
          id?: string
          kind: string
          shipment_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          approved_amount_minor?: number | null
          assigned_to?: string | null
          claimant_user_id?: string | null
          claimed_amount_minor?: number | null
          created_at?: string
          currency?: string | null
          decided_at?: string | null
          decision_note?: string | null
          description?: string
          evidence_path?: string | null
          id?: string
          kind?: string
          shipment_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "claims_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_settings: {
        Row: {
          currency: string
          is_placeholder: boolean
          kyc_threshold_minor: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          currency: string
          is_placeholder?: boolean
          kyc_threshold_minor: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          currency?: string
          is_placeholder?: boolean
          kyc_threshold_minor?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          handled_at: string | null
          id: string
          message: string
          name: string
          phone: string | null
          routed_to: string
          topic: string
          tracking_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          handled_at?: string | null
          id?: string
          message: string
          name: string
          phone?: string | null
          routed_to: string
          topic: string
          tracking_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          handled_at?: string | null
          id?: string
          message?: string
          name?: string
          phone?: string | null
          routed_to?: string
          topic?: string
          tracking_id?: string | null
        }
        Relationships: []
      }
      counter_payment_methods: {
        Row: {
          is_enabled: boolean
          is_placeholder: boolean
          method: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          is_enabled?: boolean
          is_placeholder?: boolean
          method: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          is_enabled?: boolean
          is_placeholder?: boolean
          method?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      countries: {
        Row: {
          code: string
          currency: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          currency: string
          name: string
        }
        Update: {
          code?: string
          currency?: string
          name?: string
        }
        Relationships: []
      }
      credit_invoices: {
        Row: {
          checkout_url: string | null
          currency: string
          due_at: string
          id: string
          issued_at: string
          number: string
          organization_id: string
          paid_at: string | null
          payment_reference: string | null
          period_end: string
          period_start: string
          provider: string | null
          status: string
          total_minor: number
        }
        ComputedFields: never
        Insert: {
          checkout_url?: string | null
          currency: string
          due_at: string
          id?: string
          issued_at?: string
          number: string
          organization_id: string
          paid_at?: string | null
          payment_reference?: string | null
          period_end: string
          period_start: string
          provider?: string | null
          status?: string
          total_minor: number
        }
        Update: {
          checkout_url?: string | null
          currency?: string
          due_at?: string
          id?: string
          issued_at?: string
          number?: string
          organization_id?: string
          paid_at?: string | null
          payment_reference?: string | null
          period_end?: string
          period_start?: string
          provider?: string | null
          status?: string
          total_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "credit_invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_limits: {
        Row: {
          currency: string
          limit_minor: number
          organization_id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          currency: string
          limit_minor: number
          organization_id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          currency?: string
          limit_minor?: number
          organization_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_limits_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      customs_templates: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      delivery_code_outbox: {
        Row: {
          code: string
          created_at: string
          event_id: string
          sent_at: string | null
          shipment_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          event_id: string
          sent_at?: string | null
          shipment_id: string
        }
        Update: {
          code?: string
          created_at?: string
          event_id?: string
          sent_at?: string | null
          shipment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_code_outbox_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "tracking_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_code_outbox_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_jobs: {
        Row: {
          arrived_at: string | null
          commission_currency: string | null
          commission_minor: number | null
          created_at: string
          id: string
          kind: string
          offer_expires_at: string | null
          partner_org_id: string | null
          responded_at: string | null
          rider_id: string | null
          shipment_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arrived_at?: string | null
          commission_currency?: string | null
          commission_minor?: number | null
          created_at?: string
          id?: string
          kind: string
          offer_expires_at?: string | null
          partner_org_id?: string | null
          responded_at?: string | null
          rider_id?: string | null
          shipment_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          arrived_at?: string | null
          commission_currency?: string | null
          commission_minor?: number | null
          created_at?: string
          id?: string
          kind?: string
          offer_expires_at?: string | null
          partner_org_id?: string | null
          responded_at?: string | null
          rider_id?: string | null
          shipment_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_jobs_partner_org_id_fkey"
            columns: ["partner_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_jobs_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_verifications: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          expires_at: string
          shipment_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          expires_at: string
          shipment_id: string
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          expires_at?: string
          shipment_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_verifications_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: true
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      faqs: {
        Row: {
          answer: string
          category: string
          created_at: string
          featured: boolean
          id: string
          is_active: boolean
          question: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          category: string
          created_at?: string
          featured?: boolean
          id: string
          is_active?: boolean
          question: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          answer?: string
          category?: string
          created_at?: string
          featured?: boolean
          id?: string
          is_active?: boolean
          question?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      fare_rules: {
        Row: {
          adult_fare_minor: number
          cancellation_policy_id: string | null
          child_fare_bps: number
          commission_bps: number | null
          currency: string
          excess_luggage_per_kg_minor: number
          free_luggage_kg: number
          id: string
          infant_fare_minor: number
          is_active: boolean
          is_placeholder: boolean
          max_luggage_kg_per_passenger: number | null
          operator_id: string
          route_id: string
          seat_class: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          adult_fare_minor: number
          cancellation_policy_id?: string | null
          child_fare_bps?: number
          commission_bps?: number | null
          currency: string
          excess_luggage_per_kg_minor?: number
          free_luggage_kg?: number
          id?: string
          infant_fare_minor?: number
          is_active?: boolean
          is_placeholder?: boolean
          max_luggage_kg_per_passenger?: number | null
          operator_id: string
          route_id: string
          seat_class?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          adult_fare_minor?: number
          cancellation_policy_id?: string | null
          child_fare_bps?: number
          commission_bps?: number | null
          currency?: string
          excess_luggage_per_kg_minor?: number
          free_luggage_kg?: number
          id?: string
          infant_fare_minor?: number
          is_active?: boolean
          is_placeholder?: boolean
          max_luggage_kg_per_passenger?: number | null
          operator_id?: string
          route_id?: string
          seat_class?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fare_rules_cancellation_policy_id_fkey"
            columns: ["cancellation_policy_id"]
            isOneToOne: false
            referencedRelation: "transport_cancellation_policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fare_rules_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fare_rules_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      hero_slides: {
        Row: {
          alt: string
          created_at: string
          eyebrow: string
          headline: string
          id: string
          image: string
          is_active: boolean
          placeholder: boolean
          sort_order: number
          sub: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alt: string
          created_at?: string
          eyebrow: string
          headline: string
          id: string
          image: string
          is_active?: boolean
          placeholder?: boolean
          sort_order?: number
          sub: string
          updated_at?: string
        }
        Update: {
          alt?: string
          created_at?: string
          eyebrow?: string
          headline?: string
          id?: string
          image?: string
          is_active?: boolean
          placeholder?: boolean
          sort_order?: number
          sub?: string
          updated_at?: string
        }
        Relationships: []
      }
      hs_codes: {
        Row: {
          code: string
          description: string
          keywords: string
        }
        ComputedFields: never
        Insert: {
          code: string
          description: string
          keywords?: string
        }
        Update: {
          code?: string
          description?: string
          keywords?: string
        }
        Relationships: []
      }
      hub_content_checks: {
        Row: {
          created_at: string
          id: string
          note: string
          outcome: string
          photo_path: string | null
          shipment_id: string
          verified_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note: string
          outcome: string
          photo_path?: string | null
          shipment_id: string
          verified_by: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          outcome?: string
          photo_path?: string | null
          shipment_id?: string
          verified_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_content_checks_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      insurance_options: {
        Row: {
          currency: string
          id: string
          is_active: boolean
          max_cover_minor: number
          name: string
          placeholder: boolean
          premium_bps: number
        }
        ComputedFields: never
        Insert: {
          currency: string
          id: string
          is_active?: boolean
          max_cover_minor: number
          name: string
          placeholder?: boolean
          premium_bps: number
        }
        Update: {
          currency?: string
          id?: string
          is_active?: boolean
          max_cover_minor?: number
          name?: string
          placeholder?: boolean
          premium_bps?: number
        }
        Relationships: []
      }
      invoices: {
        Row: {
          currency: string
          id: string
          invoice_number: string
          issued_at: string
          shipment_id: string
          subtotal_minor: number
          tax_minor: number
          total_minor: number
        }
        ComputedFields: never
        Insert: {
          currency: string
          id?: string
          invoice_number: string
          issued_at?: string
          shipment_id: string
          subtotal_minor: number
          tax_minor?: number
          total_minor: number
        }
        Update: {
          currency?: string
          id?: string
          invoice_number?: string
          issued_at?: string
          shipment_id?: string
          subtotal_minor?: number
          tax_minor?: number
          total_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: true
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      job_openings: {
        Row: {
          created_at: string
          employment_type: string
          is_active: boolean
          location: string
          placeholder: boolean
          posted_at: string
          requirements: string[]
          responsibilities: string[]
          slug: string
          summary: string
          team: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employment_type: string
          is_active?: boolean
          location: string
          placeholder?: boolean
          posted_at?: string
          requirements?: string[]
          responsibilities?: string[]
          slug: string
          summary: string
          team: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          employment_type?: string
          is_active?: boolean
          location?: string
          placeholder?: boolean
          posted_at?: string
          requirements?: string[]
          responsibilities?: string[]
          slug?: string
          summary?: string
          team?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      job_push_deliveries: {
        Row: {
          endpoint: string
          job_id: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          endpoint: string
          job_id: string
          sent_at?: string
        }
        Update: {
          endpoint?: string
          job_id?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_push_deliveries_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "delivery_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_push_outbox: {
        Row: {
          attempts: number
          completed_at: string | null
          job_id: string
          next_attempt_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          completed_at?: string | null
          job_id: string
          next_attempt_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          job_id?: string
          next_attempt_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_push_outbox_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "delivery_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_accounts: {
        Row: {
          code: string
          currency: string
          id: string
          wallet_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          currency: string
          id?: string
          wallet_id?: string | null
        }
        Update: {
          code?: string
          currency?: string
          id?: string
          wallet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ledger_accounts_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallet_balances"
            referencedColumns: ["wallet_id"]
          },
          {
            foreignKeyName: "ledger_accounts_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_entries: {
        Row: {
          account_id: string
          amount_minor: number
          created_at: string
          id: number
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount_minor: number
          created_at?: string
          id?: never
          transaction_id: string
        }
        Update: {
          account_id?: string
          amount_minor?: number
          created_at?: string
          id?: never
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ledger_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "ledger_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_transactions: {
        Row: {
          created_at: string
          id: string
          kind: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          reference: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          reference?: string
        }
        Relationships: []
      }
      live_map_settings: {
        Row: {
          config: NonNullable<Json>
          id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          config: NonNullable<Json>
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          config?: NonNullable<Json>
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      luggage_requests: {
        Row: {
          booking_id: string
          collection_address: NonNullable<Json>
          created_at: string
          destination_address: NonNullable<Json>
          draft_id: string | null
          id: string
          pieces: NonNullable<Json>
          preferred_time: string | null
          shipment_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          collection_address: NonNullable<Json>
          created_at?: string
          destination_address: NonNullable<Json>
          draft_id?: string | null
          id?: string
          pieces: NonNullable<Json>
          preferred_time?: string | null
          shipment_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          booking_id?: string
          collection_address?: NonNullable<Json>
          created_at?: string
          destination_address?: NonNullable<Json>
          draft_id?: string | null
          id?: string
          pieces?: NonNullable<Json>
          preferred_time?: string | null
          shipment_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "luggage_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "transport_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "luggage_requests_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "booking_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "luggage_requests_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: true
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      manifest_shipments: {
        Row: {
          bag_code: string | null
          manifest_id: string
          scanned_at: string
          shipment_id: string
        }
        ComputedFields: never
        Insert: {
          bag_code?: string | null
          manifest_id: string
          scanned_at?: string
          shipment_id: string
        }
        Update: {
          bag_code?: string | null
          manifest_id?: string
          scanned_at?: string
          shipment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manifest_shipments_manifest_id_fkey"
            columns: ["manifest_id"]
            isOneToOne: false
            referencedRelation: "manifests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manifest_shipments_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      manifests: {
        Row: {
          code: string
          created_at: string
          created_by: string
          destination_city_id: string
          dispatched_at: string | null
          id: string
          origin_office_id: string
          partner_org_id: string | null
          received_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by: string
          destination_city_id: string
          dispatched_at?: string | null
          id?: string
          origin_office_id: string
          partner_org_id?: string | null
          received_at?: string | null
          status?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          destination_city_id?: string
          dispatched_at?: string | null
          id?: string
          origin_office_id?: string
          partner_org_id?: string | null
          received_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "manifests_destination_city_id_fkey"
            columns: ["destination_city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manifests_origin_office_id_fkey"
            columns: ["origin_office_id"]
            isOneToOne: false
            referencedRelation: "offices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manifests_partner_org_id_fkey"
            columns: ["partner_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_team_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          organization_id: string
          permissions: string[]
          revoked_at: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by: string
          organization_id: string
          permissions?: string[]
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          organization_id?: string
          permissions?: string[]
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_team_invites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      milestones: {
        Row: {
          body: string
          created_at: string
          id: string
          is_active: boolean
          label: string
          placeholder: boolean
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id: string
          is_active?: boolean
          label: string
          placeholder?: boolean
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          placeholder?: boolean
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          consented_at: string
          created_at: string
          email: string
          id: string
          source: string
          unsubscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          consented_at?: string
          created_at?: string
          email: string
          id?: string
          source?: string
          unsubscribed_at?: string | null
        }
        Update: {
          consented_at?: string
          created_at?: string
          email?: string
          id?: string
          source?: string
          unsubscribed_at?: string | null
        }
        Relationships: []
      }
      notification_deliveries: {
        Row: {
          channel: string
          destination: string
          event_id: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          destination: string
          event_id: string
          sent_at?: string
        }
        Update: {
          channel?: string
          destination?: string
          event_id?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "tracking_events"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_outbox: {
        Row: {
          attempts: number
          completed_at: string | null
          created_at: string
          event_id: string
          id: string
          last_error: string | null
          next_attempt_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          event_id: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          event_id?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_outbox_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "tracking_events"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_templates: {
        Row: {
          body: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          status: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          event_id: string | null
          href: string
          id: string
          job_id: string | null
          read_at: string | null
          shipment_id: string | null
          source_key: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          event_id?: string | null
          href: string
          id?: string
          job_id?: string | null
          read_at?: string | null
          shipment_id?: string | null
          source_key?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          event_id?: string | null
          href?: string
          id?: string
          job_id?: string | null
          read_at?: string | null
          shipment_id?: string | null
          source_key?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "tracking_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "delivery_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      offices: {
        Row: {
          address: string
          approximate_location: boolean
          city_id: string
          hours: string | null
          id: string
          is_active: boolean
          kind: string
          lat: number | null
          lng: number | null
          name: string
          placeholder: boolean
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          approximate_location?: boolean
          city_id: string
          hours?: string | null
          id: string
          is_active?: boolean
          kind: string
          lat?: number | null
          lng?: number | null
          name: string
          placeholder?: boolean
          slug: string
          updated_at?: string
        }
        Update: {
          address?: string
          approximate_location?: boolean
          city_id?: string
          hours?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          lat?: number | null
          lng?: number | null
          name?: string
          placeholder?: boolean
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "offices_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      offline_scan_results: {
        Row: {
          action_id: string
          actor_id: string
          created_at: string
          event_id: string
        }
        ComputedFields: never
        Insert: {
          action_id: string
          actor_id: string
          created_at?: string
          event_id: string
        }
        Update: {
          action_id?: string
          actor_id?: string
          created_at?: string
          event_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "offline_scan_results_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "tracking_events"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_agreements: {
        Row: {
          cancellation_policy_id: string | null
          commission_bps: number
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          effective_from: string
          ends_on: string | null
          id: string
          mode: string
          notes: string | null
          operator_id: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cancellation_policy_id?: string | null
          commission_bps: number
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          effective_from?: string
          ends_on?: string | null
          id?: string
          mode: string
          notes?: string | null
          operator_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cancellation_policy_id?: string | null
          commission_bps?: number
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          effective_from?: string
          ends_on?: string | null
          id?: string
          mode?: string
          notes?: string | null
          operator_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "operator_agreements_cancellation_policy_id_fkey"
            columns: ["cancellation_policy_id"]
            isOneToOne: false
            referencedRelation: "transport_cancellation_policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_agreements_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_settlements: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          commission_minor: number
          created_at: string
          created_by: string | null
          currency: string
          customer_paid_minor: number
          gross_minor: number
          id: string
          net_minor: number
          operator_id: string
          paid_at: string | null
          paid_by: string | null
          paid_reference: string | null
          period_end: string
          reference: string
          refunded_minor: number
          service_charge_minor: number
          status: string
          trips: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          commission_minor: number
          created_at?: string
          created_by?: string | null
          currency: string
          customer_paid_minor?: number
          gross_minor: number
          id?: string
          net_minor: number
          operator_id: string
          paid_at?: string | null
          paid_by?: string | null
          paid_reference?: string | null
          period_end: string
          reference: string
          refunded_minor?: number
          service_charge_minor?: number
          status?: string
          trips: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          commission_minor?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_paid_minor?: number
          gross_minor?: number
          id?: string
          net_minor?: number
          operator_id?: string
          paid_at?: string | null
          paid_by?: string | null
          paid_reference?: string | null
          period_end?: string
          reference?: string
          refunded_minor?: number
          service_charge_minor?: number
          status?: string
          trips?: number
        }
        Relationships: [
          {
            foreignKeyName: "operator_settlements_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          organization_id: string
          permissions: string[]
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          permissions?: string[]
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          permissions?: string[]
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          address: string | null
          business_type: string | null
          country_code: string
          created_at: string
          created_by: string | null
          id: string
          kind: Database["public"]["Enums"]["org_kind"]
          name: string
          registration_number: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["approval_status"]
          submitted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          business_type?: string | null
          country_code: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind: Database["public"]["Enums"]["org_kind"]
          name: string
          registration_number?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          business_type?: string | null
          country_code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["org_kind"]
          name?: string
          registration_number?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      partner_applications: {
        Row: {
          company: NonNullable<Json>
          consent_at: string | null
          contact: NonNullable<Json>
          created_at: string
          current_step: string
          fleet: NonNullable<Json>
          id: string
          organization_id: string
          payout_account_name: string | null
          payout_account_number: string | null
          payout_bank_code: string | null
          payout_bank_name: string | null
          payout_verified_at: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          routes: NonNullable<Json>
          service_areas: string[]
          status: Database["public"]["Enums"]["approval_status"]
          submitted_at: string | null
          submitted_by: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company?: NonNullable<Json>
          consent_at?: string | null
          contact?: NonNullable<Json>
          created_at?: string
          current_step?: string
          fleet?: NonNullable<Json>
          id?: string
          organization_id: string
          payout_account_name?: string | null
          payout_account_number?: string | null
          payout_bank_code?: string | null
          payout_bank_name?: string | null
          payout_verified_at?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          routes?: NonNullable<Json>
          service_areas?: string[]
          status?: Database["public"]["Enums"]["approval_status"]
          submitted_at?: string | null
          submitted_by?: string
          updated_at?: string
        }
        Update: {
          company?: NonNullable<Json>
          consent_at?: string | null
          contact?: NonNullable<Json>
          created_at?: string
          current_step?: string
          fleet?: NonNullable<Json>
          id?: string
          organization_id?: string
          payout_account_name?: string | null
          payout_account_number?: string | null
          payout_bank_code?: string | null
          payout_bank_name?: string | null
          payout_verified_at?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          routes?: NonNullable<Json>
          service_areas?: string[]
          status?: Database["public"]["Enums"]["approval_status"]
          submitted_at?: string | null
          submitted_by?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_applications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_earnings: {
        Row: {
          amount_minor: number
          created_at: string
          currency: string
          id: string
          job_id: string
          partner_org_id: string | null
          rider_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          created_at?: string
          currency: string
          id?: string
          job_id: string
          partner_org_id?: string | null
          rider_id?: string | null
        }
        Update: {
          amount_minor?: number
          created_at?: string
          currency?: string
          id?: string
          job_id?: string
          partner_org_id?: string | null
          rider_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_earnings_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "delivery_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_earnings_partner_org_id_fkey"
            columns: ["partner_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_logos: {
        Row: {
          created_at: string
          href: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          placeholder: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          href?: string | null
          id: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          placeholder?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          href?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          placeholder?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      partner_payout_requests: {
        Row: {
          amount_minor: number
          created_at: string
          currency: string
          decided_at: string | null
          id: string
          last_error: string | null
          note: string | null
          partner_org_id: string | null
          provider_reference: string | null
          recipient_code: string | null
          requested_by: string
          rider_id: string | null
          status: string
          transfer_code: string | null
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          created_at?: string
          currency: string
          decided_at?: string | null
          id?: string
          last_error?: string | null
          note?: string | null
          partner_org_id?: string | null
          provider_reference?: string | null
          recipient_code?: string | null
          requested_by: string
          rider_id?: string | null
          status?: string
          transfer_code?: string | null
        }
        Update: {
          amount_minor?: number
          created_at?: string
          currency?: string
          decided_at?: string | null
          id?: string
          last_error?: string | null
          note?: string | null
          partner_org_id?: string | null
          provider_reference?: string | null
          recipient_code?: string | null
          requested_by?: string
          rider_id?: string | null
          status?: string
          transfer_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_payout_requests_partner_org_id_fkey"
            columns: ["partner_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_team_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          organization_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by: string
          organization_id: string
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          organization_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_team_invites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          event_key: string
          event_type: string
          id: string
          payment_id: string | null
          provider: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_key: string
          event_type: string
          id?: string
          payment_id?: string | null
          provider: string
          received_at?: string
        }
        Update: {
          event_key?: string
          event_type?: string
          id?: string
          payment_id?: string | null
          provider?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_minor: number
          collected_by: string | null
          created_at: string
          credit_invoice_id: string | null
          currency: string
          id: string
          initialized_at: string
          provider: string
          provider_transaction_id: string | null
          quote_id: string
          reference: string
          shipment_id: string | null
          status: string
          updated_at: string
          user_id: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          collected_by?: string | null
          created_at?: string
          credit_invoice_id?: string | null
          currency: string
          id?: string
          initialized_at?: string
          provider: string
          provider_transaction_id?: string | null
          quote_id: string
          reference: string
          shipment_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          verified_at?: string | null
        }
        Update: {
          amount_minor?: number
          collected_by?: string | null
          created_at?: string
          credit_invoice_id?: string | null
          currency?: string
          id?: string
          initialized_at?: string
          provider?: string
          provider_transaction_id?: string | null
          quote_id?: string
          reference?: string
          shipment_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_credit_invoice_id_fkey"
            columns: ["credit_invoice_id"]
            isOneToOne: false
            referencedRelation: "credit_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: true
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      pickup_evidence: {
        Row: {
          created_at: string
          event_id: string
          photo_path: string
          rider_id: string
          shipment_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          photo_path: string
          rider_id: string
          shipment_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          photo_path?: string
          rider_id?: string
          shipment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pickup_evidence_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "tracking_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pickup_evidence_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      placeholder_values: {
        Row: {
          token: string
          updated_at: string
          updated_by: string
          value: string
        }
        ComputedFields: never
        Insert: {
          token: string
          updated_at?: string
          updated_by: string
          value: string
        }
        Update: {
          token?: string
          updated_at?: string
          updated_by?: string
          value?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          city: string | null
          country_code: string | null
          created_at: string
          full_name: string
          id: string
          notification_prefs: NonNullable<Json>
          onboarded_at: string | null
          phone: string | null
          phone_verified_at: string | null
          terms_accepted_at: string | null
          updated_at: string
          whatsapp_opt_in_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"]
          city?: string | null
          country_code?: string | null
          created_at?: string
          full_name?: string
          id: string
          notification_prefs?: NonNullable<Json>
          onboarded_at?: string | null
          phone?: string | null
          phone_verified_at?: string | null
          terms_accepted_at?: string | null
          updated_at?: string
          whatsapp_opt_in_at?: string | null
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          city?: string | null
          country_code?: string | null
          created_at?: string
          full_name?: string
          id?: string
          notification_prefs?: NonNullable<Json>
          onboarded_at?: string | null
          phone?: string | null
          phone_verified_at?: string | null
          terms_accepted_at?: string | null
          updated_at?: string
          whatsapp_opt_in_at?: string | null
        }
        Relationships: []
      }
      prohibited_items: {
        Row: {
          category: string
          country_codes: string[] | null
          created_at: string
          exceptions: string[]
          id: string
          is_active: boolean
          items: string[]
          keywords: string[]
          note: string
          placeholder: boolean
          severity: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          country_codes?: string[] | null
          created_at?: string
          exceptions?: string[]
          id: string
          is_active?: boolean
          items?: string[]
          keywords: string[]
          note?: string
          placeholder?: boolean
          severity: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category?: string
          country_codes?: string[] | null
          created_at?: string
          exceptions?: string[]
          id?: string
          is_active?: boolean
          items?: string[]
          keywords?: string[]
          note?: string
          placeholder?: boolean
          severity?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      proof_of_delivery: {
        Row: {
          created_at: string
          event_id: string
          photo_path: string | null
          shipment_id: string
          signature_path: string | null
          verification_method: string
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          photo_path?: string | null
          shipment_id: string
          signature_path?: string | null
          verification_method: string
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          event_id?: string
          photo_path?: string | null
          shipment_id?: string
          signature_path?: string | null
          verification_method?: string
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proof_of_delivery_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "tracking_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proof_of_delivery_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: true
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth_key: string
          created_at: string
          endpoint: string
          id: string
          last_seen_at: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_key: string
          created_at?: string
          endpoint: string
          id?: string
          last_seen_at?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth_key?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_seen_at?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      quotes: {
        Row: {
          amount_minor: number
          booking_data: NonNullable<Json>
          breakdown: NonNullable<Json>
          created_at: string
          currency: string
          expires_at: string
          id: string
          organization_id: string | null
          rate_card_id: string
          route_id: string
          staff_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          booking_data: NonNullable<Json>
          breakdown: NonNullable<Json>
          created_at?: string
          currency: string
          expires_at: string
          id?: string
          organization_id?: string | null
          rate_card_id: string
          route_id: string
          staff_id?: string | null
          user_id?: string | null
        }
        Update: {
          amount_minor?: number
          booking_data?: NonNullable<Json>
          breakdown?: NonNullable<Json>
          created_at?: string
          currency?: string
          expires_at?: string
          id?: string
          organization_id?: string | null
          rate_card_id?: string
          route_id?: string
          staff_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_rate_card_id_fkey"
            columns: ["rate_card_id"]
            isOneToOne: false
            referencedRelation: "rate_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_cards: {
        Row: {
          base_rate: number
          basis: string
          created_at: string
          created_by: string | null
          currency: string
          customs_handling_fee: number
          effective_from: string
          effective_to: string | null
          fuel_surcharge_bps: number
          id: string
          is_published: boolean
          margin_bps: number
          min_charge: number
          per_unit_rate: number
          placeholder: boolean
          route_id: string
          route_rate_multiplier_bps: number
          version: number
          volumetric_divisor: number
        }
        ComputedFields: never
        Insert: {
          base_rate: number
          basis: string
          created_at?: string
          created_by?: string | null
          currency: string
          customs_handling_fee: number
          effective_from: string
          effective_to?: string | null
          fuel_surcharge_bps: number
          id?: string
          is_published?: boolean
          margin_bps: number
          min_charge: number
          per_unit_rate: number
          placeholder?: boolean
          route_id: string
          route_rate_multiplier_bps: number
          version: number
          volumetric_divisor: number
        }
        Update: {
          base_rate?: number
          basis?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          customs_handling_fee?: number
          effective_from?: string
          effective_to?: string | null
          fuel_surcharge_bps?: number
          id?: string
          is_published?: boolean
          margin_bps?: number
          min_charge?: number
          per_unit_rate?: number
          placeholder?: boolean
          route_id?: string
          route_rate_multiplier_bps?: number
          version?: number
          volumetric_divisor?: number
        }
        Relationships: [
          {
            foreignKeyName: "rate_cards_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_buckets: {
        Row: {
          hits: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          hits?: number
          key: string
          window_start: string
        }
        Update: {
          hits?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      reconciliation_runs: {
        Row: {
          created_at: string
          file_name: string
          id: string
          matched: number
          mismatched: number
          missing_in_jms: number
          missing_in_provider: number
          period_from: string | null
          period_to: string | null
          provider: string
          results: NonNullable<Json>
          row_count: number
          run_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          matched: number
          mismatched: number
          missing_in_jms: number
          missing_in_provider: number
          period_from?: string | null
          period_to?: string | null
          provider: string
          results: NonNullable<Json>
          row_count: number
          run_by: string
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          matched?: number
          mismatched?: number
          missing_in_jms?: number
          missing_in_provider?: number
          period_from?: string | null
          period_to?: string | null
          provider?: string
          results?: NonNullable<Json>
          row_count?: number
          run_by?: string
        }
        Relationships: []
      }
      refunds: {
        Row: {
          amount_minor: number
          claim_id: string | null
          created_at: string
          currency: string
          id: string
          measurement_id: string | null
          payment_id: string
          provider_refund_id: string | null
          reason: string
          reference: string
          requested_by: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          claim_id?: string | null
          created_at?: string
          currency: string
          id?: string
          measurement_id?: string | null
          payment_id: string
          provider_refund_id?: string | null
          reason: string
          reference: string
          requested_by: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_minor?: number
          claim_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          measurement_id?: string | null
          payment_id?: string
          provider_refund_id?: string | null
          reason?: string
          reference?: string
          requested_by?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_measurement_id_fkey"
            columns: ["measurement_id"]
            isOneToOne: true
            referencedRelation: "shipment_measurements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      regions: {
        Row: {
          country_code: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          country_code: string
          id: string
          name: string
        }
        Update: {
          country_code?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "regions_country_code_fkey"
            columns: ["country_code"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["code"]
          },
        ]
      }
      rider_applications: {
        Row: {
          consent_at: string | null
          created_at: string
          current_step: string
          id: string
          payout_account_name: string | null
          payout_account_number: string | null
          payout_bank_code: string | null
          payout_bank_name: string | null
          payout_verified_at: string | null
          personal: NonNullable<Json>
          plate_number: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          service_city_id: string | null
          status: Database["public"]["Enums"]["approval_status"]
          submitted_at: string | null
          updated_at: string
          user_id: string
          vehicle_registration: string | null
          vehicle_type: Database["public"]["Enums"]["vehicle_type"] | null
        }
        ComputedFields: never
        Insert: {
          consent_at?: string | null
          created_at?: string
          current_step?: string
          id?: string
          payout_account_name?: string | null
          payout_account_number?: string | null
          payout_bank_code?: string | null
          payout_bank_name?: string | null
          payout_verified_at?: string | null
          personal?: NonNullable<Json>
          plate_number?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_city_id?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          submitted_at?: string | null
          updated_at?: string
          user_id?: string
          vehicle_registration?: string | null
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"] | null
        }
        Update: {
          consent_at?: string | null
          created_at?: string
          current_step?: string
          id?: string
          payout_account_name?: string | null
          payout_account_number?: string | null
          payout_bank_code?: string | null
          payout_bank_name?: string | null
          payout_verified_at?: string | null
          personal?: NonNullable<Json>
          plate_number?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_city_id?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          submitted_at?: string | null
          updated_at?: string
          user_id?: string
          vehicle_registration?: string | null
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"] | null
        }
        Relationships: []
      }
      rider_locations: {
        Row: {
          lat: number
          lng: number
          recorded_at: string
          rider_id: string
          shipment_id: string
        }
        ComputedFields: never
        Insert: {
          lat: number
          lng: number
          recorded_at?: string
          rider_id: string
          shipment_id: string
        }
        Update: {
          lat?: number
          lng?: number
          recorded_at?: string
          rider_id?: string
          shipment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_locations_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: true
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_presence: {
        Row: {
          is_online: boolean
          rider_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          is_online?: boolean
          rider_id: string
          updated_at?: string
        }
        Update: {
          is_online?: boolean
          rider_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      rider_reviews: {
        Row: {
          comment: string | null
          created_at: string
          customer_id: string
          id: string
          job_id: string
          rating: number
          rider_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          customer_id: string
          id?: string
          job_id: string
          rating: number
          rider_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          job_id?: string
          rating?: number
          rider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_reviews_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "delivery_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      route_interest: {
        Row: {
          created_at: string
          destination_city: string
          email: string
          id: string
          notified_at: string | null
          origin_city: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destination_city: string
          email: string
          id?: string
          notified_at?: string | null
          origin_city: string
        }
        Update: {
          created_at?: string
          destination_city?: string
          email?: string
          id?: string
          notified_at?: string | null
          origin_city?: string
        }
        Relationships: []
      }
      route_partners: {
        Row: {
          organization_id: string
          route_id: string
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          route_id: string
        }
        Update: {
          organization_id?: string
          route_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "route_partners_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_partners_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      routes: {
        Row: {
          created_at: string
          customs_template_id: string | null
          destination_city_id: string
          id: string
          is_active: boolean
          notes: string | null
          origin_city_id: string
          requires_customs: boolean
          service_tier: string
          transit_days_max: number
          transit_days_min: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customs_template_id?: string | null
          destination_city_id: string
          id: string
          is_active?: boolean
          notes?: string | null
          origin_city_id: string
          requires_customs?: boolean
          service_tier: string
          transit_days_max: number
          transit_days_min: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          customs_template_id?: string | null
          destination_city_id?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          origin_city_id?: string
          requires_customs?: boolean
          service_tier?: string
          transit_days_max?: number
          transit_days_min?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "routes_customs_template_id_fkey"
            columns: ["customs_template_id"]
            isOneToOne: false
            referencedRelation: "customs_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "routes_destination_city_id_fkey"
            columns: ["destination_city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "routes_origin_city_id_fkey"
            columns: ["origin_city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      seat_holds: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          seats: string[]
          status: string
          trip_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          seats: string[]
          status?: string
          trip_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          seats?: string[]
          status?: string
          trip_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seat_holds_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      seat_layouts: {
        Row: {
          cols: number
          created_at: string
          id: string
          mode: string
          name: string
          rows: number
          seats: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cols: number
          created_at?: string
          id?: string
          mode: string
          name: string
          rows: number
          seats: NonNullable<Json>
        }
        Update: {
          cols?: number
          created_at?: string
          id?: string
          mode?: string
          name?: string
          rows?: number
          seats?: NonNullable<Json>
        }
        Relationships: []
      }
      sender_kyc: {
        Row: {
          date_of_birth: string
          document_path: string
          full_name: string
          id_number_last4: string
          id_type: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          selfie_path: string | null
          status: string
          submitted_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          date_of_birth: string
          document_path: string
          full_name: string
          id_number_last4: string
          id_type: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          selfie_path?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          date_of_birth?: string
          document_path?: string
          full_name?: string
          id_number_last4?: string
          id_type?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          selfie_path?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shipment_items: {
        Row: {
          category: string
          declared_value_minor: number
          description: string
          hs_code: string | null
          id: string
          origin_country: string | null
          parcel_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          category: string
          declared_value_minor: number
          description: string
          hs_code?: string | null
          id?: string
          origin_country?: string | null
          parcel_id: string
          quantity: number
        }
        Update: {
          category?: string
          declared_value_minor?: number
          description?: string
          hs_code?: string | null
          id?: string
          origin_country?: string | null
          parcel_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "shipment_items_parcel_id_fkey"
            columns: ["parcel_id"]
            isOneToOne: false
            referencedRelation: "shipment_parcels"
            referencedColumns: ["id"]
          },
        ]
      }
      shipment_measurements: {
        Row: {
          actual_grams: number
          created_at: string
          currency: string
          height_mm: number
          id: string
          length_mm: number
          new_amount_minor: number
          old_amount_minor: number
          parcel_id: string
          reason: string
          recorded_by: string
          shipment_id: string
          status: string
          width_mm: number
        }
        ComputedFields: never
        Insert: {
          actual_grams: number
          created_at?: string
          currency: string
          height_mm: number
          id?: string
          length_mm: number
          new_amount_minor: number
          old_amount_minor: number
          parcel_id: string
          reason: string
          recorded_by: string
          shipment_id: string
          status: string
          width_mm: number
        }
        Update: {
          actual_grams?: number
          created_at?: string
          currency?: string
          height_mm?: number
          id?: string
          length_mm?: number
          new_amount_minor?: number
          old_amount_minor?: number
          parcel_id?: string
          reason?: string
          recorded_by?: string
          shipment_id?: string
          status?: string
          width_mm?: number
        }
        Relationships: [
          {
            foreignKeyName: "shipment_measurements_parcel_id_fkey"
            columns: ["parcel_id"]
            isOneToOne: false
            referencedRelation: "shipment_parcels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipment_measurements_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      shipment_parcels: {
        Row: {
          actual_grams: number
          created_at: string
          height_mm: number
          id: string
          length_mm: number
          quantity: number
          shipment_id: string
          width_mm: number
        }
        ComputedFields: never
        Insert: {
          actual_grams: number
          created_at?: string
          height_mm: number
          id?: string
          length_mm: number
          quantity: number
          shipment_id: string
          width_mm: number
        }
        Update: {
          actual_grams?: number
          created_at?: string
          height_mm?: number
          id?: string
          length_mm?: number
          quantity?: number
          shipment_id?: string
          width_mm?: number
        }
        Relationships: [
          {
            foreignKeyName: "shipment_parcels_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      shipments: {
        Row: {
          batch_id: string | null
          channel: string
          client_reference: string | null
          created_at: string
          delivery_address: Json | null
          destination_city_id: string
          destination_lat: number | null
          destination_lng: number | null
          eta: string | null
          id: string
          organization_id: string | null
          origin_city_id: string
          origin_lat: number | null
          origin_lng: number | null
          paid_amount_minor: number | null
          paid_currency: string | null
          pickup_address: Json | null
          quote_id: string | null
          receiver_email: string | null
          receiver_name: string | null
          receiver_phone: string | null
          receiver_user_id: string | null
          route_id: string | null
          sender_email: string | null
          sender_phone: string | null
          sender_user_id: string | null
          status: string
          tracking_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          channel?: string
          client_reference?: string | null
          created_at?: string
          delivery_address?: Json | null
          destination_city_id: string
          destination_lat?: number | null
          destination_lng?: number | null
          eta?: string | null
          id?: string
          organization_id?: string | null
          origin_city_id: string
          origin_lat?: number | null
          origin_lng?: number | null
          paid_amount_minor?: number | null
          paid_currency?: string | null
          pickup_address?: Json | null
          quote_id?: string | null
          receiver_email?: string | null
          receiver_name?: string | null
          receiver_phone?: string | null
          receiver_user_id?: string | null
          route_id?: string | null
          sender_email?: string | null
          sender_phone?: string | null
          sender_user_id?: string | null
          status?: string
          tracking_id: string
          updated_at?: string
        }
        Update: {
          batch_id?: string | null
          channel?: string
          client_reference?: string | null
          created_at?: string
          delivery_address?: Json | null
          destination_city_id?: string
          destination_lat?: number | null
          destination_lng?: number | null
          eta?: string | null
          id?: string
          organization_id?: string | null
          origin_city_id?: string
          origin_lat?: number | null
          origin_lng?: number | null
          paid_amount_minor?: number | null
          paid_currency?: string | null
          pickup_address?: Json | null
          quote_id?: string | null
          receiver_email?: string | null
          receiver_name?: string | null
          receiver_phone?: string | null
          receiver_user_id?: string | null
          route_id?: string | null
          sender_email?: string | null
          sender_phone?: string | null
          sender_user_id?: string | null
          status?: string
          tracking_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipments_batch_fk"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "booking_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipments_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: true
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipments_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_invites: {
        Row: {
          accepted_at: string | null
          country_code: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          office_id: string | null
          revoked_at: string | null
          roles: Database["public"]["Enums"]["app_role"][]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          country_code?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          office_id?: string | null
          revoked_at?: string | null
          roles: Database["public"]["Enums"]["app_role"][]
          user_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          country_code?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          office_id?: string | null
          revoked_at?: string | null
          roles?: Database["public"]["Enums"]["app_role"][]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_invites_office_fk"
            columns: ["office_id"]
            isOneToOne: false
            referencedRelation: "offices"
            referencedColumns: ["id"]
          },
        ]
      }
      stats: {
        Row: {
          auto_source: string | null
          created_at: string
          id: string
          is_active: boolean
          label: string
          placeholder: boolean
          sort_order: number
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          auto_source?: string | null
          created_at?: string
          id: string
          is_active?: boolean
          label: string
          placeholder?: boolean
          sort_order?: number
          updated_at?: string
          value: string
        }
        Update: {
          auto_source?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          placeholder?: boolean
          sort_order?: number
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      support_replies: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          ticket_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          ticket_id: string
          visibility: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          ticket_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_replies_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          buy_ship_request_id: string | null
          category: string
          contact_message_id: string | null
          created_at: string
          customer_user_id: string | null
          description: string
          id: string
          priority: string
          shipment_id: string | null
          sla_due_at: string | null
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          buy_ship_request_id?: string | null
          category?: string
          contact_message_id?: string | null
          created_at?: string
          customer_user_id?: string | null
          description: string
          id?: string
          priority?: string
          shipment_id?: string | null
          sla_due_at?: string | null
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          buy_ship_request_id?: string | null
          category?: string
          contact_message_id?: string | null
          created_at?: string
          customer_user_id?: string | null
          description?: string
          id?: string
          priority?: string
          shipment_id?: string | null
          sla_due_at?: string | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_buy_ship_fk"
            columns: ["buy_ship_request_id"]
            isOneToOne: false
            referencedRelation: "buy_ship_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_contact_message_id_fkey"
            columns: ["contact_message_id"]
            isOneToOne: true
            referencedRelation: "contact_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          bio: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          photo: string | null
          placeholder: boolean
          role: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bio: string
          created_at?: string
          id: string
          is_active?: boolean
          name: string
          photo?: string | null
          placeholder?: boolean
          role: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          bio?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          photo?: string | null
          placeholder?: boolean
          role?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      terminals: {
        Row: {
          address: string
          city_id: string
          code: string | null
          created_at: string
          hours: string | null
          id: string
          is_active: boolean
          lat: number | null
          lng: number | null
          mode: string
          name: string
        }
        ComputedFields: never
        Insert: {
          address: string
          city_id: string
          code?: string | null
          created_at?: string
          hours?: string | null
          id?: string
          is_active?: boolean
          lat?: number | null
          lng?: number | null
          mode: string
          name: string
        }
        Update: {
          address?: string
          city_id?: string
          code?: string | null
          created_at?: string
          hours?: string | null
          id?: string
          is_active?: boolean
          lat?: number | null
          lng?: number | null
          mode?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "terminals_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      testimonials: {
        Row: {
          author: string
          created_at: string
          id: string
          is_approved: boolean
          location: string | null
          placeholder: boolean
          quote: string
          role: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author: string
          created_at?: string
          id: string
          is_approved?: boolean
          location?: string | null
          placeholder?: boolean
          quote: string
          role?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          author?: string
          created_at?: string
          id?: string
          is_approved?: boolean
          location?: string | null
          placeholder?: boolean
          quote?: string
          role?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      tickets: {
        Row: {
          boarded_at: string | null
          boarded_by: string | null
          booking_id: string
          cancelled_at: string | null
          created_at: string
          emergency_contact_name: string
          emergency_contact_phone: string
          fare_minor: number
          fee_minor: number
          id: string
          id_last4: string | null
          id_type: string | null
          passenger_name: string
          passenger_phone: string | null
          passenger_type: string
          reference: string
          refund_minor: number
          seat_label: string
          status: string
          trip_id: string
        }
        ComputedFields: never
        Insert: {
          boarded_at?: string | null
          boarded_by?: string | null
          booking_id: string
          cancelled_at?: string | null
          created_at?: string
          emergency_contact_name: string
          emergency_contact_phone: string
          fare_minor: number
          fee_minor?: number
          id?: string
          id_last4?: string | null
          id_type?: string | null
          passenger_name: string
          passenger_phone?: string | null
          passenger_type: string
          reference: string
          refund_minor?: number
          seat_label: string
          status?: string
          trip_id: string
        }
        Update: {
          boarded_at?: string | null
          boarded_by?: string | null
          booking_id?: string
          cancelled_at?: string | null
          created_at?: string
          emergency_contact_name?: string
          emergency_contact_phone?: string
          fare_minor?: number
          fee_minor?: number
          id?: string
          id_last4?: string | null
          id_type?: string | null
          passenger_name?: string
          passenger_phone?: string | null
          passenger_type?: string
          reference?: string
          refund_minor?: number
          seat_label?: string
          status?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "transport_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      tracking_events: {
        Row: {
          actor_id: string | null
          city: string | null
          correction_of: string | null
          country_code: string | null
          created_at: string
          id: string
          note: string | null
          occurred_at: string
          shipment_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          city?: string | null
          correction_of?: string | null
          country_code?: string | null
          created_at?: string
          id?: string
          note?: string | null
          occurred_at?: string
          shipment_id: string
          status: string
        }
        Update: {
          actor_id?: string | null
          city?: string | null
          correction_of?: string | null
          country_code?: string | null
          created_at?: string
          id?: string
          note?: string | null
          occurred_at?: string
          shipment_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tracking_events_correction_of_fkey"
            columns: ["correction_of"]
            isOneToOne: false
            referencedRelation: "tracking_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tracking_events_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_bookings: {
        Row: {
          cancellation_policy: NonNullable<Json>
          cancellation_policy_id: string | null
          commission_bps: number
          created_at: string
          currency: string
          fare_minor: number
          fare_rule_id: string
          fees_minor: number
          hold_id: string
          id: string
          idempotency_key: string
          luggage_fee_minor: number
          luggage_grams: number
          luggage_pieces: number
          reference: string
          refund_approval: string
          refunded_minor: number
          service_charge_minor: number
          service_charge_refundable_minor: number
          service_charge_refunded_minor: number
          status: string
          total_minor: number
          trip_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancellation_policy: NonNullable<Json>
          cancellation_policy_id?: string | null
          commission_bps: number
          created_at?: string
          currency: string
          fare_minor: number
          fare_rule_id: string
          fees_minor?: number
          hold_id: string
          id?: string
          idempotency_key: string
          luggage_fee_minor?: number
          luggage_grams?: number
          luggage_pieces?: number
          reference: string
          refund_approval?: string
          refunded_minor?: number
          service_charge_minor?: number
          service_charge_refundable_minor?: number
          service_charge_refunded_minor?: number
          status?: string
          total_minor: number
          trip_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancellation_policy?: NonNullable<Json>
          cancellation_policy_id?: string | null
          commission_bps?: number
          created_at?: string
          currency?: string
          fare_minor?: number
          fare_rule_id?: string
          fees_minor?: number
          hold_id?: string
          id?: string
          idempotency_key?: string
          luggage_fee_minor?: number
          luggage_grams?: number
          luggage_pieces?: number
          reference?: string
          refund_approval?: string
          refunded_minor?: number
          service_charge_minor?: number
          service_charge_refundable_minor?: number
          service_charge_refunded_minor?: number
          status?: string
          total_minor?: number
          trip_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_bookings_cancellation_policy_id_fkey"
            columns: ["cancellation_policy_id"]
            isOneToOne: false
            referencedRelation: "transport_cancellation_policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_bookings_fare_rule_id_fkey"
            columns: ["fare_rule_id"]
            isOneToOne: false
            referencedRelation: "fare_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_bookings_hold_id_fkey"
            columns: ["hold_id"]
            isOneToOne: true
            referencedRelation: "seat_holds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_bookings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_cancellation_policies: {
        Row: {
          country_code: string
          id: string
          is_active: boolean
          is_default: boolean
          mode: string | null
          name: string
          refund_approval: string
          regulation_note: string | null
          tiers: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          mode?: string | null
          name: string
          refund_approval?: string
          regulation_note?: string | null
          tiers: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          country_code?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          mode?: string | null
          name?: string
          refund_approval?: string
          regulation_note?: string | null
          tiers?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      transport_case_events: {
        Row: {
          actor_id: string | null
          body: string | null
          case_id: string
          created_at: string
          id: number
          kind: string
          status: string | null
          storage_path: string | null
          visible_to_customer: boolean
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          case_id: string
          created_at?: string
          id?: never
          kind: string
          status?: string | null
          storage_path?: string | null
          visible_to_customer?: boolean
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          case_id?: string
          created_at?: string
          id?: never
          kind?: string
          status?: string | null
          storage_path?: string | null
          visible_to_customer?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "transport_case_events_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "transport_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_cases: {
        Row: {
          assigned_to: string | null
          booking_id: string | null
          category: string
          created_at: string
          description: string
          driver_id: string | null
          id: string
          kind: string
          mode: string | null
          occurred_at: string | null
          operator_id: string | null
          outcome: string | null
          outcome_note: string | null
          reference: string
          severity: string
          status: string
          trip_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          booking_id?: string | null
          category: string
          created_at?: string
          description: string
          driver_id?: string | null
          id?: string
          kind: string
          mode?: string | null
          occurred_at?: string | null
          operator_id?: string | null
          outcome?: string | null
          outcome_note?: string | null
          reference?: string
          severity?: string
          status?: string
          trip_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          booking_id?: string | null
          category?: string
          created_at?: string
          description?: string
          driver_id?: string | null
          id?: string
          kind?: string
          mode?: string | null
          occurred_at?: string | null
          operator_id?: string | null
          outcome?: string | null
          outcome_note?: string | null
          reference?: string
          severity?: string
          status?: string
          trip_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_cases_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "transport_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_cases_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "transport_drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_cases_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_cases_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_compliance_items: {
        Row: {
          code: string
          description: string | null
          evidence_note: string | null
          id: string
          is_placeholder: boolean
          label: string
          position: number
          required: boolean
          service_id: string
          signed_off_at: string | null
          signed_off_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          description?: string | null
          evidence_note?: string | null
          id?: string
          is_placeholder?: boolean
          label: string
          position?: number
          required?: boolean
          service_id: string
          signed_off_at?: string | null
          signed_off_by?: string | null
        }
        Update: {
          code?: string
          description?: string | null
          evidence_note?: string | null
          id?: string
          is_placeholder?: boolean
          label?: string
          position?: number
          required?: boolean
          service_id?: string
          signed_off_at?: string | null
          signed_off_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_compliance_items_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "transport_services"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_documents: {
        Row: {
          content_type: string
          created_at: string
          expires_on: string | null
          id: string
          kind: string
          number: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          size_bytes: number
          status: string
          storage_path: string
          subject_id: string
          subject_type: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          content_type: string
          created_at?: string
          expires_on?: string | null
          id?: string
          kind: string
          number?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          size_bytes: number
          status?: string
          storage_path: string
          subject_id: string
          subject_type: string
          uploaded_by: string
        }
        Update: {
          content_type?: string
          created_at?: string
          expires_on?: string | null
          id?: string
          kind?: string
          number?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          size_bytes?: number
          status?: string
          storage_path?: string
          subject_id?: string
          subject_type?: string
          uploaded_by?: string
        }
        Relationships: []
      }
      transport_drivers: {
        Row: {
          country_code: string
          created_at: string
          emergency_contact_name: string
          emergency_contact_phone: string
          full_name: string
          id: string
          licence_class: string | null
          licence_expires_on: string
          licence_number: string
          modes: string[]
          operator_id: string | null
          phone: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          created_at?: string
          emergency_contact_name: string
          emergency_contact_phone: string
          full_name: string
          id?: string
          licence_class?: string | null
          licence_expires_on: string
          licence_number: string
          modes?: string[]
          operator_id?: string | null
          phone: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          country_code?: string
          created_at?: string
          emergency_contact_name?: string
          emergency_contact_phone?: string
          full_name?: string
          id?: string
          licence_class?: string | null
          licence_expires_on?: string
          licence_number?: string
          modes?: string[]
          operator_id?: string | null
          phone?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_drivers_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_earnings: {
        Row: {
          booking_id: string
          commission_minor: number
          created_at: string
          currency: string
          customer_paid_minor: number
          fees_minor: number
          gross_minor: number
          net_minor: number
          operator_id: string
          refunded_minor: number
          service_charge_minor: number
          settlement_id: string | null
          trip_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          commission_minor: number
          created_at?: string
          currency: string
          customer_paid_minor?: number
          fees_minor?: number
          gross_minor: number
          net_minor: number
          operator_id: string
          refunded_minor?: number
          service_charge_minor?: number
          settlement_id?: string | null
          trip_id: string
        }
        Update: {
          booking_id?: string
          commission_minor?: number
          created_at?: string
          currency?: string
          customer_paid_minor?: number
          fees_minor?: number
          gross_minor?: number
          net_minor?: number
          operator_id?: string
          refunded_minor?: number
          service_charge_minor?: number
          settlement_id?: string | null
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_earnings_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "transport_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_earnings_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_earnings_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "operator_settlements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_earnings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_integrations: {
        Row: {
          config: NonNullable<Json>
          id: string
          last_error: string | null
          last_sync_at: string | null
          mode: string
          operator_id: string
          provider: string
          purpose: string
          secret_env: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          mode: string
          operator_id: string
          provider: string
          purpose: string
          secret_env?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          config?: NonNullable<Json>
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          mode?: string
          operator_id?: string
          provider?: string
          purpose?: string
          secret_env?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_integrations_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_notices: {
        Row: {
          attempts: number
          body: string
          created_at: string
          done_at: string | null
          href: string
          id: string
          kind: string
          sent_channels: string[]
          source_key: string
          title: string
          urgent: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          created_at?: string
          done_at?: string | null
          href: string
          id?: string
          kind: string
          sent_channels?: string[]
          source_key: string
          title: string
          urgent?: boolean
          user_id: string
        }
        Update: {
          attempts?: number
          body?: string
          created_at?: string
          done_at?: string | null
          href?: string
          id?: string
          kind?: string
          sent_channels?: string[]
          source_key?: string
          title?: string
          urgent?: boolean
          user_id?: string
        }
        Relationships: []
      }
      transport_operators: {
        Row: {
          contact: NonNullable<Json>
          created_at: string
          insurance_expires_on: string | null
          insurance_policy_number: string | null
          insurance_provider: string | null
          modes: string[]
          operating_licence_number: string | null
          organization_id: string
          partner_type: string
          payout_account_name: string | null
          payout_account_number: string | null
          payout_bank_name: string | null
          settlement_cycle: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact?: NonNullable<Json>
          created_at?: string
          insurance_expires_on?: string | null
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          modes: string[]
          operating_licence_number?: string | null
          organization_id: string
          partner_type?: string
          payout_account_name?: string | null
          payout_account_number?: string | null
          payout_bank_name?: string | null
          settlement_cycle?: string
          updated_at?: string
        }
        Update: {
          contact?: NonNullable<Json>
          created_at?: string
          insurance_expires_on?: string | null
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          modes?: string[]
          operating_licence_number?: string | null
          organization_id?: string
          partner_type?: string
          payout_account_name?: string | null
          payout_account_number?: string | null
          payout_bank_name?: string | null
          settlement_cycle?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_operators_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_refunds: {
        Row: {
          amount_minor: number
          booking_id: string
          component: string
          created_at: string
          currency: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          id: string
          reason: string
          reference: string
          source: string
          status: string
          ticket_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          booking_id: string
          component: string
          created_at?: string
          currency: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          reason: string
          reference?: string
          source: string
          status?: string
          ticket_id?: string | null
          user_id: string
        }
        Update: {
          amount_minor?: number
          booking_id?: string
          component?: string
          created_at?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          reason?: string
          reference?: string
          source?: string
          status?: string
          ticket_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_refunds_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "transport_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_refunds_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_required_documents: {
        Row: {
          applies_to: string[] | null
          country_code: string
          expires: boolean
          id: string
          is_active: boolean
          kind: string
          label: string
          mode: string
          subject_type: string
        }
        ComputedFields: never
        Insert: {
          applies_to?: string[] | null
          country_code?: string
          expires?: boolean
          id?: string
          is_active?: boolean
          kind: string
          label: string
          mode: string
          subject_type: string
        }
        Update: {
          applies_to?: string[] | null
          country_code?: string
          expires?: boolean
          id?: string
          is_active?: boolean
          kind?: string
          label?: string
          mode?: string
          subject_type?: string
        }
        Relationships: []
      }
      transport_routes: {
        Row: {
          activated_at: string | null
          activated_by: string | null
          created_at: string
          destination_terminal_id: string
          distance_km: number | null
          duration_minutes: number
          id: string
          is_active: boolean
          origin_terminal_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          activated_by?: string | null
          created_at?: string
          destination_terminal_id: string
          distance_km?: number | null
          duration_minutes: number
          id?: string
          is_active?: boolean
          origin_terminal_id: string
          service_id: string
        }
        Update: {
          activated_at?: string | null
          activated_by?: string | null
          created_at?: string
          destination_terminal_id?: string
          distance_km?: number | null
          duration_minutes?: number
          id?: string
          is_active?: boolean
          origin_terminal_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_routes_destination_terminal_id_fkey"
            columns: ["destination_terminal_id"]
            isOneToOne: false
            referencedRelation: "terminals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_routes_origin_terminal_id_fkey"
            columns: ["origin_terminal_id"]
            isOneToOne: false
            referencedRelation: "terminals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_routes_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "transport_services"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_service_charges: {
        Row: {
          country_code: string
          currency: string
          flat_minor: number
          id: string
          is_active: boolean
          label: string
          mode: string | null
          operator_id: string | null
          per: string
          percent_bps: number
          refundable: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          currency: string
          flat_minor?: number
          id?: string
          is_active?: boolean
          label: string
          mode?: string | null
          operator_id?: string | null
          per?: string
          percent_bps?: number
          refundable?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          country_code?: string
          currency?: string
          flat_minor?: number
          id?: string
          is_active?: boolean
          label?: string
          mode?: string | null
          operator_id?: string | null
          per?: string
          percent_bps?: number
          refundable?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_service_charges_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_services: {
        Row: {
          activated_at: string | null
          activated_by: string | null
          allowed_partner_types: string[]
          country_code: string
          crew_managed: boolean
          id: string
          mode: string
          name: string
          requires_passenger_id: boolean
          seat_selection: boolean
          status: string
          status_note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          activated_by?: string | null
          allowed_partner_types?: string[]
          country_code: string
          crew_managed?: boolean
          id: string
          mode: string
          name: string
          requires_passenger_id?: boolean
          seat_selection?: boolean
          status?: string
          status_note?: string | null
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          activated_by?: string | null
          allowed_partner_types?: string[]
          country_code?: string
          crew_managed?: boolean
          id?: string
          mode?: string
          name?: string
          requires_passenger_id?: boolean
          seat_selection?: boolean
          status?: string
          status_note?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      trip_events: {
        Row: {
          actor_id: string | null
          created_at: string
          delay_minutes: number | null
          id: number
          lat: number | null
          lng: number | null
          note: string | null
          source: string
          status: string
          trip_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          delay_minutes?: number | null
          id?: never
          lat?: number | null
          lng?: number | null
          note?: string | null
          source: string
          status: string
          trip_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          delay_minutes?: number | null
          id?: never
          lat?: number | null
          lng?: number | null
          note?: string | null
          source?: string
          status?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_events_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_locations: {
        Row: {
          accuracy_m: number | null
          heading: number | null
          id: number
          lat: number
          lng: number
          recorded_at: string
          speed_kmh: number | null
          trip_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          heading?: number | null
          id?: never
          lat: number
          lng: number
          recorded_at?: string
          speed_kmh?: number | null
          trip_id: string
        }
        Update: {
          accuracy_m?: number | null
          heading?: number | null
          id?: never
          lat?: number
          lng?: number
          recorded_at?: string
          speed_kmh?: number | null
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_locations_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_ratings: {
        Row: {
          booking_id: string
          cleanliness: number
          created_at: string
          driver_id: string
          moderation: string
          operator_id: string
          overall: number
          professionalism: number
          punctuality: number
          review: string | null
          safety: number
          service: number
          trip_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          cleanliness: number
          created_at?: string
          driver_id: string
          moderation?: string
          operator_id: string
          overall: number
          professionalism: number
          punctuality: number
          review?: string | null
          safety: number
          service: number
          trip_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          booking_id?: string
          cleanliness?: number
          created_at?: string
          driver_id?: string
          moderation?: string
          operator_id?: string
          overall?: number
          professionalism?: number
          punctuality?: number
          review?: string | null
          safety?: number
          service?: number
          trip_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_ratings_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "transport_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_ratings_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "transport_drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_ratings_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_ratings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_seats: {
        Row: {
          col_no: number
          hold_expires_at: string | null
          hold_id: string | null
          label: string
          row_no: number
          seat_class: string
          state: string
          trip_id: string
        }
        ComputedFields: never
        Insert: {
          col_no: number
          hold_expires_at?: string | null
          hold_id?: string | null
          label: string
          row_no: number
          seat_class: string
          state?: string
          trip_id: string
        }
        Update: {
          col_no?: number
          hold_expires_at?: string | null
          hold_id?: string | null
          label?: string
          row_no?: number
          seat_class?: string
          state?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_seats_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          arrival_at: string
          created_at: string
          created_by: string
          delay_minutes: number
          delay_reason: string | null
          departure_at: string
          driver_id: string | null
          external_ref: string | null
          id: string
          is_delayed: boolean
          mode: string
          operator_id: string
          reference: string
          route_id: string
          seats_total: number
          status: string
          updated_at: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          arrival_at: string
          created_at?: string
          created_by: string
          delay_minutes?: number
          delay_reason?: string | null
          departure_at: string
          driver_id?: string | null
          external_ref?: string | null
          id?: string
          is_delayed?: boolean
          mode: string
          operator_id: string
          reference?: string
          route_id: string
          seats_total: number
          status?: string
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          arrival_at?: string
          created_at?: string
          created_by?: string
          delay_minutes?: number
          delay_reason?: string | null
          departure_at?: string
          driver_id?: string | null
          external_ref?: string | null
          id?: string
          is_delayed?: boolean
          mode?: string
          operator_id?: string
          reference?: string
          route_id?: string
          seats_total?: number
          status?: string
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trips_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "transport_drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          country_code: string | null
          created_at: string
          granted_by: string | null
          id: string
          office_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string | null
          created_at?: string
          granted_by?: string | null
          id?: string
          office_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          country_code?: string | null
          created_at?: string
          granted_by?: string | null
          id?: string
          office_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          amenities: string[]
          cargo_capacity_kg: number | null
          created_at: string
          has_gps: boolean
          id: string
          kind: string
          make_model: string
          mode: string
          name: string | null
          operator_id: string
          registration: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          seat_layout_id: string
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amenities?: string[]
          cargo_capacity_kg?: number | null
          created_at?: string
          has_gps?: boolean
          id?: string
          kind: string
          make_model: string
          mode: string
          name?: string | null
          operator_id: string
          registration: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          seat_layout_id: string
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Update: {
          amenities?: string[]
          cargo_capacity_kg?: number | null
          created_at?: string
          has_gps?: boolean
          id?: string
          kind?: string
          make_model?: string
          mode?: string
          name?: string | null
          operator_id?: string
          registration?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          seat_layout_id?: string
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicles_seat_layout_id_fkey"
            columns: ["seat_layout_id"]
            isOneToOne: false
            referencedRelation: "seat_layouts"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_documents: {
        Row: {
          content_type: string
          created_at: string
          id: string
          kind: string
          organization_id: string | null
          owner_user_id: string
          size_bytes: number
          status: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          content_type: string
          created_at?: string
          id?: string
          kind: string
          organization_id?: string | null
          owner_user_id?: string
          size_bytes: number
          status?: string
          storage_path: string
        }
        Update: {
          content_type?: string
          created_at?: string
          id?: string
          kind?: string
          organization_id?: string | null
          owner_user_id?: string
          size_bytes?: number
          status?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_documents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_topups: {
        Row: {
          amount_minor: number
          checkout_url: string | null
          created_at: string
          currency: string
          id: string
          organization_id: string | null
          provider: string
          provider_transaction_id: string | null
          reference: string
          requested_by: string
          status: string
          user_id: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          checkout_url?: string | null
          created_at?: string
          currency: string
          id?: string
          organization_id?: string | null
          provider: string
          provider_transaction_id?: string | null
          reference: string
          requested_by: string
          status?: string
          user_id?: string | null
          verified_at?: string | null
        }
        Update: {
          amount_minor?: number
          checkout_url?: string | null
          created_at?: string
          currency?: string
          id?: string
          organization_id?: string | null
          provider?: string
          provider_transaction_id?: string | null
          reference?: string
          requested_by?: string
          status?: string
          user_id?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_topups_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          created_at: string
          currency: string
          id: string
          organization_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency: string
          id?: string
          organization_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          organization_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries: {
        Row: {
          attempts: number
          created_at: string
          delivered_at: string | null
          endpoint_id: string
          event_id: string
          event_type: string
          id: string
          last_attempt_at: string | null
          last_error: string | null
          last_status: number | null
          mode: string
          next_attempt_at: string
          organization_id: string
          payload: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          endpoint_id: string
          event_id: string
          event_type: string
          id?: string
          last_attempt_at?: string | null
          last_error?: string | null
          last_status?: number | null
          mode: string
          next_attempt_at?: string
          organization_id: string
          payload: NonNullable<Json>
          status?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          endpoint_id?: string
          event_id?: string
          event_type?: string
          id?: string
          last_attempt_at?: string | null
          last_error?: string | null
          last_status?: number | null
          mode?: string
          next_attempt_at?: string
          organization_id?: string
          payload?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "webhook_endpoints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_deliveries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_endpoints: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          events: string[]
          id: string
          is_active: boolean
          mode: string
          organization_id: string
          secret: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          events: string[]
          id?: string
          is_active?: boolean
          mode: string
          organization_id: string
          secret: string
          url: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          events?: string[]
          id?: string
          is_active?: boolean
          mode?: string
          organization_id?: string
          secret?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_endpoints_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      wallet_balances: {
        Row: {
          balance_minor: number | null
          currency: string | null
          organization_id: string | null
          user_id: string | null
          wallet_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "wallets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_revenue_today: {
        Args: { p_origin_cities?: string[] }
        Returns: {
          amount_minor: number
          currency: string
        }[]
      }
      advance_buy_ship_request: {
        Args: {
          p_actor: string
          p_id: string
          p_inbound_tracking?: string
          p_note: string
          p_shipment_id?: string
          p_status: string
          p_store_order_ref?: string
        }
        Returns: undefined
      }
      advance_operator_settlement: {
        Args: {
          p_actor: string
          p_id: string
          p_reference?: string
          p_status: string
        }
        Returns: undefined
      }
      advance_transport_case: {
        Args: {
          p_actor: string
          p_assignee?: string
          p_case: string
          p_note: string
          p_outcome?: string
          p_status: string
        }
        Returns: undefined
      }
      api_rate_hit: {
        Args: { p_key_id: string; p_window_seconds: number }
        Returns: number
      }
      append_tracking_event: {
        Args: {
          p_city?: string
          p_correction_of?: string
          p_country_code?: string
          p_delivery_code?: string
          p_note?: string
          p_photo_path?: string
          p_shipment_id: string
          p_signature_path?: string
          p_status: string
        }
        Returns: string
      }
      append_tracking_event_offline: {
        Args: {
          p_action_id: string
          p_city?: string
          p_correction_of?: string
          p_country_code?: string
          p_delivery_code?: string
          p_note?: string
          p_photo_path?: string
          p_shipment_id: string
          p_signature_path?: string
          p_status: string
        }
        Returns: string
      }
      board_ticket: {
        Args: { p_actor: string; p_reference: string; p_trip: string }
        Returns: Json
      }
      book_quote_at_counter: {
        Args: {
          p_method: string
          p_quote_id: string
          p_receipt: string
          p_request_id: string
          p_staff: string
        }
        Returns: string
      }
      book_quotes_on_account: {
        Args: {
          p_batch_id: string
          p_channel: string
          p_method: string
          p_org: string
          p_quote_ids: string[]
          p_reference: string
        }
        Returns: {
          quote_id: string
          shipment_id: string
        }[]
      }
      buy_ship_fee: {
        Args: { p_currency: string; p_item_cost_minor: number }
        Returns: number
      }
      cancel_account_shipment: {
        Args: { p_actor: string; p_reason: string; p_shipment_id: string }
        Returns: string
      }
      cancel_buy_ship_request: {
        Args: { p_actor: string; p_id: string; p_reason: string }
        Returns: string
      }
      cancel_ticket: {
        Args: {
          p_actor: string
          p_reason: string
          p_ticket: string
          p_waive_fee?: boolean
        }
        Returns: Json
      }
      cancellation_fee_bps: {
        Args: { p_hours_left: number; p_policy: Json }
        Returns: number
      }
      collect_balance_at_counter: {
        Args: {
          p_charge_id: string
          p_method: string
          p_receipt: string
          p_staff: string
        }
        Returns: boolean
      }
      complete_refund: {
        Args: { p_provider_refund_id: string; p_refund_id: string }
        Returns: undefined
      }
      confirm_transport_booking: {
        Args: {
          p_hold: string
          p_idempotency_key: string
          p_luggage_grams: number
          p_luggage_pieces: number
          p_passengers: Json
          p_user: string
        }
        Returns: Json
      }
      create_operator_settlement: {
        Args: { p_actor: string; p_currency: string; p_operator: string }
        Returns: string
      }
      create_trip: {
        Args: {
          p_actor: string
          p_departure: string
          p_driver: string
          p_external_ref?: string
          p_route: string
          p_vehicle: string
        }
        Returns: string
      }
      decide_transport_refund: {
        Args: {
          p_actor: string
          p_note?: string
          p_refund: string
          p_status: string
        }
        Returns: undefined
      }
      delivered_shipment_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      department_revenue: {
        Args: { p_from: string; p_to: string }
        Returns: {
          amount_minor: number
          currency: string
          department: string
          line: string
        }[]
      }
      dispatch_delivery_job: {
        Args: {
          p_commission_minor: number
          p_currency: string
          p_kind: string
          p_offer_minutes: number
          p_partner_org_id: string
          p_rider_id: string
          p_shipment_id: string
        }
        Returns: string
      }
      driver_eligible: {
        Args: { p_driver: string; p_mode: string }
        Returns: boolean
      }
      ensure_wallet_account: {
        Args: {
          p_currency: string
          p_organization_id: string
          p_user_id: string
        }
        Returns: string
      }
      finalize_batch_payment: {
        Args: {
          p_amount_minor: number
          p_currency: string
          p_provider_transaction_id: string
          p_reference: string
        }
        Returns: string
      }
      finalize_buy_ship_payment: {
        Args: {
          p_amount_minor: number
          p_currency: string
          p_provider_transaction_id: string
          p_reference: string
        }
        Returns: string
      }
      finalize_verified_payment: {
        Args: {
          p_amount_minor: number
          p_currency: string
          p_payment_id: string
          p_provider_transaction_id: string
        }
        Returns: string
      }
      finalize_wallet_topup: {
        Args: {
          p_amount_minor: number
          p_currency: string
          p_provider_transaction_id: string
          p_reference: string
        }
        Returns: string
      }
      get_public_tracking: { Args: { p_tracking_id: string }; Returns: Json }
      hold_any_seats: {
        Args: { p_count: number; p_trip: string; p_user: string }
        Returns: string
      }
      hold_seats: {
        Args: { p_seats: string[]; p_trip: string; p_user: string }
        Returns: string
      }
      issue_credit_invoices: {
        Args: { p_period_start: string }
        Returns: number
      }
      mark_balance_charge_paid: {
        Args: {
          p_amount_minor: number
          p_charge_id: string
          p_currency: string
          p_provider: string
          p_provider_transaction_id: string
        }
        Returns: boolean
      }
      mark_rider_arrival: { Args: { p_job_id: string }; Returns: undefined }
      merchant_monthly_stats: {
        Args: { p_months?: number; p_org: string }
        Returns: {
          currency: string
          delivered: number
          month: string
          on_time: number
          shipments: number
          spend_minor: number
        }[]
      }
      merchant_top_routes: {
        Args: { p_months?: number; p_org: string }
        Returns: {
          currency: string
          destination_city_id: string
          origin_city_id: string
          shipments: number
          spend_minor: number
        }[]
      }
      my_earnings_balances: {
        Args: Record<PropertyKey, never>
        Returns: {
          available_minor: number
          currency: string
          earned_minor: number
          organization_id: string
          pending_minor: number
        }[]
      }
      my_sessions: {
        Args: Record<PropertyKey, never>
        Returns: {
          aal: string
          created_at: string
          id: string
          ip: string
          updated_at: string
          user_agent: string
        }[]
      }
      my_wallet_balances: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance_minor: number
          currency: string
          organization_id: string
          wallet_id: string
        }[]
      }
      operator_eligible: {
        Args: { p_mode: string; p_operator: string }
        Returns: boolean
      }
      org_account_balances: {
        Args: { p_org: string }
        Returns: {
          balance_minor: number
          credit_used_minor: number
          currency: string
        }[]
      }
      pay_buy_ship_from_wallet: {
        Args: { p_id: string; p_user: string }
        Returns: string
      }
      post_ledger_transfer: {
        Args: {
          p_amount_minor: number
          p_credit_account: string
          p_debit_account: string
          p_kind: string
          p_reference: string
        }
        Returns: string
      }
      post_wallet_transfer: {
        Args: {
          p_amount_minor: number
          p_credit_account: string
          p_debit_account: string
          p_kind: string
          p_reference: string
        }
        Returns: string
      }
      price_seat_hold: {
        Args: { p_hold: string; p_luggage_grams: number; p_passengers: Json }
        Returns: Json
      }
      publish_rate_card: {
        Args: { p_rate_card_id: string }
        Returns: undefined
      }
      quote_buy_ship_request: {
        Args: {
          p_actor: string
          p_duties_minor: number
          p_expires_at: string
          p_id: string
          p_item_cost_minor: number
          p_note: string
          p_shipping_minor: number
        }
        Returns: number
      }
      rate_delivery: {
        Args: { p_comment?: string; p_job_id: string; p_rating: number }
        Returns: string
      }
      rate_limit_hit: {
        Args: { p_key: string; p_window_seconds: number }
        Returns: number
      }
      rate_limit_peek: {
        Args: { p_key: string; p_window_seconds: number }
        Returns: number
      }
      record_rider_location: {
        Args: { p_lat: number; p_lng: number; p_shipment_id: string }
        Returns: undefined
      }
      record_trip_event: {
        Args: {
          p_actor: string
          p_delay_minutes?: number
          p_lat?: number
          p_lng?: number
          p_note?: string
          p_source: string
          p_status: string
          p_trip: string
        }
        Returns: number
      }
      release_expired_seat_holds: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      request_partner_payout: {
        Args: {
          p_amount_minor: number
          p_currency: string
          p_partner_org_id: string
          p_rider_id: string
        }
        Returns: string
      }
      respond_delivery_job: {
        Args: { p_accept: boolean; p_job_id: string }
        Returns: string
      }
      respond_partner_job: {
        Args: { p_accept: boolean; p_job_id: string }
        Returns: string
      }
      route_eligible: { Args: { p_route: string }; Returns: boolean }
      run_due_settlements: { Args: Record<PropertyKey, never>; Returns: number }
      set_rider_presence: { Args: { p_online: boolean }; Returns: undefined }
      set_transport_service_status: {
        Args: {
          p_actor: string
          p_note: string
          p_service: string
          p_status: string
        }
        Returns: string
      }
      settle_credit_invoice: {
        Args: {
          p_amount_minor: number
          p_currency: string
          p_invoice_id: string
          p_method: string
          p_provider_transaction_id: string
        }
        Returns: string
      }
      settle_measurement: {
        Args: { p_actor: string; p_measurement_id: string }
        Returns: {
          amount_minor: number
          kind: string
          record_id: string
        }[]
      }
      shipment_net_paid: { Args: { p_shipment_id: string }; Returns: number }
      sign_off_compliance_item: {
        Args: { p_actor: string; p_item: string; p_note: string }
        Returns: undefined
      }
      start_partner_application: {
        Args: {
          p_address: string
          p_business_type: string
          p_country_code: string
          p_name: string
          p_registration_number: string
        }
        Returns: string
      }
      submit_business_verification: {
        Args: { p_organization_id: string }
        Returns: Database["public"]["Enums"]["approval_status"]
      }
      submit_partner_application: {
        Args: { p_organization_id: string }
        Returns: Database["public"]["Enums"]["approval_status"]
      }
      submit_rider_application: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["approval_status"]
      }
      submit_trip_rating: {
        Args: {
          p_booking: string
          p_review: string
          p_scores: Json
          p_user: string
        }
        Returns: string
      }
      system_ledger_account: {
        Args: { p_currency: string; p_kind: string }
        Returns: string
      }
      transport_document_expiry_sweep: {
        Args: Record<PropertyKey, never>
        Returns: {
          document_id: string
          expires_on: string
          kind: string
          state: string
          subject_id: string
          subject_type: string
        }[]
      }
      transport_time_notices: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      trip_booking_terms: {
        Args: { p_seat_class?: string; p_trip: string }
        Returns: Json
      }
      trip_next_statuses: { Args: { p_status: string }; Returns: string[] }
      vehicle_eligible: { Args: { p_vehicle: string }; Returns: boolean }
    }
    Enums: {
      account_type: "personal" | "business"
      app_role:
        | "customer"
        | "merchant_owner"
        | "merchant_staff"
        | "rider"
        | "partner_admin"
        | "partner_staff"
        | "super_admin"
        | "country_admin"
        | "office_manager"
        | "operations_manager"
        | "finance_officer"
        | "support_agent"
        | "partner_manager"
        | "transport_manager"
        | "road_transport_manager"
        | "sea_transport_manager"
        | "air_transport_manager"
        | "logistics_manager"
        | "dispatch_officer"
        | "driver"
        | "transport_partner_admin"
        | "transport_partner_staff"
      approval_status:
        | "draft"
        | "submitted"
        | "approved"
        | "rejected"
        | "suspended"
      org_kind: "merchant" | "partner" | "transport_operator"
      vehicle_type: "motorcycle" | "tricycle" | "van"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_type: ["personal", "business"],
      app_role: [
        "customer",
        "merchant_owner",
        "merchant_staff",
        "rider",
        "partner_admin",
        "partner_staff",
        "super_admin",
        "country_admin",
        "office_manager",
        "operations_manager",
        "finance_officer",
        "support_agent",
        "partner_manager",
        "transport_manager",
        "road_transport_manager",
        "sea_transport_manager",
        "air_transport_manager",
        "logistics_manager",
        "dispatch_officer",
        "driver",
        "transport_partner_admin",
        "transport_partner_staff",
      ],
      approval_status: [
        "draft",
        "submitted",
        "approved",
        "rejected",
        "suspended",
      ],
      org_kind: ["merchant", "partner", "transport_operator"],
      vehicle_type: ["motorcycle", "tricycle", "van"],
    },
  },
} as const
