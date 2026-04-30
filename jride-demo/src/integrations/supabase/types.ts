export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      driver_bank_accounts: {
        Row: {
          account_holder_name: string
          account_number_encrypted: string
          bank_name: string
          branch_code: string | null
          created_at: string
          driver_id: string
          encryption_key_reference: string | null
          id: string
          is_default: boolean
          updated_at: string
        }
        Insert: {
          account_holder_name: string
          account_number_encrypted: string
          bank_name: string
          branch_code?: string | null
          created_at?: string
          driver_id: string
          encryption_key_reference?: string | null
          id?: string
          is_default?: boolean
          updated_at?: string
        }
        Update: {
          account_holder_name?: string
          account_number_encrypted?: string
          bank_name?: string
          branch_code?: string | null
          created_at?: string
          driver_id?: string
          encryption_key_reference?: string | null
          id?: string
          is_default?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_bank_accounts_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_documents: {
        Row: {
          created_at: string
          document_type: Database["public"]["Enums"]["driver_document_type"]
          driver_id: string
          expires_at: string | null
          id: string
          review_status: Database["public"]["Enums"]["document_review_status"]
          reviewed_at: string | null
          storage_path: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          document_type: Database["public"]["Enums"]["driver_document_type"]
          driver_id: string
          expires_at?: string | null
          id?: string
          review_status?: Database["public"]["Enums"]["document_review_status"]
          reviewed_at?: string | null
          storage_path: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          document_type?: Database["public"]["Enums"]["driver_document_type"]
          driver_id?: string
          expires_at?: string | null
          id?: string
          review_status?: Database["public"]["Enums"]["document_review_status"]
          reviewed_at?: string | null
          storage_path?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_documents_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_locations: {
        Row: {
          driver_id: string
          heading: number | null
          id: string
          lat: number
          lng: number
          recorded_at: string
          ride_id: string | null
          speed: number | null
          updated_at: string
        }
        Insert: {
          driver_id: string
          heading?: number | null
          id?: string
          lat: number
          lng: number
          recorded_at?: string
          ride_id?: string | null
          speed?: number | null
          updated_at?: string
        }
        Update: {
          driver_id?: string
          heading?: number | null
          id?: string
          lat?: number
          lng?: number
          recorded_at?: string
          ride_id?: string | null
          speed?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_locations_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_locations_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_profiles: {
        Row: {
          account_status: Database["public"]["Enums"]["account_status"]
          background_check_status: Database["public"]["Enums"]["background_check_status"]
          created_at: string
          current_lat: number | null
          current_lng: number | null
          date_of_birth: string | null
          email: string | null
          full_name: string | null
          id: string
          is_online: boolean
          last_seen: string | null
          license_expiry: string | null
          license_number: string | null
          national_id: string | null
          phone: string | null
          profile_photo_url: string | null
          updated_at: string
        }
        Insert: {
          account_status?: Database["public"]["Enums"]["account_status"]
          background_check_status?: Database["public"]["Enums"]["background_check_status"]
          created_at?: string
          current_lat?: number | null
          current_lng?: number | null
          date_of_birth?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          is_online?: boolean
          last_seen?: string | null
          license_expiry?: string | null
          license_number?: string | null
          national_id?: string | null
          phone?: string | null
          profile_photo_url?: string | null
          updated_at?: string
        }
        Update: {
          account_status?: Database["public"]["Enums"]["account_status"]
          background_check_status?: Database["public"]["Enums"]["background_check_status"]
          created_at?: string
          current_lat?: number | null
          current_lng?: number | null
          date_of_birth?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          is_online?: boolean
          last_seen?: string | null
          license_expiry?: string | null
          license_number?: string | null
          national_id?: string | null
          phone?: string | null
          profile_photo_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      driver_trip_earnings: {
        Row: {
          commission_amount: number
          created_at: string
          driver_id: string
          gross_fare: number
          id: string
          net_earnings: number
          status: Database["public"]["Enums"]["earning_status"]
          trip_id: string
          updated_at: string
        }
        Insert: {
          commission_amount?: number
          created_at?: string
          driver_id: string
          gross_fare: number
          id?: string
          net_earnings: number
          status?: Database["public"]["Enums"]["earning_status"]
          trip_id: string
          updated_at?: string
        }
        Update: {
          commission_amount?: number
          created_at?: string
          driver_id?: string
          gross_fare?: number
          id?: string
          net_earnings?: number
          status?: Database["public"]["Enums"]["earning_status"]
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_trip_earnings_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_trip_earnings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: true
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          data: Json
          driver_id: string | null
          id: string
          is_read: boolean
          message: string
          read_at: string | null
          title: string
          trip_id: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          data?: Json
          driver_id?: string | null
          id?: string
          is_read?: boolean
          message: string
          read_at?: string | null
          title: string
          trip_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          data?: Json
          driver_id?: string | null
          id?: string
          is_read?: boolean
          message?: string
          read_at?: string | null
          title?: string
          trip_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          card_brand: string | null
          card_last4: string | null
          created_at: string
          expiry_month: number | null
          expiry_year: number | null
          id: string
          is_default: boolean
          provider: Database["public"]["Enums"]["payment_method_provider"]
          provider_customer_id: string | null
          provider_token: string
          updated_at: string
          user_id: string
        }
        Insert: {
          card_brand?: string | null
          card_last4?: string | null
          created_at?: string
          expiry_month?: number | null
          expiry_year?: number | null
          id?: string
          is_default?: boolean
          provider: Database["public"]["Enums"]["payment_method_provider"]
          provider_customer_id?: string | null
          provider_token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          card_brand?: string | null
          card_last4?: string | null
          created_at?: string
          expiry_month?: number | null
          expiry_year?: number | null
          id?: string
          is_default?: boolean
          provider?: Database["public"]["Enums"]["payment_method_provider"]
          provider_customer_id?: string | null
          provider_token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payout_requests: {
        Row: {
          amount: number
          bank_account_id: string | null
          created_at: string
          driver_id: string
          failed_at: string | null
          failure_reason: string | null
          id: string
          processed_at: string | null
          requested_at: string
          status: Database["public"]["Enums"]["payout_status"]
          updated_at: string
          wallet_id: string
        }
        Insert: {
          amount: number
          bank_account_id?: string | null
          created_at?: string
          driver_id: string
          failed_at?: string | null
          failure_reason?: string | null
          id?: string
          processed_at?: string | null
          requested_at?: string
          status?: Database["public"]["Enums"]["payout_status"]
          updated_at?: string
          wallet_id: string
        }
        Update: {
          amount?: number
          bank_account_id?: string | null
          created_at?: string
          driver_id?: string
          failed_at?: string | null
          failure_reason?: string | null
          id?: string
          processed_at?: string | null
          requested_at?: string
          status?: Database["public"]["Enums"]["payout_status"]
          updated_at?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_requests_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "driver_bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_requests_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_requests_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: Database["public"]["Enums"]["account_status"]
          avatar_url: string | null
          created_at: string
          date_of_birth: string | null
          display_name: string | null
          email: string | null
          full_name: string | null
          home_address: string | null
          home_lat: number | null
          home_lng: number | null
          id: string
          phone: string | null
          profile_photo_url: string | null
          updated_at: string
          user_id: string
          work_address: string | null
          work_lat: number | null
          work_lng: number | null
        }
        Insert: {
          account_status?: Database["public"]["Enums"]["account_status"]
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          home_address?: string | null
          home_lat?: number | null
          home_lng?: number | null
          id?: string
          phone?: string | null
          profile_photo_url?: string | null
          updated_at?: string
          user_id: string
          work_address?: string | null
          work_lat?: number | null
          work_lng?: number | null
        }
        Update: {
          account_status?: Database["public"]["Enums"]["account_status"]
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          home_address?: string | null
          home_lat?: number | null
          home_lng?: number | null
          id?: string
          phone?: string | null
          profile_photo_url?: string | null
          updated_at?: string
          user_id?: string
          work_address?: string | null
          work_lat?: number | null
          work_lng?: number | null
        }
        Relationships: []
      }
      promotions: {
        Row: {
          code: string
          created_at: string
          description: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          expiry_date: string | null
          id: string
          is_active: boolean
          updated_at: string
          usage_count: number
          usage_limit: number | null
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          expiry_date?: string | null
          id?: string
          is_active?: boolean
          updated_at?: string
          usage_count?: number
          usage_limit?: number | null
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          discount_type?: Database["public"]["Enums"]["discount_type"]
          discount_value?: number
          expiry_date?: string | null
          id?: string
          is_active?: boolean
          updated_at?: string
          usage_count?: number
          usage_limit?: number | null
        }
        Relationships: []
      }
      reward_transactions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          points: number
          transaction_type: Database["public"]["Enums"]["reward_transaction_type"]
          trip_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          points: number
          transaction_type: Database["public"]["Enums"]["reward_transaction_type"]
          trip_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          points?: number
          transaction_type?: Database["public"]["Enums"]["reward_transaction_type"]
          trip_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_transactions_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
        ]
      }
      rides: {
        Row: {
          accepted_at: string | null
          base_fare: number | null
          booking_fee: number | null
          cancelled_at: string | null
          cancelled_by_role: Database["public"]["Enums"]["app_role"] | null
          completed_at: string | null
          created_at: string
          distance_cost: number | null
          distance_km: number | null
          driver_id: string | null
          dropoff_address: string
          dropoff_lat: number | null
          dropoff_lng: number | null
          duration_minutes: number | null
          failure_reason: string | null
          fare: number | null
          id: string
          pickup_address: string
          pickup_lat: number | null
          pickup_lng: number | null
          promotion_id: string | null
          rating: number | null
          requested_at: string
          rider_id: string
          started_at: string | null
          status: string
          surge_multiplier: number | null
          time_cost: number | null
          updated_at: string
          vehicle_id: string | null
          vehicle_type: string | null
        }
        Insert: {
          accepted_at?: string | null
          base_fare?: number | null
          booking_fee?: number | null
          cancelled_at?: string | null
          cancelled_by_role?: Database["public"]["Enums"]["app_role"] | null
          completed_at?: string | null
          created_at?: string
          distance_cost?: number | null
          distance_km?: number | null
          driver_id?: string | null
          dropoff_address: string
          dropoff_lat?: number | null
          dropoff_lng?: number | null
          duration_minutes?: number | null
          failure_reason?: string | null
          fare?: number | null
          id?: string
          pickup_address: string
          pickup_lat?: number | null
          pickup_lng?: number | null
          promotion_id?: string | null
          rating?: number | null
          requested_at?: string
          rider_id: string
          started_at?: string | null
          status?: string
          surge_multiplier?: number | null
          time_cost?: number | null
          updated_at?: string
          vehicle_id?: string | null
          vehicle_type?: string | null
        }
        Update: {
          accepted_at?: string | null
          base_fare?: number | null
          booking_fee?: number | null
          cancelled_at?: string | null
          cancelled_by_role?: Database["public"]["Enums"]["app_role"] | null
          completed_at?: string | null
          created_at?: string
          distance_cost?: number | null
          distance_km?: number | null
          driver_id?: string | null
          dropoff_address?: string
          dropoff_lat?: number | null
          dropoff_lng?: number | null
          duration_minutes?: number | null
          failure_reason?: string | null
          fare?: number | null
          id?: string
          pickup_address?: string
          pickup_lat?: number | null
          pickup_lng?: number | null
          promotion_id?: string | null
          rating?: number | null
          requested_at?: string
          rider_id?: string
          started_at?: string | null
          status?: string
          surge_multiplier?: number | null
          time_cost?: number | null
          updated_at?: string
          vehicle_id?: string | null
          vehicle_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rides_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_feedback: {
        Row: {
          created_at: string
          driver_id: string
          feedback: string | null
          id: string
          rating: number
          rider_id: string
          trip_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          driver_id: string
          feedback?: string | null
          id?: string
          rating: number
          rider_id: string
          trip_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          driver_id?: string
          feedback?: string | null
          id?: string
          rating?: number
          rider_id?: string
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_feedback_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_feedback_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: true
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          payment_method_id: string | null
          provider: Database["public"]["Enums"]["payment_method_provider"] | null
          provider_reference: string | null
          rider_id: string
          status: Database["public"]["Enums"]["payment_status"]
          trip_id: string
          updated_at: string
          wallet_transaction_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          payment_method_id?: string | null
          provider?: Database["public"]["Enums"]["payment_method_provider"] | null
          provider_reference?: string | null
          rider_id: string
          status?: Database["public"]["Enums"]["payment_status"]
          trip_id: string
          updated_at?: string
          wallet_transaction_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          payment_method_id?: string | null
          provider?: Database["public"]["Enums"]["payment_method_provider"] | null
          provider_reference?: string | null
          rider_id?: string
          status?: Database["public"]["Enums"]["payment_status"]
          trip_id?: string
          updated_at?: string
          wallet_transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_payments_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_payments_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: true
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_payments_wallet_transaction_id_fkey"
            columns: ["wallet_transaction_id"]
            isOneToOne: false
            referencedRelation: "wallet_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_locations: {
        Row: {
          lat: number
          lng: number
          updated_at: string
          user_id: string
        }
        Insert: {
          lat: number
          lng: number
          updated_at?: string
          user_id: string
        }
        Update: {
          lat?: number
          lng?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_promotions: {
        Row: {
          created_at: string
          id: string
          promotion_id: string
          updated_at: string
          used: boolean
          used_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          promotion_id: string
          updated_at?: string
          used?: boolean
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          promotion_id?: string
          updated_at?: string
          used?: boolean
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_promotions_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_reward_balances: {
        Row: {
          created_at: string
          lifetime_points: number
          points_balance: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          lifetime_points?: number
          points_balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          lifetime_points?: number
          points_balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_saved_locations: {
        Row: {
          address: string
          created_at: string
          id: string
          label: string
          lat: number
          lng: number
          updated_at: string
          user_id: string
        }
        Insert: {
          address: string
          created_at?: string
          id?: string
          label: string
          lat: number
          lng: number
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string
          created_at?: string
          id?: string
          label?: string
          lat?: number
          lng?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          color: string | null
          created_at: string
          driver_id: string
          id: string
          inspection_expiry: string | null
          inspection_status: Database["public"]["Enums"]["vehicle_inspection_status"]
          insurance_expiry: string | null
          insurance_policy_number: string | null
          insurance_provider: string | null
          is_active: boolean
          license_plate: string
          make: string
          model: string
          updated_at: string
          year: number | null
        }
        Insert: {
          color?: string | null
          created_at?: string
          driver_id: string
          id?: string
          inspection_expiry?: string | null
          inspection_status?: Database["public"]["Enums"]["vehicle_inspection_status"]
          insurance_expiry?: string | null
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          is_active?: boolean
          license_plate: string
          make: string
          model: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          color?: string | null
          created_at?: string
          driver_id?: string
          id?: string
          inspection_expiry?: string | null
          inspection_status?: Database["public"]["Enums"]["vehicle_inspection_status"]
          insurance_expiry?: string | null
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          is_active?: boolean
          license_plate?: string
          make?: string
          model?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance: number
          created_at: string
          currency: string
          id: string
          owner_id: string
          owner_type: Database["public"]["Enums"]["wallet_owner_type"]
          updated_at: string
        }
        Insert: {
          balance?: number
          created_at?: string
          currency?: string
          id?: string
          owner_id: string
          owner_type: Database["public"]["Enums"]["wallet_owner_type"]
          updated_at?: string
        }
        Update: {
          balance?: number
          created_at?: string
          currency?: string
          id?: string
          owner_id?: string
          owner_type?: Database["public"]["Enums"]["wallet_owner_type"]
          updated_at?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          id: string
          metadata: Json
          owner_id: string
          owner_type: Database["public"]["Enums"]["wallet_owner_type"]
          reference: string
          status: Database["public"]["Enums"]["wallet_transaction_status"]
          transaction_type: Database["public"]["Enums"]["wallet_transaction_type"]
          trip_id: string | null
          wallet_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json
          owner_id: string
          owner_type: Database["public"]["Enums"]["wallet_owner_type"]
          reference: string
          status?: Database["public"]["Enums"]["wallet_transaction_status"]
          transaction_type: Database["public"]["Enums"]["wallet_transaction_type"]
          trip_id?: string | null
          wallet_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json
          owner_id?: string
          owner_type?: Database["public"]["Enums"]["wallet_owner_type"]
          reference?: string
          status?: Database["public"]["Enums"]["wallet_transaction_status"]
          transaction_type?: Database["public"]["Enums"]["wallet_transaction_type"]
          trip_id?: string | null
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      account_status: "pending" | "active" | "suspended" | "disabled"
      app_role: "rider" | "driver"
      background_check_status: "pending" | "approved" | "rejected" | "expired"
      discount_type: "percentage" | "fixed"
      document_review_status: "pending" | "approved" | "rejected" | "expired"
      driver_document_type:
        | "license"
        | "national_id"
        | "insurance"
        | "inspection"
        | "profile_photo"
        | "other"
      earning_status: "pending" | "available" | "paid" | "reversed"
      payment_method_provider: "stripe" | "paystack" | "flutterwave" | "manual" | "other"
      payment_status: "pending" | "authorized" | "paid" | "failed" | "refunded" | "cancelled"
      payout_status: "pending" | "processed" | "failed" | "cancelled"
      reward_transaction_type: "earn" | "redeem" | "adjust"
      vehicle_inspection_status: "pending" | "approved" | "rejected" | "expired"
      wallet_owner_type: "user" | "driver"
      wallet_transaction_status: "pending" | "completed" | "failed" | "reversed"
      wallet_transaction_type: "credit" | "debit"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      account_status: ["pending", "active", "suspended", "disabled"],
      app_role: ["rider", "driver"],
      background_check_status: ["pending", "approved", "rejected", "expired"],
      discount_type: ["percentage", "fixed"],
      document_review_status: ["pending", "approved", "rejected", "expired"],
      driver_document_type: [
        "license",
        "national_id",
        "insurance",
        "inspection",
        "profile_photo",
        "other",
      ],
      earning_status: ["pending", "available", "paid", "reversed"],
      payment_method_provider: ["stripe", "paystack", "flutterwave", "manual", "other"],
      payment_status: ["pending", "authorized", "paid", "failed", "refunded", "cancelled"],
      payout_status: ["pending", "processed", "failed", "cancelled"],
      reward_transaction_type: ["earn", "redeem", "adjust"],
      vehicle_inspection_status: ["pending", "approved", "rejected", "expired"],
      wallet_owner_type: ["user", "driver"],
      wallet_transaction_status: ["pending", "completed", "failed", "reversed"],
      wallet_transaction_type: ["credit", "debit"],
    },
  },
} as const
