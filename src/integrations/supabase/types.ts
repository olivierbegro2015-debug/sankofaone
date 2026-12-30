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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      account_deletions: {
        Row: {
          attempts: number
          auth_deleted_at: string | null
          completed_at: string | null
          email: string | null
          last_error: string | null
          requested_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          auth_deleted_at?: string | null
          completed_at?: string | null
          email?: string | null
          last_error?: string | null
          requested_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          auth_deleted_at?: string | null
          completed_at?: string | null
          email?: string | null
          last_error?: string | null
          requested_at?: string
          user_id?: string
        }
        Relationships: []
      }
      acquisition_campaign_events: {
        Row: {
          action: string
          actor: string
          at: string
          campaign_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          at?: string
          campaign_id: string
          id?: string
        }
        Update: {
          action?: string
          actor?: string
          at?: string
          campaign_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "acquisition_campaign_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "acquisition_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      acquisition_campaigns: {
        Row: {
          active: boolean
          channel: string
          code: string
          country: string
          created_at: string
          created_by: string
          id: string
          name: string
          revision: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          channel: string
          code: string
          country: string
          created_at?: string
          created_by: string
          id?: string
          name: string
          revision?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          channel?: string
          code?: string
          country?: string
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          revision?: number
          updated_at?: string
        }
        Relationships: []
      }
      act_template_validations: {
        Row: {
          basis: string
          change_type: string
          checklist: Json | null
          comment: string
          country: string
          created_at: string
          decision: string
          designation_id: string | null
          fingerprint: string
          id: string
          reviewer_id: string
          reviewer_name: string
        }
        ComputedFields: never
        Insert: {
          basis: string
          change_type: string
          checklist?: Json | null
          comment: string
          country: string
          created_at?: string
          decision: string
          designation_id?: string | null
          fingerprint: string
          id?: string
          reviewer_id: string
          reviewer_name?: string
        }
        Update: {
          basis?: string
          change_type?: string
          checklist?: Json | null
          comment?: string
          country?: string
          created_at?: string
          decision?: string
          designation_id?: string | null
          fingerprint?: string
          id?: string
          reviewer_id?: string
          reviewer_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "act_template_validations_designation_id_fkey"
            columns: ["designation_id"]
            isOneToOne: false
            referencedRelation: "reviewer_designations"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_book_entries: {
        Row: {
          amount: number
          author_id: string
          author_name: string
          business_id: string
          corrects_id: string | null
          counterpart: string
          currency: string
          id: string
          label: string
          nature: string
          operation_date: string
          payment: string
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          author_id: string
          author_name: string
          business_id: string
          corrects_id?: string | null
          counterpart: string
          currency: string
          id?: string
          label: string
          nature: string
          operation_date: string
          payment: string
          recorded_at?: string
        }
        Update: {
          amount?: number
          author_id?: string
          author_name?: string
          business_id?: string
          corrects_id?: string | null
          counterpart?: string
          currency?: string
          id?: string
          label?: string
          nature?: string
          operation_date?: string
          payment?: string
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_book_entries_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_book_entries_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: false
            referencedRelation: "activity_book_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_export_log: {
        Row: {
          created_at: string
          id: number
          kind: string
          row_count: number
          scope: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          kind: string
          row_count: number
          scope: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: never
          kind?: string
          row_count?: number
          scope?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_scope_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          email: string
          id: string
          scope: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          email: string
          id?: string
          scope: string
          user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          email?: string
          id?: string
          scope?: string
          user_id?: string | null
        }
        Relationships: []
      }
      admin_scopes: {
        Row: {
          created_at: string
          id: string
          scope: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          scope: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          scope?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_cost_settings: {
        Row: {
          feature_caps: NonNullable<Json>
          id: string
          input_usd_per_mtok: number | null
          output_usd_per_mtok: number | null
          updated_at: string
          updated_by: string | null
          user_cap_usd: number | null
        }
        ComputedFields: never
        Insert: {
          feature_caps?: NonNullable<Json>
          id?: string
          input_usd_per_mtok?: number | null
          output_usd_per_mtok?: number | null
          updated_at?: string
          updated_by?: string | null
          user_cap_usd?: number | null
        }
        Update: {
          feature_caps?: NonNullable<Json>
          id?: string
          input_usd_per_mtok?: number | null
          output_usd_per_mtok?: number | null
          updated_at?: string
          updated_by?: string | null
          user_cap_usd?: number | null
        }
        Relationships: []
      }
      ai_entitlement_ledger: {
        Row: {
          business_id: string | null
          category: string
          created_at: string
          feature: string
          id: number
          measure: string
          mode: string
          policy_version: string
          quota: number
          request_id: string
          unit: string
          units: number
          used_before: number
          user_id: string
          wallet_key: string
          wallet_kind: string
          would_block: boolean
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          category: string
          created_at?: string
          feature: string
          id?: number
          measure?: string
          mode?: string
          policy_version: string
          quota: number
          request_id: string
          unit?: string
          units?: number
          used_before: number
          user_id: string
          wallet_key: string
          wallet_kind: string
          would_block: boolean
        }
        Update: {
          business_id?: string | null
          category?: string
          created_at?: string
          feature?: string
          id?: number
          measure?: string
          mode?: string
          policy_version?: string
          quota?: number
          request_id?: string
          unit?: string
          units?: number
          used_before?: number
          user_id?: string
          wallet_key?: string
          wallet_kind?: string
          would_block?: boolean
        }
        Relationships: []
      }
      ai_interactions: {
        Row: {
          business_id: string | null
          channel: string
          country: string | null
          created_at: string
          duration_ms: number | null
          feature: string
          id: string
          input_tokens: number | null
          intent: string
          lang: string | null
          model: string | null
          outcome: string
          output_tokens: number | null
          prompt_version: string
          redactions: number
          refusal: string | null
          rules_version: string
          source_ids: string[]
          tools: string[]
          uncertainty: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          channel?: string
          country?: string | null
          created_at?: string
          duration_ms?: number | null
          feature?: string
          id?: string
          input_tokens?: number | null
          intent: string
          lang?: string | null
          model?: string | null
          outcome: string
          output_tokens?: number | null
          prompt_version: string
          redactions?: number
          refusal?: string | null
          rules_version: string
          source_ids?: string[]
          tools?: string[]
          uncertainty?: boolean
          user_id: string
        }
        Update: {
          business_id?: string | null
          channel?: string
          country?: string | null
          created_at?: string
          duration_ms?: number | null
          feature?: string
          id?: string
          input_tokens?: number | null
          intent?: string
          lang?: string | null
          model?: string | null
          outcome?: string
          output_tokens?: number | null
          prompt_version?: string
          redactions?: number
          refusal?: string | null
          rules_version?: string
          source_ids?: string[]
          tools?: string[]
          uncertainty?: boolean
          user_id?: string
        }
        Relationships: []
      }
      ai_usage: {
        Row: {
          count: number
          day: string
          feature: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          day?: string
          feature: string
          subject: string
        }
        Update: {
          count?: number
          day?: string
          feature?: string
          subject?: string
        }
        Relationships: []
      }
      api_access_requests: {
        Row: {
          app_name: string
          client_id: string | null
          countries: string[]
          created_at: string
          family: string
          id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scopes: string[]
          status: string
          use_case: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_name: string
          client_id?: string | null
          countries?: string[]
          created_at?: string
          family: string
          id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scopes: string[]
          status?: string
          use_case: string
          user_id: string
        }
        Update: {
          app_name?: string
          client_id?: string | null
          countries?: string[]
          created_at?: string
          family?: string
          id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scopes?: string[]
          status?: string
          use_case?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_access_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "api_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      api_clients: {
        Row: {
          agreement_reference: string | null
          contact_email: string | null
          countries: string[]
          created_at: string
          created_by: string
          family: string
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          partner_user_id: string | null
          public_id: string
          revoked_at: string | null
          scopes: string[]
          status: string
          team_alerts: boolean
        }
        ComputedFields: never
        Insert: {
          agreement_reference?: string | null
          contact_email?: string | null
          countries?: string[]
          created_at?: string
          created_by: string
          family: string
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          partner_user_id?: string | null
          public_id: string
          revoked_at?: string | null
          scopes: string[]
          status?: string
          team_alerts?: boolean
        }
        Update: {
          agreement_reference?: string | null
          contact_email?: string | null
          countries?: string[]
          created_at?: string
          created_by?: string
          family?: string
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          partner_user_id?: string | null
          public_id?: string
          revoked_at?: string | null
          scopes?: string[]
          status?: string
          team_alerts?: boolean
        }
        Relationships: []
      }
      api_grants: {
        Row: {
          business_id: string
          client_id: string
          created_at: string
          granted_by: string
          id: string
          revoked_at: string | null
          revoked_by: string | null
          scopes: string[]
        }
        ComputedFields: never
        Insert: {
          business_id: string
          client_id: string
          created_at?: string
          granted_by: string
          id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          scopes: string[]
        }
        Update: {
          business_id?: string
          client_id?: string
          created_at?: string
          granted_by?: string
          id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          scopes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "api_grants_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_grants_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "api_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      api_request_log: {
        Row: {
          client_id: string
          created_at: string
          id: number
          method: string
          route: string
          status: number
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          id?: number
          method: string
          route: string
          status: number
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: number
          method?: string
          route?: string
          status?: number
        }
        Relationships: [
          {
            foreignKeyName: "api_request_log_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "api_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      api_submission_events: {
        Row: {
          actor: string
          created_at: string
          detail: string | null
          event: string
          id: number
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          created_at?: string
          detail?: string | null
          event: string
          id?: number
          submission_id: string
        }
        Update: {
          actor?: string
          created_at?: string
          detail?: string | null
          event?: string
          id?: number
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_submission_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "api_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      api_submissions: {
        Row: {
          business_id: string | null
          claim_token_hash: string
          client_id: string
          consent: NonNullable<Json>
          country: string
          created_at: string
          decided_at: string | null
          expires_at: string
          external_ref: string
          id: string
          kind: string
          payload: Json | null
          payload_hash: string
          progress_shared: boolean
          record_id: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          claim_token_hash: string
          client_id: string
          consent: NonNullable<Json>
          country: string
          created_at?: string
          decided_at?: string | null
          expires_at: string
          external_ref: string
          id?: string
          kind: string
          payload?: Json | null
          payload_hash: string
          progress_shared?: boolean
          record_id?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          business_id?: string | null
          claim_token_hash?: string
          client_id?: string
          consent?: NonNullable<Json>
          country?: string
          created_at?: string
          decided_at?: string | null
          expires_at?: string
          external_ref?: string
          id?: string
          kind?: string
          payload?: Json | null
          payload_hash?: string
          progress_shared?: boolean
          record_id?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_submissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "api_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      api_webhook_deliveries: {
        Row: {
          attempts: number
          audit_seq: number
          business_id: string
          created_at: string
          delivered_at: string | null
          event: string
          id: string
          last_error: string | null
          last_status: number | null
          next_attempt_at: string
          payload: NonNullable<Json>
          status: string
          webhook_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          audit_seq: number
          business_id: string
          created_at?: string
          delivered_at?: string | null
          event: string
          id?: string
          last_error?: string | null
          last_status?: number | null
          next_attempt_at?: string
          payload: NonNullable<Json>
          status?: string
          webhook_id: string
        }
        Update: {
          attempts?: number
          audit_seq?: number
          business_id?: string
          created_at?: string
          delivered_at?: string | null
          event?: string
          id?: string
          last_error?: string | null
          last_status?: number | null
          next_attempt_at?: string
          payload?: NonNullable<Json>
          status?: string
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_webhook_deliveries_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "api_webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      api_webhooks: {
        Row: {
          client_id: string
          created_at: string
          events: string[]
          failures: number
          id: string
          last_seq: number
          secret: string
          status: string
          url: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          events: string[]
          failures?: number
          id?: string
          last_seq?: number
          secret: string
          status?: string
          url: string
        }
        Update: {
          client_id?: string
          created_at?: string
          events?: string[]
          failures?: number
          id?: string
          last_seq?: number
          secret?: string
          status?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_webhooks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "api_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      audit: {
        Row: {
          action: string
          actor: string
          business_id: string
          created_at: string
          hash: string
          id: string
          previous_hash: string
          seq: number
          target_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          business_id: string
          created_at?: string
          hash: string
          id?: string
          previous_hash: string
          seq?: number
          target_id: string
        }
        Update: {
          action?: string
          actor?: string
          business_id?: string
          created_at?: string
          hash?: string
          id?: string
          previous_hash?: string
          seq?: number
          target_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      auth_challenges: {
        Row: {
          attempts: number
          channel: string
          code_hash: string
          consumed_at: string | null
          country: string | null
          created_at: string
          delivery_error: string | null
          delivery_status: string
          expires_at: string
          id: string
          ip_hash: string | null
          max_attempts: number
          operation: string
          phone_e164: string
          phone_hash: string
          provider_message_id: string | null
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channel?: string
          code_hash: string
          consumed_at?: string | null
          country?: string | null
          created_at?: string
          delivery_error?: string | null
          delivery_status?: string
          expires_at: string
          id?: string
          ip_hash?: string | null
          max_attempts?: number
          operation: string
          phone_e164: string
          phone_hash: string
          provider_message_id?: string | null
          session_id?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          channel?: string
          code_hash?: string
          consumed_at?: string | null
          country?: string | null
          created_at?: string
          delivery_error?: string | null
          delivery_status?: string
          expires_at?: string
          id?: string
          ip_hash?: string | null
          max_attempts?: number
          operation?: string
          phone_e164?: string
          phone_hash?: string
          provider_message_id?: string | null
          session_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      auth_channel_settings: {
        Row: {
          channel: string
          code_ttl_seconds: number
          countries: string[]
          enabled: boolean
          max_attempts: number
          monthly_message_cap: number
          test_mode: boolean
          test_numbers: string[]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          channel: string
          code_ttl_seconds?: number
          countries?: string[]
          enabled?: boolean
          max_attempts?: number
          monthly_message_cap?: number
          test_mode?: boolean
          test_numbers?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          channel?: string
          code_ttl_seconds?: number
          countries?: string[]
          enabled?: boolean
          max_attempts?: number
          monthly_message_cap?: number
          test_mode?: boolean
          test_numbers?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      auth_factors: {
        Row: {
          country: string | null
          created_at: string
          id: string
          kind: string
          phone_e164: string | null
          phone_hash: string | null
          revoked_at: string | null
          status: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          id?: string
          kind: string
          phone_e164?: string | null
          phone_hash?: string | null
          revoked_at?: string | null
          status?: string
          user_id: string
          verified_at?: string
        }
        Update: {
          country?: string | null
          created_at?: string
          id?: string
          kind?: string
          phone_e164?: string | null
          phone_hash?: string | null
          revoked_at?: string | null
          status?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
      auth_security_events: {
        Row: {
          created_at: string
          error_category: string | null
          event: string
          flags: NonNullable<Json>
          id: number
          result: string
          subject_hash: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_category?: string | null
          event: string
          flags?: NonNullable<Json>
          id?: never
          result: string
          subject_hash?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_category?: string | null
          event?: string
          flags?: NonNullable<Json>
          id?: never
          result?: string
          subject_hash?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      authority_circuit_events: {
        Row: {
          action: string
          actor_id: string
          circuit_id: string
          created_at: string
          id: string
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          circuit_id: string
          created_at?: string
          id?: string
          snapshot: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string
          circuit_id?: string
          created_at?: string
          id?: string
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "authority_circuit_events_circuit_id_fkey"
            columns: ["circuit_id"]
            isOneToOne: false
            referencedRelation: "authority_circuits"
            referencedColumns: ["id"]
          },
        ]
      }
      authority_circuits: {
        Row: {
          authority: string
          checked_on: string | null
          city: string
          city_label: string
          country: string
          court: string
          created_at: string
          created_by: string
          id: string
          legal_basis: string
          note: string
          office: string
          procedures: string[]
          review_before: string | null
          revision: number
          route_kind: string
          source_url: string
          status: string
          updated_at: string
          updated_by: string
          validated_at: string | null
          validated_by: string | null
        }
        ComputedFields: never
        Insert: {
          authority: string
          checked_on?: string | null
          city: string
          city_label: string
          country: string
          court?: string
          created_at?: string
          created_by: string
          id?: string
          legal_basis?: string
          note?: string
          office?: string
          procedures?: string[]
          review_before?: string | null
          revision?: number
          route_kind: string
          source_url?: string
          status?: string
          updated_at?: string
          updated_by: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Update: {
          authority?: string
          checked_on?: string | null
          city?: string
          city_label?: string
          country?: string
          court?: string
          created_at?: string
          created_by?: string
          id?: string
          legal_basis?: string
          note?: string
          office?: string
          procedures?: string[]
          review_before?: string | null
          revision?: number
          route_kind?: string
          source_url?: string
          status?: string
          updated_at?: string
          updated_by?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Relationships: []
      }
      automation_state: {
        Row: {
          id: string
          last_result: NonNullable<Json>
          last_run_at: string | null
          lease_until: string | null
          paused_at: string | null
          paused_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          last_result?: NonNullable<Json>
          last_run_at?: string | null
          lease_until?: string | null
          paused_at?: string | null
          paused_reason?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          last_result?: NonNullable<Json>
          last_run_at?: string | null
          lease_until?: string | null
          paused_at?: string | null
          paused_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      autopilot_events: {
        Row: {
          action: string
          business_id: string
          created_at: string
          id: string
          rules_version: string
          seq: number
          task_key: string
          task_kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          business_id: string
          created_at?: string
          id?: string
          rules_version?: string
          seq?: never
          task_key: string
          task_kind: string
          user_id: string
        }
        Update: {
          action?: string
          business_id?: string
          created_at?: string
          id?: string
          rules_version?: string
          seq?: never
          task_key?: string
          task_kind?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "autopilot_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_passport_events: {
        Row: {
          business_id: string
          created_at: string
          event: string
          id: string
          passport_id: string
          seq: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          event: string
          id?: string
          passport_id: string
          seq?: never
        }
        Update: {
          business_id?: string
          created_at?: string
          event?: string
          id?: string
          passport_id?: string
          seq?: never
        }
        Relationships: [
          {
            foreignKeyName: "business_passport_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_passport_events_passport_id_fkey"
            columns: ["passport_id"]
            isOneToOne: false
            referencedRelation: "business_passports"
            referencedColumns: ["id"]
          },
        ]
      }
      business_passports: {
        Row: {
          business_id: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          last_view_at: string | null
          purpose: string
          reason: string | null
          recipient: string
          recipient_kind: string | null
          revoked_at: string | null
          sections: string[]
          token_hash: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          last_view_at?: string | null
          purpose?: string
          reason?: string | null
          recipient: string
          recipient_kind?: string | null
          revoked_at?: string | null
          sections: string[]
          token_hash: string
          view_count?: number
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          last_view_at?: string | null
          purpose?: string
          reason?: string | null
          recipient?: string
          recipient_kind?: string | null
          revoked_at?: string | null
          sections?: string[]
          token_hash?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_passports_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_products: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          description: string | null
          id: string
          name: string
          price_fcfa: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          price_fcfa?: number | null
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          price_fcfa?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "business_products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          activity: string
          activity_already_operating: boolean | null
          campaign_id: string | null
          city: string
          country: string
          country_capability_version: string | null
          created_at: string
          diagnostic_ruleset_version: string | null
          id: string
          initial_intent: string | null
          intake_correlation_id: string | null
          is_test: boolean
          legal_form: string
          name: string
          onboarding_channel: string | null
          operating_since_bucket: string | null
          partial_registration_status: string | null
          public_description: string
          public_phone: string
          public_profile: boolean
          referrer_partner_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          activity: string
          activity_already_operating?: boolean | null
          campaign_id?: string | null
          city: string
          country?: string
          country_capability_version?: string | null
          created_at?: string
          diagnostic_ruleset_version?: string | null
          id?: string
          initial_intent?: string | null
          intake_correlation_id?: string | null
          is_test?: boolean
          legal_form: string
          name: string
          onboarding_channel?: string | null
          operating_since_bucket?: string | null
          partial_registration_status?: string | null
          public_description?: string
          public_phone?: string
          public_profile?: boolean
          referrer_partner_id?: string | null
          status?: string
        }
        Update: {
          activity?: string
          activity_already_operating?: boolean | null
          campaign_id?: string | null
          city?: string
          country?: string
          country_capability_version?: string | null
          created_at?: string
          diagnostic_ruleset_version?: string | null
          id?: string
          initial_intent?: string | null
          intake_correlation_id?: string | null
          is_test?: boolean
          legal_form?: string
          name?: string
          onboarding_channel?: string | null
          operating_since_bucket?: string | null
          partial_registration_status?: string | null
          public_description?: string
          public_phone?: string
          public_profile?: boolean
          referrer_partner_id?: string | null
          status?: string
        }
        Relationships: []
      }
      campaign_attributions: {
        Row: {
          attributed_at: string
          campaign_id: string
          captured_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attributed_at?: string
          campaign_id: string
          captured_at: string
          id?: string
          user_id: string
        }
        Update: {
          attributed_at?: string
          campaign_id?: string
          captured_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_attributions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "acquisition_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      carnet_ops: {
        Row: {
          account: string | null
          allocations: NonNullable<Json>
          amount: number
          author_id: string
          author_name: string
          business_id: string
          cancels_id: string | null
          client_ref: string
          currency: string
          customer: string
          due_date: string | null
          expected: number | null
          id: string
          kind: string
          label: string
          op_date: string
          payload_hash: string
          reason: string
          received: NonNullable<Json>
          recorded_at: string
          rules_version: string
          seq: number
          stock_after: number | null
          stock_before: number | null
          stock_id: string | null
          stock_quantity: number | null
          stock_warning: boolean
          to_account: string | null
        }
        ComputedFields: never
        Insert: {
          account?: string | null
          allocations?: NonNullable<Json>
          amount: number
          author_id: string
          author_name: string
          business_id: string
          cancels_id?: string | null
          client_ref: string
          currency: string
          customer?: string
          due_date?: string | null
          expected?: number | null
          id?: string
          kind: string
          label?: string
          op_date: string
          payload_hash: string
          reason?: string
          received?: NonNullable<Json>
          recorded_at?: string
          rules_version: string
          seq: number
          stock_after?: number | null
          stock_before?: number | null
          stock_id?: string | null
          stock_quantity?: number | null
          stock_warning?: boolean
          to_account?: string | null
        }
        Update: {
          account?: string | null
          allocations?: NonNullable<Json>
          amount?: number
          author_id?: string
          author_name?: string
          business_id?: string
          cancels_id?: string | null
          client_ref?: string
          currency?: string
          customer?: string
          due_date?: string | null
          expected?: number | null
          id?: string
          kind?: string
          label?: string
          op_date?: string
          payload_hash?: string
          reason?: string
          received?: NonNullable<Json>
          recorded_at?: string
          rules_version?: string
          seq?: number
          stock_after?: number | null
          stock_before?: number | null
          stock_id?: string | null
          stock_quantity?: number | null
          stock_warning?: boolean
          to_account?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carnet_ops_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carnet_ops_cancels_id_fkey"
            columns: ["cancels_id"]
            isOneToOne: false
            referencedRelation: "carnet_ops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carnet_ops_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
        ]
      }
      carnet_photos: {
        Row: {
          author_id: string
          author_name: string
          business_id: string
          checksum: string
          client_ref: string
          doc_type: string
          id: string
          mime_type: string
          op_id: string
          recorded_at: string
          size: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_name: string
          business_id: string
          checksum: string
          client_ref: string
          doc_type: string
          id?: string
          mime_type: string
          op_id: string
          recorded_at?: string
          size: number
          storage_path: string
        }
        Update: {
          author_id?: string
          author_name?: string
          business_id?: string
          checksum?: string
          client_ref?: string
          doc_type?: string
          id?: string
          mime_type?: string
          op_id?: string
          recorded_at?: string
          size?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "carnet_photos_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carnet_photos_op_id_fkey"
            columns: ["op_id"]
            isOneToOne: false
            referencedRelation: "carnet_ops"
            referencedColumns: ["id"]
          },
        ]
      }
      client_followups: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          id: number
          milestone: string
        }
        ComputedFields: never
        Insert: {
          active: boolean
          business_id: string
          created_at?: string
          id?: never
          milestone: string
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          id?: never
          milestone?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_followups_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_events: {
        Row: {
          created_at: string
          granted: boolean
          id: number
          policy_version: string
          purpose: string
          source: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted: boolean
          id?: never
          policy_version: string
          purpose: string
          source?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          granted?: boolean
          id?: never
          policy_version?: string
          purpose?: string
          source?: string
          user_id?: string | null
        }
        Relationships: []
      }
      corporate_change_requests: {
        Row: {
          acts_basis: string | null
          acts_claimed_at: string | null
          acts_document_ids: string[]
          acts_generated_at: string | null
          answers: NonNullable<Json>
          applied_at: string | null
          authenticity_note: string | null
          business_id: string
          change_type: string
          client_request_id: string
          closed_at: string | null
          closed_by: string | null
          closed_reason: string | null
          country: string
          created_at: string
          created_by: string
          decision_document_id: string | null
          filed_at: string | null
          filed_by: string | null
          filing_reference: string | null
          id: string
          legal_form: string
          mandate_checked_at: string | null
          mandate_checked_by: string | null
          mandate_document_id: string | null
          mandator_name: string | null
          payment_transaction: string | null
          proof_checked_at: string | null
          proof_checked_by: string | null
          proof_document_id: string | null
          registry_fee: number | null
          registry_fee_document_id: string | null
          registry_fee_recorded_at: string | null
          registry_fee_recorded_by: string | null
          registry_fee_reference: string | null
          requester_role: string
          revision: number
          rule_checksum: string | null
          rule_key: string | null
          rule_reference_date: string | null
          rule_version: number | null
          rule_version_id: string | null
          sankofa_fee: number
          status: string
          template_fingerprint: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acts_basis?: string | null
          acts_claimed_at?: string | null
          acts_document_ids?: string[]
          acts_generated_at?: string | null
          answers?: NonNullable<Json>
          applied_at?: string | null
          authenticity_note?: string | null
          business_id: string
          change_type: string
          client_request_id: string
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          country: string
          created_at?: string
          created_by: string
          decision_document_id?: string | null
          filed_at?: string | null
          filed_by?: string | null
          filing_reference?: string | null
          id?: string
          legal_form: string
          mandate_checked_at?: string | null
          mandate_checked_by?: string | null
          mandate_document_id?: string | null
          mandator_name?: string | null
          payment_transaction?: string | null
          proof_checked_at?: string | null
          proof_checked_by?: string | null
          proof_document_id?: string | null
          registry_fee?: number | null
          registry_fee_document_id?: string | null
          registry_fee_recorded_at?: string | null
          registry_fee_recorded_by?: string | null
          registry_fee_reference?: string | null
          requester_role?: string
          revision?: number
          rule_checksum?: string | null
          rule_key?: string | null
          rule_reference_date?: string | null
          rule_version?: number | null
          rule_version_id?: string | null
          sankofa_fee: number
          status?: string
          template_fingerprint?: string | null
          updated_at?: string
        }
        Update: {
          acts_basis?: string | null
          acts_claimed_at?: string | null
          acts_document_ids?: string[]
          acts_generated_at?: string | null
          answers?: NonNullable<Json>
          applied_at?: string | null
          authenticity_note?: string | null
          business_id?: string
          change_type?: string
          client_request_id?: string
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          country?: string
          created_at?: string
          created_by?: string
          decision_document_id?: string | null
          filed_at?: string | null
          filed_by?: string | null
          filing_reference?: string | null
          id?: string
          legal_form?: string
          mandate_checked_at?: string | null
          mandate_checked_by?: string | null
          mandate_document_id?: string | null
          mandator_name?: string | null
          payment_transaction?: string | null
          proof_checked_at?: string | null
          proof_checked_by?: string | null
          proof_document_id?: string | null
          registry_fee?: number | null
          registry_fee_document_id?: string | null
          registry_fee_recorded_at?: string | null
          registry_fee_recorded_by?: string | null
          registry_fee_reference?: string | null
          requester_role?: string
          revision?: number
          rule_checksum?: string | null
          rule_key?: string | null
          rule_reference_date?: string | null
          rule_version?: number | null
          rule_version_id?: string | null
          sankofa_fee?: number
          status?: string
          template_fingerprint?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "corporate_change_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_change_requests_decision_document_id_fkey"
            columns: ["decision_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_change_requests_mandate_document_id_fkey"
            columns: ["mandate_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_change_requests_proof_document_id_fkey"
            columns: ["proof_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_change_requests_registry_fee_document_id_fkey"
            columns: ["registry_fee_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_change_requests_rule_version_id_fkey"
            columns: ["rule_version_id"]
            isOneToOne: false
            referencedRelation: "regulatory_rule_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      corporate_events: {
        Row: {
          after_value: string
          applied_by: string
          before_value: string | null
          business_id: string
          change_id: string
          created_at: string
          effective_date: string
          field: string
          id: string
          proof_document_id: string
        }
        ComputedFields: never
        Insert: {
          after_value: string
          applied_by: string
          before_value?: string | null
          business_id: string
          change_id: string
          created_at?: string
          effective_date: string
          field: string
          id?: string
          proof_document_id: string
        }
        Update: {
          after_value?: string
          applied_by?: string
          before_value?: string | null
          business_id?: string
          change_id?: string
          created_at?: string
          effective_date?: string
          field?: string
          id?: string
          proof_document_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "corporate_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_events_change_id_fkey"
            columns: ["change_id"]
            isOneToOne: false
            referencedRelation: "corporate_change_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_events_proof_document_id_fkey"
            columns: ["proof_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_campaigns: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          code: string
          commission_budget: number
          commission_type: string
          commission_value: number
          created_at: string
          created_by: string
          creator_id: string
          discount_budget: number
          discount_type: string
          discount_value: number
          ends_on: string
          id: string
          max_discount: number
          max_uses: number
          name: string
          product: string
          starts_on: string
          status: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          code: string
          commission_budget: number
          commission_type: string
          commission_value?: number
          created_at?: string
          created_by: string
          creator_id: string
          discount_budget: number
          discount_type: string
          discount_value?: number
          ends_on: string
          id?: string
          max_discount?: number
          max_uses: number
          name: string
          product: string
          starts_on: string
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          code?: string
          commission_budget?: number
          commission_type?: string
          commission_value?: number
          created_at?: string
          created_by?: string
          creator_id?: string
          discount_budget?: number
          discount_type?: string
          discount_value?: number
          ends_on?: string
          id?: string
          max_discount?: number
          max_uses?: number
          name?: string
          product?: string
          starts_on?: string
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "creator_campaigns_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "creators"
            referencedColumns: ["id"]
          },
        ]
      }
      creators: {
        Row: {
          channels: string | null
          contact: string | null
          country: string
          created_at: string
          created_by: string
          display_name: string
          id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channels?: string | null
          contact?: string | null
          country?: string
          created_at?: string
          created_by: string
          display_name: string
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          channels?: string | null
          contact?: string | null
          country?: string
          created_at?: string
          created_by?: string
          display_name?: string
          id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      data_deletion_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          note: string | null
          request_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          note?: string | null
          request_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          note?: string | null
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_deletion_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "data_deletion_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      data_deletion_requests: {
        Row: {
          channels: string[]
          closed_at: string | null
          closed_by: string | null
          created_at: string
          details: string | null
          due_at: string
          email: string | null
          full_name: string
          id: string
          identity_method: string | null
          identity_verified_at: string | null
          identity_verified_by: string | null
          ip_hash: string | null
          lang: string
          reference: string
          resolution_note: string | null
          revision: number
          status: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          channels?: string[]
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          details?: string | null
          due_at?: string
          email?: string | null
          full_name: string
          id?: string
          identity_method?: string | null
          identity_verified_at?: string | null
          identity_verified_by?: string | null
          ip_hash?: string | null
          lang?: string
          reference: string
          resolution_note?: string | null
          revision?: number
          status?: string
          whatsapp?: string | null
        }
        Update: {
          channels?: string[]
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          details?: string | null
          due_at?: string
          email?: string | null
          full_name?: string
          id?: string
          identity_method?: string | null
          identity_verified_at?: string | null
          identity_verified_by?: string | null
          ip_hash?: string | null
          lang?: string
          reference?: string
          resolution_note?: string | null
          revision?: number
          status?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      desk_agent_events: {
        Row: {
          action: string
          actor_id: string
          agent_id: string
          application_id: string
          created_at: string
          details: Json | null
          id: string
          reason: string | null
          reassigned: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          agent_id: string
          application_id: string
          created_at?: string
          details?: Json | null
          id?: string
          reason?: string | null
          reassigned?: number
        }
        Update: {
          action?: string
          actor_id?: string
          agent_id?: string
          application_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          reason?: string | null
          reassigned?: number
        }
        Relationships: [
          {
            foreignKeyName: "desk_agent_events_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "desk_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_agent_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_agents: {
        Row: {
          accepted_at: string | null
          active: boolean
          added_by: string
          application_id: string
          created_at: string
          deactivated_at: string | null
          email: string
          id: string
          invite_expires_at: string | null
          invited_at: string | null
          name: string
          reassigned_to: string | null
          removed_by: string | null
          removed_reason: string | null
          role: string
          status: string
          team_id: string | null
          unit_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          active?: boolean
          added_by: string
          application_id: string
          created_at?: string
          deactivated_at?: string | null
          email?: string
          id?: string
          invite_expires_at?: string | null
          invited_at?: string | null
          name?: string
          reassigned_to?: string | null
          removed_by?: string | null
          removed_reason?: string | null
          role?: string
          status?: string
          team_id?: string | null
          unit_id?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          active?: boolean
          added_by?: string
          application_id?: string
          created_at?: string
          deactivated_at?: string | null
          email?: string
          id?: string
          invite_expires_at?: string | null
          invited_at?: string | null
          name?: string
          reassigned_to?: string | null
          removed_by?: string | null
          removed_reason?: string | null
          role?: string
          status?: string
          team_id?: string | null
          unit_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "desk_agents_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_agents_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_agents_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_aid_decisions: {
        Row: {
          action: string
          actor_user_id: string
          answers: NonNullable<Json>
          application_id: string
          campaign_id: string
          census_id: string
          covered_amount: number
          created_at: string
          id: string
          note: string | null
          policy: NonNullable<Json>
          policy_version: string
          seq: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          answers?: NonNullable<Json>
          application_id: string
          campaign_id: string
          census_id: string
          covered_amount?: number
          created_at?: string
          id?: string
          note?: string | null
          policy?: NonNullable<Json>
          policy_version?: string
          seq?: never
        }
        Update: {
          action?: string
          actor_user_id?: string
          answers?: NonNullable<Json>
          application_id?: string
          campaign_id?: string
          census_id?: string
          covered_amount?: number
          created_at?: string
          id?: string
          note?: string | null
          policy?: NonNullable<Json>
          policy_version?: string
          seq?: never
        }
        Relationships: [
          {
            foreignKeyName: "desk_aid_decisions_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_aid_decisions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_aid_decisions_census_id_fkey"
            columns: ["census_id"]
            isOneToOne: false
            referencedRelation: "desk_census"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_census: {
        Row: {
          abandon_reason: string | null
          abandoned_at: string | null
          agent_user_id: string
          application_id: string
          campaign_id: string | null
          channel: string
          city: string
          client_request_id: string | null
          cohort_id: string | null
          commune: string
          commune_key: string
          complement_note: string | null
          complement_requested_at: string | null
          complement_resolved_at: string | null
          country: string
          created_at: string
          created_by: string
          delivered_at: string | null
          delivered_by: string | null
          diagnosed_at: string | null
          diagnosed_by: string | null
          district: string
          dossier_id: string | null
          duplicate_of: string | null
          duplicate_suspects: number
          existing: boolean
          first_name: string
          followup_started_at: string | null
          has_dfe: boolean
          has_rccm: boolean
          id: string
          import_id: string | null
          info_given_at: string | null
          info_language: string | null
          info_version: string | null
          instruction_at: string | null
          language: string
          last_name: string
          legal_basis: string
          location: string
          mandate_at: string | null
          mandate_reference: string | null
          milestones: NonNullable<Json>
          name_key: string
          needs_license: boolean
          needs_sync: boolean
          orientation_form: string | null
          orientation_path: string | null
          orientation_validated_at: string | null
          orientation_validated_by: string | null
          other_proof: string
          partners: string
          phone: string | null
          phone_key: string | null
          priority_need: string
          proposed_situation: string
          reference: string
          refusal_at: string | null
          refusal_document_id: string | null
          refusal_note: string | null
          region_id: string | null
          region_label: string
          revenue_band: string | null
          sector: string
          site_id: string | null
          situation: string | null
          situation_note: string | null
          started_on: string
          status: string
          status_at: string
          trade: string
          updated_at: string
          usual_name: string
          workers: number
        }
        ComputedFields: never
        Insert: {
          abandon_reason?: string | null
          abandoned_at?: string | null
          agent_user_id: string
          application_id: string
          campaign_id?: string | null
          channel: string
          city?: string
          client_request_id?: string | null
          cohort_id?: string | null
          commune?: string
          commune_key?: string
          complement_note?: string | null
          complement_requested_at?: string | null
          complement_resolved_at?: string | null
          country: string
          created_at?: string
          created_by: string
          delivered_at?: string | null
          delivered_by?: string | null
          diagnosed_at?: string | null
          diagnosed_by?: string | null
          district?: string
          dossier_id?: string | null
          duplicate_of?: string | null
          duplicate_suspects?: number
          existing?: boolean
          first_name?: string
          followup_started_at?: string | null
          has_dfe?: boolean
          has_rccm?: boolean
          id?: string
          import_id?: string | null
          info_given_at?: string | null
          info_language?: string | null
          info_version?: string | null
          instruction_at?: string | null
          language?: string
          last_name?: string
          legal_basis: string
          location?: string
          mandate_at?: string | null
          mandate_reference?: string | null
          milestones?: NonNullable<Json>
          name_key?: string
          needs_license?: boolean
          needs_sync?: boolean
          orientation_form?: string | null
          orientation_path?: string | null
          orientation_validated_at?: string | null
          orientation_validated_by?: string | null
          other_proof?: string
          partners?: string
          phone?: string | null
          phone_key?: string | null
          priority_need?: string
          proposed_situation: string
          reference?: string
          refusal_at?: string | null
          refusal_document_id?: string | null
          refusal_note?: string | null
          region_id?: string | null
          region_label?: string
          revenue_band?: string | null
          sector?: string
          site_id?: string | null
          situation?: string | null
          situation_note?: string | null
          started_on?: string
          status?: string
          status_at?: string
          trade?: string
          updated_at?: string
          usual_name?: string
          workers?: number
        }
        Update: {
          abandon_reason?: string | null
          abandoned_at?: string | null
          agent_user_id?: string
          application_id?: string
          campaign_id?: string | null
          channel?: string
          city?: string
          client_request_id?: string | null
          cohort_id?: string | null
          commune?: string
          commune_key?: string
          complement_note?: string | null
          complement_requested_at?: string | null
          complement_resolved_at?: string | null
          country?: string
          created_at?: string
          created_by?: string
          delivered_at?: string | null
          delivered_by?: string | null
          diagnosed_at?: string | null
          diagnosed_by?: string | null
          district?: string
          dossier_id?: string | null
          duplicate_of?: string | null
          duplicate_suspects?: number
          existing?: boolean
          first_name?: string
          followup_started_at?: string | null
          has_dfe?: boolean
          has_rccm?: boolean
          id?: string
          import_id?: string | null
          info_given_at?: string | null
          info_language?: string | null
          info_version?: string | null
          instruction_at?: string | null
          language?: string
          last_name?: string
          legal_basis?: string
          location?: string
          mandate_at?: string | null
          mandate_reference?: string | null
          milestones?: NonNullable<Json>
          name_key?: string
          needs_license?: boolean
          needs_sync?: boolean
          orientation_form?: string | null
          orientation_path?: string | null
          orientation_validated_at?: string | null
          orientation_validated_by?: string | null
          other_proof?: string
          partners?: string
          phone?: string | null
          phone_key?: string | null
          priority_need?: string
          proposed_situation?: string
          reference?: string
          refusal_at?: string | null
          refusal_document_id?: string | null
          refusal_note?: string | null
          region_id?: string | null
          region_label?: string
          revenue_band?: string | null
          sector?: string
          site_id?: string | null
          situation?: string | null
          situation_note?: string | null
          started_on?: string
          status?: string
          status_at?: string
          trade?: string
          updated_at?: string
          usual_name?: string
          workers?: number
        }
        Relationships: [
          {
            foreignKeyName: "desk_census_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_census_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_census_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_census_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: true
            referencedRelation: "desk_dossiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_census_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "desk_census"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_census_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "desk_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_census_refusal_document_id_fkey"
            columns: ["refusal_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_census_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_census_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_charges: {
        Row: {
          amount: number
          application_id: string
          census_id: string
          created_at: string
          fee_type: string
          id: string
          paid_at: string | null
          payer: string
          receipt_reference: string | null
          recorded_by: string | null
          settlement_reference: string | null
          status: string
          tariff_id: string | null
          tariff_version: number | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          application_id: string
          census_id: string
          created_at?: string
          fee_type: string
          id?: string
          paid_at?: string | null
          payer: string
          receipt_reference?: string | null
          recorded_by?: string | null
          settlement_reference?: string | null
          status: string
          tariff_id?: string | null
          tariff_version?: number | null
        }
        Update: {
          amount?: number
          application_id?: string
          census_id?: string
          created_at?: string
          fee_type?: string
          id?: string
          paid_at?: string | null
          payer?: string
          receipt_reference?: string | null
          recorded_by?: string | null
          settlement_reference?: string | null
          status?: string
          tariff_id?: string | null
          tariff_version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "desk_charges_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_charges_census_id_fkey"
            columns: ["census_id"]
            isOneToOne: false
            referencedRelation: "desk_census"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_charges_tariff_id_fkey"
            columns: ["tariff_id"]
            isOneToOne: false
            referencedRelation: "desk_tariffs"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_dossier_events: {
        Row: {
          action: string
          actor_id: string | null
          application_id: string
          census_id: string
          created_at: string
          from_status: string | null
          id: string
          note: string | null
          to_status: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          application_id: string
          census_id: string
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          to_status?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          application_id?: string
          census_id?: string
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "desk_dossier_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_dossier_events_census_id_fkey"
            columns: ["census_id"]
            isOneToOne: false
            referencedRelation: "desk_census"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_dossiers: {
        Row: {
          agent_user_id: string
          application_id: string
          business_id: string
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          first_name: string
          handover_attempts: number
          handover_expires_at: string | null
          handover_token_hash: string | null
          id: string
          last_name: string
          paid_amount: number | null
          paid_at: string | null
          paper_mandate_confirmed_at: string
          payment_recorded_by: string | null
          phone: string | null
          receipt_reference: string | null
          signed_scan_document_id: string | null
          signed_scan_recorded_at: string | null
          signed_scan_recorded_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_user_id: string
          application_id: string
          business_id: string
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          first_name: string
          handover_attempts?: number
          handover_expires_at?: string | null
          handover_token_hash?: string | null
          id?: string
          last_name: string
          paid_amount?: number | null
          paid_at?: string | null
          paper_mandate_confirmed_at: string
          payment_recorded_by?: string | null
          phone?: string | null
          receipt_reference?: string | null
          signed_scan_document_id?: string | null
          signed_scan_recorded_at?: string | null
          signed_scan_recorded_by?: string | null
          updated_at?: string
        }
        Update: {
          agent_user_id?: string
          application_id?: string
          business_id?: string
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          first_name?: string
          handover_attempts?: number
          handover_expires_at?: string | null
          handover_token_hash?: string | null
          id?: string
          last_name?: string
          paid_amount?: number | null
          paid_at?: string | null
          paper_mandate_confirmed_at?: string
          payment_recorded_by?: string | null
          phone?: string | null
          receipt_reference?: string | null
          signed_scan_document_id?: string | null
          signed_scan_recorded_at?: string | null
          signed_scan_recorded_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "desk_dossiers_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_dossiers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_dossiers_signed_scan_document_id_fkey"
            columns: ["signed_scan_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_imports: {
        Row: {
          application_id: string
          campaign_id: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cohort_id: string | null
          created_at: string
          created_by: string
          file_name: string
          finished_at: string | null
          id: string
          informed_confirmed_at: string
          status: string
          total: number
        }
        ComputedFields: never
        Insert: {
          application_id: string
          campaign_id?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cohort_id?: string | null
          created_at?: string
          created_by: string
          file_name: string
          finished_at?: string | null
          id?: string
          informed_confirmed_at: string
          status?: string
          total: number
        }
        Update: {
          application_id?: string
          campaign_id?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cohort_id?: string | null
          created_at?: string
          created_by?: string
          file_name?: string
          finished_at?: string | null
          id?: string
          informed_confirmed_at?: string
          status?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "desk_imports_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_imports_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_imports_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_sharing_agreements: {
        Row: {
          application_id: string
          campaign_id: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          ends_on: string
          fields: string[]
          id: string
          level: string
          note: string | null
          proposed_at: string
          proposed_by: string
          purpose: string
          recipient_kind: string
          recipient_name: string
          reference: string
          revoke_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          rules_version: string
          starts_on: string
          status: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          campaign_id: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          ends_on: string
          fields?: string[]
          id?: string
          level: string
          note?: string | null
          proposed_at?: string
          proposed_by: string
          purpose: string
          recipient_kind: string
          recipient_name: string
          reference: string
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          rules_version?: string
          starts_on: string
          status?: string
        }
        Update: {
          application_id?: string
          campaign_id?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          ends_on?: string
          fields?: string[]
          id?: string
          level?: string
          note?: string | null
          proposed_at?: string
          proposed_by?: string
          purpose?: string
          recipient_kind?: string
          recipient_name?: string
          reference?: string
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          rules_version?: string
          starts_on?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "desk_sharing_agreements_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_sharing_agreements_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_sharing_consents: {
        Row: {
          agreement_id: string
          application_id: string
          census_id: string
          consent_text: string
          created_at: string
          granted: boolean
          id: string
          recorded_by: string
          rules_version: string
          seq: number
        }
        ComputedFields: never
        Insert: {
          agreement_id: string
          application_id: string
          census_id: string
          consent_text?: string
          created_at?: string
          granted: boolean
          id?: string
          recorded_by: string
          rules_version?: string
          seq?: never
        }
        Update: {
          agreement_id?: string
          application_id?: string
          census_id?: string
          consent_text?: string
          created_at?: string
          granted?: boolean
          id?: string
          recorded_by?: string
          rules_version?: string
          seq?: never
        }
        Relationships: [
          {
            foreignKeyName: "desk_sharing_consents_agreement_id_fkey"
            columns: ["agreement_id"]
            isOneToOne: false
            referencedRelation: "desk_sharing_agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_sharing_consents_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_sharing_consents_census_id_fkey"
            columns: ["census_id"]
            isOneToOne: false
            referencedRelation: "desk_census"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_sharing_exports: {
        Row: {
          actor_user_id: string
          agreement_id: string
          application_id: string
          created_at: string
          fields: string[]
          id: string
          level: string
          row_count: number
          seq: number
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          agreement_id: string
          application_id: string
          created_at?: string
          fields?: string[]
          id?: string
          level: string
          row_count: number
          seq?: never
        }
        Update: {
          actor_user_id?: string
          agreement_id?: string
          application_id?: string
          created_at?: string
          fields?: string[]
          id?: string
          level?: string
          row_count?: number
          seq?: never
        }
        Relationships: [
          {
            foreignKeyName: "desk_sharing_exports_agreement_id_fkey"
            columns: ["agreement_id"]
            isOneToOne: false
            referencedRelation: "desk_sharing_agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_sharing_exports_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_tariffs: {
        Row: {
          application_id: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          id: string
          lines: NonNullable<Json>
          mode: string
          note: string | null
          proposed_at: string
          proposed_by: string
          status: string
          version: number
        }
        ComputedFields: never
        Insert: {
          application_id: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          lines: NonNullable<Json>
          mode: string
          note?: string | null
          proposed_at?: string
          proposed_by: string
          status?: string
          version: number
        }
        Update: {
          application_id?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          lines?: NonNullable<Json>
          mode?: string
          note?: string | null
          proposed_at?: string
          proposed_by?: string
          status?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "desk_tariffs_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      desk_units: {
        Row: {
          active: boolean
          application_id: string
          created_at: string
          created_by: string
          details: NonNullable<Json>
          id: string
          kind: string
          name: string
          parent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          application_id: string
          created_at?: string
          created_by: string
          details?: NonNullable<Json>
          id?: string
          kind: string
          name: string
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          application_id?: string
          created_at?: string
          created_by?: string
          details?: NonNullable<Json>
          id?: string
          kind?: string
          name?: string
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "desk_units_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_units_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "desk_units"
            referencedColumns: ["id"]
          },
        ]
      }
      document_correction_decisions: {
        Row: {
          business_id: string
          comment: string
          created_at: string
          decided_by: string
          decided_by_name: string
          decision: string
          id: string
          item_n: number
          precheck_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          comment: string
          created_at?: string
          decided_by: string
          decided_by_name?: string
          decision: string
          id?: string
          item_n: number
          precheck_id: string
        }
        Update: {
          business_id?: string
          comment?: string
          created_at?: string
          decided_by?: string
          decided_by_name?: string
          decision?: string
          id?: string
          item_n?: number
          precheck_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_correction_decisions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_correction_decisions_precheck_id_fkey"
            columns: ["precheck_id"]
            isOneToOne: false
            referencedRelation: "document_prechecks"
            referencedColumns: ["id"]
          },
        ]
      }
      document_corrections: {
        Row: {
          applied_by: string
          applied_by_name: string
          applied_items: number[]
          business_id: string
          created_at: string
          id: string
          idempotency_key: string
          new_document_ids: string[]
          precheck_id: string
          record_id: string
          skipped_items: number[]
          source_document_id: string
        }
        ComputedFields: never
        Insert: {
          applied_by: string
          applied_by_name?: string
          applied_items: number[]
          business_id: string
          created_at?: string
          id?: string
          idempotency_key: string
          new_document_ids: string[]
          precheck_id: string
          record_id: string
          skipped_items?: number[]
          source_document_id: string
        }
        Update: {
          applied_by?: string
          applied_by_name?: string
          applied_items?: number[]
          business_id?: string
          created_at?: string
          id?: string
          idempotency_key?: string
          new_document_ids?: string[]
          precheck_id?: string
          record_id?: string
          skipped_items?: number[]
          source_document_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_corrections_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_corrections_precheck_id_fkey"
            columns: ["precheck_id"]
            isOneToOne: false
            referencedRelation: "document_prechecks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_corrections_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_corrections_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      document_generation_jobs: {
        Row: {
          attempts: number
          business_id: string
          created_at: string
          document_ids: string[]
          error_code: string | null
          error_message: string | null
          finished_at: string | null
          generator_version: string
          id: string
          idempotency_key: string
          input_hash: string
          record_id: string
          record_revision: number
          requested_by: string | null
          started_at: string | null
          state: string
          trigger: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          business_id: string
          created_at?: string
          document_ids?: string[]
          error_code?: string | null
          error_message?: string | null
          finished_at?: string | null
          generator_version: string
          id?: string
          idempotency_key: string
          input_hash: string
          record_id: string
          record_revision: number
          requested_by?: string | null
          started_at?: string | null
          state: string
          trigger: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          business_id?: string
          created_at?: string
          document_ids?: string[]
          error_code?: string | null
          error_message?: string | null
          finished_at?: string | null
          generator_version?: string
          id?: string
          idempotency_key?: string
          input_hash?: string
          record_id?: string
          record_revision?: number
          requested_by?: string | null
          started_at?: string | null
          state?: string
          trigger?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_generation_jobs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_generation_jobs_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
        ]
      }
      document_lineage: {
        Row: {
          business_id: string
          created_at: string
          document_id: string
          id: string
          parent_document_id: string
          relation: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          document_id: string
          id?: string
          parent_document_id: string
          relation: string
        }
        Update: {
          business_id?: string
          created_at?: string
          document_id?: string
          id?: string
          parent_document_id?: string
          relation?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_lineage_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      document_prechecks: {
        Row: {
          ai_status: string
          business_id: string
          created_at: string
          document_checksum: string
          document_id: string
          document_version: number
          duration_ms: number | null
          id: string
          items: NonNullable<Json>
          model: string | null
          prompt_version: string
          record_id: string
          requested_by: string
          requested_by_name: string
          rules_version: string
        }
        ComputedFields: never
        Insert: {
          ai_status: string
          business_id: string
          created_at?: string
          document_checksum: string
          document_id: string
          document_version: number
          duration_ms?: number | null
          id?: string
          items?: NonNullable<Json>
          model?: string | null
          prompt_version: string
          record_id: string
          requested_by: string
          requested_by_name?: string
          rules_version: string
        }
        Update: {
          ai_status?: string
          business_id?: string
          created_at?: string
          document_checksum?: string
          document_id?: string
          document_version?: number
          duration_ms?: number | null
          id?: string
          items?: NonNullable<Json>
          model?: string | null
          prompt_version?: string
          record_id?: string
          requested_by?: string
          requested_by_name?: string
          rules_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_prechecks_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_prechecks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_prechecks_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
        ]
      }
      document_reviews: {
        Row: {
          business_id: string
          comment: string
          created_at: string
          decision: string
          document_checksum: string
          document_id: string
          document_version: number
          id: string
          record_id: string
          reviewer_id: string
          reviewer_name: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          comment: string
          created_at?: string
          decision: string
          document_checksum: string
          document_id: string
          document_version: number
          id?: string
          record_id: string
          reviewer_id: string
          reviewer_name: string
        }
        Update: {
          business_id?: string
          comment?: string
          created_at?: string
          decision?: string
          document_checksum?: string
          document_id?: string
          document_version?: number
          id?: string
          record_id?: string
          reviewer_id?: string
          reviewer_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_reviews_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_reviews_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
        ]
      }
      document_shares: {
        Row: {
          business_id: string
          created_at: string
          created_by: string
          document_id: string
          download_count: number
          expires_at: string
          id: string
          last_access_at: string | null
          max_downloads: number
          recipient: string
          revoked_at: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          created_by: string
          document_id: string
          download_count?: number
          expires_at: string
          id?: string
          last_access_at?: string | null
          max_downloads?: number
          recipient: string
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string
          document_id?: string
          download_count?: number
          expires_at?: string
          id?: string
          last_access_at?: string | null
          max_downloads?: number
          recipient?: string
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_shares_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_shares_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          business_id: string
          category: string
          checksum: string
          created_at: string
          id: string
          mime_type: string
          name: string
          size: number
          storage_path: string
          version: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          category: string
          checksum: string
          created_at?: string
          id?: string
          mime_type: string
          name: string
          size: number
          storage_path: string
          version: number
        }
        Update: {
          business_id?: string
          category?: string
          checksum?: string
          created_at?: string
          id?: string
          mime_type?: string
          name?: string
          size?: number
          storage_path?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "documents_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      email_login_challenges: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          email_hash: string
          expires_at: string
          id: string
          ip_hash: string | null
          max_attempts: number
          nonce_hash: string
          user_id: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          email_hash: string
          expires_at: string
          id?: string
          ip_hash?: string | null
          max_attempts?: number
          nonce_hash: string
          user_id?: string | null
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          email_hash?: string
          expires_at?: string
          id?: string
          ip_hash?: string | null
          max_attempts?: number
          nonce_hash?: string
          user_id?: string | null
          verified_at?: string | null
        }
        Relationships: []
      }
      email_notification_log: {
        Row: {
          business_id: string | null
          created_at: string
          dedupe_key: string
          id: string
          kind: string
          lang: string
          last_error: string | null
          sent_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          created_at?: string
          dedupe_key: string
          id?: string
          kind: string
          lang?: string
          last_error?: string | null
          sent_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          business_id?: string | null
          created_at?: string
          dedupe_key?: string
          id?: string
          kind?: string
          lang?: string
          last_error?: string | null
          sent_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      email_notification_prefs: {
        Row: {
          enabled: boolean
          kind: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled: boolean
          kind: string
          updated_at?: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          kind?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      etrib_events: {
        Row: {
          delivery_id: string | null
          direction: string
          event: string
          id: number
          payload: NonNullable<Json>
          received_at: string
          transmission_id: string | null
        }
        ComputedFields: never
        Insert: {
          delivery_id?: string | null
          direction: string
          event: string
          id?: never
          payload?: NonNullable<Json>
          received_at?: string
          transmission_id?: string | null
        }
        Update: {
          delivery_id?: string | null
          direction?: string
          event?: string
          id?: never
          payload?: NonNullable<Json>
          received_at?: string
          transmission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "etrib_events_transmission_id_fkey"
            columns: ["transmission_id"]
            isOneToOne: false
            referencedRelation: "etrib_transmissions"
            referencedColumns: ["id"]
          },
        ]
      }
      etrib_transmissions: {
        Row: {
          amendment_type: string
          business_id: string
          channel: string
          created_at: string
          external_ref: string | null
          id: string
          last_event_at: string | null
          payload_hash: string
          prepared_by: string
          record_id: string
          reference: string
          send_claimed_at: string | null
          sent_at: string | null
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amendment_type: string
          business_id: string
          channel?: string
          created_at?: string
          external_ref?: string | null
          id?: string
          last_event_at?: string | null
          payload_hash: string
          prepared_by: string
          record_id: string
          reference: string
          send_claimed_at?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amendment_type?: string
          business_id?: string
          channel?: string
          created_at?: string
          external_ref?: string | null
          id?: string
          last_event_at?: string | null
          payload_hash?: string
          prepared_by?: string
          record_id?: string
          reference?: string
          send_claimed_at?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      expert_appointments: {
        Row: {
          booking_fee_fcfa: number | null
          booking_paid_at: string | null
          business_id: string
          country: string
          created_at: string
          fee_fcfa: number | null
          id: string
          mode: string
          partner_note: string | null
          partner_user_id: string | null
          preferred_slots: NonNullable<Json>
          profession: string
          requested_by: string
          scheduled_at: string | null
          status: string
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_fee_fcfa?: number | null
          booking_paid_at?: string | null
          business_id: string
          country: string
          created_at?: string
          fee_fcfa?: number | null
          id?: string
          mode: string
          partner_note?: string | null
          partner_user_id?: string | null
          preferred_slots?: NonNullable<Json>
          profession: string
          requested_by: string
          scheduled_at?: string | null
          status?: string
          topic: string
          updated_at?: string
        }
        Update: {
          booking_fee_fcfa?: number | null
          booking_paid_at?: string | null
          business_id?: string
          country?: string
          created_at?: string
          fee_fcfa?: number | null
          id?: string
          mode?: string
          partner_note?: string | null
          partner_user_id?: string | null
          preferred_slots?: NonNullable<Json>
          profession?: string
          requested_by?: string
          scheduled_at?: string | null
          status?: string
          topic?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expert_appointments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_switch_events: {
        Row: {
          actor_id: string
          created_at: string
          enabled: boolean
          id: string
          key: string
          note: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          enabled: boolean
          id?: string
          key: string
          note?: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          enabled?: boolean
          id?: string
          key?: string
          note?: string
        }
        Relationships: []
      }
      feature_switches: {
        Row: {
          enabled: boolean
          key: string
          note: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled: boolean
          key: string
          note?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          key?: string
          note?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      financial_statement_cases: {
        Row: {
          business_id: string
          client_request_id: string
          corrections_included: number
          country: string
          created_at: string
          created_by: string
          eligibility: NonNullable<Json>
          first_fiscal_year: boolean
          fiscal_year: number
          id: string
          option_normal: boolean
          paid_at: string | null
          payment_transaction: string | null
          regime: string
          revision: number
          rulepack_version: string
          sector: string
          status: string
          turnover_ht: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          client_request_id: string
          corrections_included?: number
          country: string
          created_at?: string
          created_by: string
          eligibility: NonNullable<Json>
          first_fiscal_year?: boolean
          fiscal_year: number
          id?: string
          option_normal?: boolean
          paid_at?: string | null
          payment_transaction?: string | null
          regime: string
          revision?: number
          rulepack_version: string
          sector: string
          status?: string
          turnover_ht: number
          updated_at?: string
        }
        Update: {
          business_id?: string
          client_request_id?: string
          corrections_included?: number
          country?: string
          created_at?: string
          created_by?: string
          eligibility?: NonNullable<Json>
          first_fiscal_year?: boolean
          fiscal_year?: number
          id?: string
          option_normal?: boolean
          paid_at?: string | null
          payment_transaction?: string | null
          regime?: string
          revision?: number
          rulepack_version?: string
          sector?: string
          status?: string
          turnover_ht?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_statement_cases_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_statement_certifications: {
        Row: {
          business_id: string
          case_id: string
          certified_on: string
          created_at: string
          expert_name: string
          id: string
          order_number: string
          recorded_by: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          case_id: string
          certified_on: string
          created_at?: string
          expert_name: string
          id?: string
          order_number: string
          recorded_by: string
          version_id: string
        }
        Update: {
          business_id?: string
          case_id?: string
          certified_on?: string
          created_at?: string
          expert_name?: string
          id?: string
          order_number?: string
          recorded_by?: string
          version_id?: string
        }
        Relationships: []
      }
      financial_statement_sources: {
        Row: {
          business_id: string
          case_id: string
          client_request_id: string
          column_map: NonNullable<Json>
          created_at: string
          created_by: string
          encoding: string | null
          file_format: string
          file_name: string
          file_sha256: string
          file_size: number
          id: string
          import_version: string
          kind: string
          line_count: number
          lines: NonNullable<Json>
          skipped_rows: NonNullable<Json>
          storage_path: string
          totals: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          business_id: string
          case_id: string
          client_request_id: string
          column_map: NonNullable<Json>
          created_at?: string
          created_by: string
          encoding?: string | null
          file_format: string
          file_name: string
          file_sha256: string
          file_size: number
          id?: string
          import_version: string
          kind: string
          line_count: number
          lines: NonNullable<Json>
          skipped_rows?: NonNullable<Json>
          storage_path: string
          totals: NonNullable<Json>
        }
        Update: {
          business_id?: string
          case_id?: string
          client_request_id?: string
          column_map?: NonNullable<Json>
          created_at?: string
          created_by?: string
          encoding?: string | null
          file_format?: string
          file_name?: string
          file_sha256?: string
          file_size?: number
          id?: string
          import_version?: string
          kind?: string
          line_count?: number
          lines?: NonNullable<Json>
          skipped_rows?: NonNullable<Json>
          storage_path?: string
          totals?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "financial_statement_sources_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_statement_sources_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "financial_statement_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_statement_versions: {
        Row: {
          business_id: string
          case_id: string
          checks_summary: NonNullable<Json>
          client_request_id: string
          created_at: string
          created_by: string
          generator_version: string
          grid_source: string
          id: string
          input_hash: string
          pdf_path: string
          pdf_sha256: string
          regime: string
          source_ids: string[]
          statements: NonNullable<Json>
          version: number
          xlsx_path: string
          xlsx_sha256: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          case_id: string
          checks_summary: NonNullable<Json>
          client_request_id: string
          created_at?: string
          created_by: string
          generator_version: string
          grid_source: string
          id?: string
          input_hash: string
          pdf_path: string
          pdf_sha256: string
          regime: string
          source_ids?: string[]
          statements: NonNullable<Json>
          version: number
          xlsx_path: string
          xlsx_sha256: string
        }
        Update: {
          business_id?: string
          case_id?: string
          checks_summary?: NonNullable<Json>
          client_request_id?: string
          created_at?: string
          created_by?: string
          generator_version?: string
          grid_source?: string
          id?: string
          input_hash?: string
          pdf_path?: string
          pdf_sha256?: string
          regime?: string
          source_ids?: string[]
          statements?: NonNullable<Json>
          version?: number
          xlsx_path?: string
          xlsx_sha256?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_statement_versions_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "financial_statement_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      fne_credentials: {
        Row: {
          api_url: string
          business_id: string
          key_ciphertext: string
          key_hint: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          api_url: string
          business_id: string
          key_ciphertext: string
          key_hint: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          api_url?: string
          business_id?: string
          key_ciphertext?: string
          key_hint?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      fne_submissions: {
        Row: {
          business_id: string
          created_at: string
          error_message: string | null
          fne_reference: string | null
          http_status: number | null
          id: string
          record_id: string
          sent_by: string
          status: string
          verification_url: string | null
          warning: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          error_message?: string | null
          fne_reference?: string | null
          http_status?: number | null
          id?: string
          record_id: string
          sent_by: string
          status: string
          verification_url?: string | null
          warning?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          error_message?: string | null
          fne_reference?: string | null
          http_status?: number | null
          id?: string
          record_id?: string
          sent_by?: string
          status?: string
          verification_url?: string | null
          warning?: string | null
        }
        Relationships: []
      }
      formalization_procedure_events: {
        Row: {
          actor_id: string
          actor_name: string
          authenticity_confirmed: boolean
          business_id: string
          checksum: string | null
          created_at: string
          document_id: string | null
          id: string
          issue_date: string | null
          note: string
          previous_event_id: string | null
          record_id: string
          reference: string
          seq: number
          source: string
          status: string
          step: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          actor_name: string
          authenticity_confirmed?: boolean
          business_id: string
          checksum?: string | null
          created_at?: string
          document_id?: string | null
          id?: string
          issue_date?: string | null
          note: string
          previous_event_id?: string | null
          record_id: string
          reference?: string
          seq?: never
          source?: string
          status: string
          step: string
        }
        Update: {
          actor_id?: string
          actor_name?: string
          authenticity_confirmed?: boolean
          business_id?: string
          checksum?: string | null
          created_at?: string
          document_id?: string | null
          id?: string
          issue_date?: string | null
          note?: string
          previous_event_id?: string | null
          record_id?: string
          reference?: string
          seq?: never
          source?: string
          status?: string
          step?: string
        }
        Relationships: [
          {
            foreignKeyName: "formalization_procedure_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formalization_procedure_events_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formalization_procedure_events_previous_event_id_fkey"
            columns: ["previous_event_id"]
            isOneToOne: false
            referencedRelation: "formalization_procedure_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formalization_procedure_events_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
        ]
      }
      funnel_events: {
        Row: {
          channel: string
          correlation_id: string
          country: string | null
          created_at: string
          event: string
          id: number
          intent: string | null
          is_test: boolean
          ruleset_version: string | null
        }
        ComputedFields: never
        Insert: {
          channel?: string
          correlation_id: string
          country?: string | null
          created_at?: string
          event: string
          id?: number
          intent?: string | null
          is_test?: boolean
          ruleset_version?: string | null
        }
        Update: {
          channel?: string
          correlation_id?: string
          country?: string | null
          created_at?: string
          event?: string
          id?: number
          intent?: string | null
          is_test?: boolean
          ruleset_version?: string | null
        }
        Relationships: []
      }
      funnel_rate_buckets: {
        Row: {
          hits: number
          subject: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          hits?: number
          subject: string
          window_start: string
        }
        Update: {
          hits?: number
          subject?: string
          window_start?: string
        }
        Relationships: []
      }
      informal_self_census: {
        Row: {
          age_band: string | null
          answers: NonNullable<Json>
          channel: string
          commune: string
          consent_demographics: boolean
          consent_info: boolean
          consent_reminders: boolean
          consent_share: boolean
          country: string
          created_at: string
          demographics_consented_at: string | null
          id: string
          info_version: string
          last_reminder_at: string | null
          orientation: NonNullable<Json>
          reminders_sent: number
          sex: string | null
          status: string
          updated_at: string
          user_id: string | null
          wa_id: string | null
        }
        ComputedFields: never
        Insert: {
          age_band?: string | null
          answers?: NonNullable<Json>
          channel?: string
          commune?: string
          consent_demographics?: boolean
          consent_info?: boolean
          consent_reminders?: boolean
          consent_share?: boolean
          country?: string
          created_at?: string
          demographics_consented_at?: string | null
          id?: string
          info_version?: string
          last_reminder_at?: string | null
          orientation?: NonNullable<Json>
          reminders_sent?: number
          sex?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          wa_id?: string | null
        }
        Update: {
          age_band?: string | null
          answers?: NonNullable<Json>
          channel?: string
          commune?: string
          consent_demographics?: boolean
          consent_info?: boolean
          consent_reminders?: boolean
          consent_share?: boolean
          country?: string
          created_at?: string
          demographics_consented_at?: string | null
          id?: string
          info_version?: string
          last_reminder_at?: string | null
          orientation?: NonNullable<Json>
          reminders_sent?: number
          sex?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          wa_id?: string | null
        }
        Relationships: []
      }
      institution_operations: {
        Row: {
          action: string
          amount_fcfa: number | null
          closes: string | null
          country: string
          created_at: string
          created_by: string
          created_by_name: string
          due_on: string | null
          id: string
          institution_id: string
          note: string
          reference: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          action: string
          amount_fcfa?: number | null
          closes?: string | null
          country?: string
          created_at?: string
          created_by: string
          created_by_name?: string
          due_on?: string | null
          id?: string
          institution_id: string
          note?: string
          reference?: string
          subject: string
        }
        Update: {
          action?: string
          amount_fcfa?: number | null
          closes?: string | null
          country?: string
          created_at?: string
          created_by?: string
          created_by_name?: string
          due_on?: string | null
          id?: string
          institution_id?: string
          note?: string
          reference?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "institution_operations_closes_fkey"
            columns: ["closes"]
            isOneToOne: false
            referencedRelation: "institution_operations"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_counters: {
        Row: {
          business_id: string
          last_number: number
          year: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          last_number?: number
          year: number
        }
        Update: {
          business_id?: string
          last_number?: number
          year?: number
        }
        Relationships: []
      }
      journal: {
        Row: {
          business_id: string
          created_at: string
          date: string
          document_id: string
          id: string
          label: string
          lines: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          date: string
          document_id: string
          id?: string
          label: string
          lines: NonNullable<Json>
          status?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          date?: string
          document_id?: string
          id?: string
          label?: string
          lines?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_watch_countries: {
        Row: {
          country: string
          last_collected_at: string | null
          last_error: string | null
          last_found: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country: string
          last_collected_at?: string | null
          last_error?: string | null
          last_found?: number
          updated_at?: string
        }
        Update: {
          country?: string
          last_collected_at?: string | null
          last_error?: string | null
          last_found?: number
          updated_at?: string
        }
        Relationships: []
      }
      legal_watch_items: {
        Row: {
          action: NonNullable<Json>
          ai_model: string | null
          attempts: number
          category: string | null
          confidence: number | null
          country: string
          created_at: string
          decision_reason: string | null
          error_code: string | null
          found_snippet: string
          found_title: string
          host: string
          id: string
          legal_forms: string[]
          published_on: string | null
          recipients: number
          rules_version: string | null
          sent_at: string | null
          status: string
          summary: NonNullable<Json>
          title: string | null
          updated_at: string
          url: string
          url_hash: string
        }
        ComputedFields: never
        Insert: {
          action?: NonNullable<Json>
          ai_model?: string | null
          attempts?: number
          category?: string | null
          confidence?: number | null
          country: string
          created_at?: string
          decision_reason?: string | null
          error_code?: string | null
          found_snippet?: string
          found_title?: string
          host: string
          id?: string
          legal_forms?: string[]
          published_on?: string | null
          recipients?: number
          rules_version?: string | null
          sent_at?: string | null
          status?: string
          summary?: NonNullable<Json>
          title?: string | null
          updated_at?: string
          url: string
          url_hash: string
        }
        Update: {
          action?: NonNullable<Json>
          ai_model?: string | null
          attempts?: number
          category?: string | null
          confidence?: number | null
          country?: string
          created_at?: string
          decision_reason?: string | null
          error_code?: string | null
          found_snippet?: string
          found_title?: string
          host?: string
          id?: string
          legal_forms?: string[]
          published_on?: string | null
          recipients?: number
          rules_version?: string | null
          sent_at?: string | null
          status?: string
          summary?: NonNullable<Json>
          title?: string | null
          updated_at?: string
          url?: string
          url_hash?: string
        }
        Relationships: []
      }
      legal_watch_state: {
        Row: {
          id: string
          last_result: NonNullable<Json>
          last_run_at: string | null
          lease_until: string | null
          paused_at: string | null
          paused_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          last_result?: NonNullable<Json>
          last_run_at?: string | null
          lease_until?: string | null
          paused_at?: string | null
          paused_reason?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          last_result?: NonNullable<Json>
          last_run_at?: string | null
          lease_until?: string | null
          paused_at?: string | null
          paused_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      login_devices: {
        Row: {
          country: string | null
          device_hash: string
          first_seen: string
          label: string | null
          last_seen: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          device_hash: string
          first_seen?: string
          label?: string | null
          last_seen?: string
          user_id: string
        }
        Update: {
          country?: string | null
          device_hash?: string
          first_seen?: string
          label?: string | null
          last_seen?: string
          user_id?: string
        }
        Relationships: []
      }
      management_saves: {
        Row: {
          data: NonNullable<Json>
          tool: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          tool: string
          updated_at?: string
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          tool?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      memberships: {
        Row: {
          business_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          role: string
          user_id: string
        }
        Update: {
          business_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      message_usage: {
        Row: {
          category: string
          cost_estimate: number | null
          country: string
          delivered: number
          failed: number
          id: number
          period: string
          provider: string
          sent: number
        }
        ComputedFields: never
        Insert: {
          category: string
          cost_estimate?: number | null
          country: string
          delivered?: number
          failed?: number
          id?: never
          period: string
          provider: string
          sent?: number
        }
        Update: {
          category?: string
          cost_estimate?: number | null
          country?: string
          delivered?: number
          failed?: number
          id?: never
          period?: string
          provider?: string
          sent?: number
        }
        Relationships: []
      }
      native_voice_candidates: {
        Row: {
          contact: string | null
          created_at: string
          created_by: string
          created_by_name: string
          dialect: string
          id: string
          lang: string
          notes: string
          pseudonym: string
          region: string
          source: string
          speaker_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact?: string | null
          created_at?: string
          created_by: string
          created_by_name?: string
          dialect?: string
          id?: string
          lang: string
          notes?: string
          pseudonym: string
          region?: string
          source?: string
          speaker_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          contact?: string | null
          created_at?: string
          created_by?: string
          created_by_name?: string
          dialect?: string
          id?: string
          lang?: string
          notes?: string
          pseudonym?: string
          region?: string
          source?: string
          speaker_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "native_voice_candidates_speaker_id_fkey"
            columns: ["speaker_id"]
            isOneToOne: false
            referencedRelation: "native_voice_speakers"
            referencedColumns: ["id"]
          },
        ]
      }
      native_voice_corpus_clips: {
        Row: {
          age_bracket: string
          contributor_ref: string
          corpus_version: string
          created_at: string
          down_votes: number
          duration_ms: number | null
          id: string
          imported_by: string
          imported_by_name: string
          lang: string
          licence: string
          mime: string
          sentence: string
          sha256: string
          size_bytes: number
          source: string
          source_path: string
          source_sentence_id: string
          storage_path: string
          up_votes: number
        }
        ComputedFields: never
        Insert: {
          age_bracket: string
          contributor_ref: string
          corpus_version: string
          created_at?: string
          down_votes: number
          duration_ms?: number | null
          id?: string
          imported_by: string
          imported_by_name?: string
          lang: string
          licence: string
          mime: string
          sentence: string
          sha256: string
          size_bytes: number
          source: string
          source_path: string
          source_sentence_id: string
          storage_path: string
          up_votes: number
        }
        Update: {
          age_bracket?: string
          contributor_ref?: string
          corpus_version?: string
          created_at?: string
          down_votes?: number
          duration_ms?: number | null
          id?: string
          imported_by?: string
          imported_by_name?: string
          lang?: string
          licence?: string
          mime?: string
          sentence?: string
          sha256?: string
          size_bytes?: number
          source?: string
          source_path?: string
          source_sentence_id?: string
          storage_path?: string
          up_votes?: number
        }
        Relationships: []
      }
      native_voice_corpus_reviews: {
        Row: {
          audio_matches_text: boolean
          clip_id: string
          comment: string
          created_at: string
          decision: string
          dialect: string
          id: string
          intent: string | null
          native_declared: boolean
          phrase_id: string | null
          reviewed_by: string
          reviewed_by_name: string
          reviewer_profile: string
          role: string | null
          translation_fr: string | null
        }
        ComputedFields: never
        Insert: {
          audio_matches_text: boolean
          clip_id: string
          comment: string
          created_at?: string
          decision: string
          dialect?: string
          id?: string
          intent?: string | null
          native_declared: boolean
          phrase_id?: string | null
          reviewed_by: string
          reviewed_by_name?: string
          reviewer_profile: string
          role?: string | null
          translation_fr?: string | null
        }
        Update: {
          audio_matches_text?: boolean
          clip_id?: string
          comment?: string
          created_at?: string
          decision?: string
          dialect?: string
          id?: string
          intent?: string | null
          native_declared?: boolean
          phrase_id?: string | null
          reviewed_by?: string
          reviewed_by_name?: string
          reviewer_profile?: string
          role?: string | null
          translation_fr?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "native_voice_corpus_reviews_clip_id_fkey"
            columns: ["clip_id"]
            isOneToOne: false
            referencedRelation: "native_voice_corpus_clips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "native_voice_corpus_reviews_phrase_id_fkey"
            columns: ["phrase_id"]
            isOneToOne: false
            referencedRelation: "native_voice_phrases"
            referencedColumns: ["id"]
          },
        ]
      }
      native_voice_events: {
        Row: {
          action: string
          actor_id: string
          actor_name: string
          created_at: string
          details: NonNullable<Json>
          id: string
          lang: string | null
          phrase_id: string | null
          recording_id: string | null
          speaker_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          actor_name?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          lang?: string | null
          phrase_id?: string | null
          recording_id?: string | null
          speaker_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          actor_name?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          lang?: string | null
          phrase_id?: string | null
          recording_id?: string | null
          speaker_id?: string | null
        }
        Relationships: []
      }
      native_voice_phrases: {
        Row: {
          audience: string
          country: string
          created_at: string
          created_by: string
          created_by_name: string
          dialect: string
          id: string
          intent: string
          lang: string
          notes: string
          published_at: string | null
          published_by: string | null
          published_by_name: string
          published_recording_id: string | null
          published_revision: number | null
          retired_at: string | null
          revision: number
          role: string
          source_clip_id: string | null
          transcription: string
          translation_fr: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          country?: string
          created_at?: string
          created_by: string
          created_by_name?: string
          dialect?: string
          id?: string
          intent: string
          lang: string
          notes?: string
          published_at?: string | null
          published_by?: string | null
          published_by_name?: string
          published_recording_id?: string | null
          published_revision?: number | null
          retired_at?: string | null
          revision?: number
          role: string
          source_clip_id?: string | null
          transcription: string
          translation_fr: string
          updated_at?: string
        }
        Update: {
          audience?: string
          country?: string
          created_at?: string
          created_by?: string
          created_by_name?: string
          dialect?: string
          id?: string
          intent?: string
          lang?: string
          notes?: string
          published_at?: string | null
          published_by?: string | null
          published_by_name?: string
          published_recording_id?: string | null
          published_revision?: number | null
          retired_at?: string | null
          revision?: number
          role?: string
          source_clip_id?: string | null
          transcription?: string
          translation_fr?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "native_voice_phrases_published_recording_id_fkey"
            columns: ["published_recording_id"]
            isOneToOne: false
            referencedRelation: "native_voice_recordings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "native_voice_phrases_source_clip_id_fkey"
            columns: ["source_clip_id"]
            isOneToOne: false
            referencedRelation: "native_voice_corpus_clips"
            referencedColumns: ["id"]
          },
        ]
      }
      native_voice_recordings: {
        Row: {
          created_at: string
          duration_ms: number | null
          id: string
          lang: string
          mime: string
          phrase_id: string
          phrase_revision: number
          purge_reason: string | null
          purged_at: string | null
          sha256: string
          size_bytes: number
          source: string
          source_clip_id: string | null
          speaker_id: string
          storage_path: string
          uploaded_by: string
          uploaded_by_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          id?: string
          lang: string
          mime: string
          phrase_id: string
          phrase_revision: number
          purge_reason?: string | null
          purged_at?: string | null
          sha256: string
          size_bytes: number
          source: string
          source_clip_id?: string | null
          speaker_id: string
          storage_path: string
          uploaded_by: string
          uploaded_by_name?: string
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          id?: string
          lang?: string
          mime?: string
          phrase_id?: string
          phrase_revision?: number
          purge_reason?: string | null
          purged_at?: string | null
          sha256?: string
          size_bytes?: number
          source?: string
          source_clip_id?: string | null
          speaker_id?: string
          storage_path?: string
          uploaded_by?: string
          uploaded_by_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "native_voice_recordings_phrase_id_fkey"
            columns: ["phrase_id"]
            isOneToOne: false
            referencedRelation: "native_voice_phrases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "native_voice_recordings_source_clip_id_fkey"
            columns: ["source_clip_id"]
            isOneToOne: false
            referencedRelation: "native_voice_corpus_clips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "native_voice_recordings_speaker_id_fkey"
            columns: ["speaker_id"]
            isOneToOne: false
            referencedRelation: "native_voice_speakers"
            referencedColumns: ["id"]
          },
        ]
      }
      native_voice_speakers: {
        Row: {
          adult_declared: boolean
          collected_by: string
          collected_by_name: string
          consent_commercial: boolean
          consent_date: string
          consent_method: string
          consent_play_app: boolean
          consent_record: boolean
          consent_store: boolean
          consent_training: boolean
          consent_version: string
          consent_whatsapp: boolean
          corpus_contributor_ref: string | null
          country: string
          created_at: string
          dialect: string
          evidence_mime: string | null
          evidence_path: string | null
          evidence_sha256: string | null
          id: string
          lang: string
          pseudonym: string
          region: string
          remuneration: string
          rights_holder: string
          rights_type: string
          withdrawal_reason: string | null
          withdrawn_at: string | null
          withdrawn_by: string | null
        }
        ComputedFields: never
        Insert: {
          adult_declared: boolean
          collected_by: string
          collected_by_name?: string
          consent_commercial: boolean
          consent_date: string
          consent_method: string
          consent_play_app: boolean
          consent_record: boolean
          consent_store: boolean
          consent_training: boolean
          consent_version: string
          consent_whatsapp: boolean
          corpus_contributor_ref?: string | null
          country?: string
          created_at?: string
          dialect?: string
          evidence_mime?: string | null
          evidence_path?: string | null
          evidence_sha256?: string | null
          id?: string
          lang: string
          pseudonym: string
          region?: string
          remuneration?: string
          rights_holder: string
          rights_type: string
          withdrawal_reason?: string | null
          withdrawn_at?: string | null
          withdrawn_by?: string | null
        }
        Update: {
          adult_declared?: boolean
          collected_by?: string
          collected_by_name?: string
          consent_commercial?: boolean
          consent_date?: string
          consent_method?: string
          consent_play_app?: boolean
          consent_record?: boolean
          consent_store?: boolean
          consent_training?: boolean
          consent_version?: string
          consent_whatsapp?: boolean
          corpus_contributor_ref?: string | null
          country?: string
          created_at?: string
          dialect?: string
          evidence_mime?: string | null
          evidence_path?: string | null
          evidence_sha256?: string | null
          id?: string
          lang?: string
          pseudonym?: string
          region?: string
          remuneration?: string
          rights_holder?: string
          rights_type?: string
          withdrawal_reason?: string | null
          withdrawn_at?: string | null
          withdrawn_by?: string | null
        }
        Relationships: []
      }
      native_voice_validations: {
        Row: {
          audio_ok: boolean
          comment: string
          created_at: string
          decision: string
          id: string
          intent_ok: boolean
          phrase_id: string
          phrase_revision: number
          recording_id: string
          reviewed_by: string
          reviewed_by_name: string
          reviewer_profile: string
          transcription_ok: boolean
          translation_ok: boolean
        }
        ComputedFields: never
        Insert: {
          audio_ok: boolean
          comment: string
          created_at?: string
          decision: string
          id?: string
          intent_ok: boolean
          phrase_id: string
          phrase_revision: number
          recording_id: string
          reviewed_by: string
          reviewed_by_name?: string
          reviewer_profile: string
          transcription_ok: boolean
          translation_ok: boolean
        }
        Update: {
          audio_ok?: boolean
          comment?: string
          created_at?: string
          decision?: string
          id?: string
          intent_ok?: boolean
          phrase_id?: string
          phrase_revision?: number
          recording_id?: string
          reviewed_by?: string
          reviewed_by_name?: string
          reviewer_profile?: string
          transcription_ok?: boolean
          translation_ok?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "native_voice_validations_phrase_id_fkey"
            columns: ["phrase_id"]
            isOneToOne: false
            referencedRelation: "native_voice_phrases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "native_voice_validations_recording_id_fkey"
            columns: ["recording_id"]
            isOneToOne: false
            referencedRelation: "native_voice_recordings"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          consent_at: string
          created_at: string
          email: string
          id: string
        }
        ComputedFields: never
        Insert: {
          consent_at?: string
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          consent_at?: string
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          business_id: string | null
          created_at: string
          dedupe_key: string | null
          id: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          business_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          id?: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          business_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          id?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      ops_assignments: {
        Row: {
          assignee: string
          backup: string | null
          country: string | null
          created_at: string
          created_by: string
          due_at: string
          id: string
          item_key: string
          item_kind: string
          note: string
        }
        ComputedFields: never
        Insert: {
          assignee: string
          backup?: string | null
          country?: string | null
          created_at?: string
          created_by: string
          due_at: string
          id?: string
          item_key: string
          item_kind: string
          note: string
        }
        Update: {
          assignee?: string
          backup?: string | null
          country?: string | null
          created_at?: string
          created_by?: string
          due_at?: string
          id?: string
          item_key?: string
          item_kind?: string
          note?: string
        }
        Relationships: []
      }
      partner_applications: {
        Row: {
          country: string
          created_at: string
          id: string
          message: string | null
          organization: string
          phone: string
          profession: string
          registration_number: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
          verification: Json | null
        }
        ComputedFields: never
        Insert: {
          country: string
          created_at?: string
          id?: string
          message?: string | null
          organization: string
          phone: string
          profession: string
          registration_number: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
          verification?: Json | null
        }
        Update: {
          country?: string
          created_at?: string
          id?: string
          message?: string | null
          organization?: string
          phone?: string
          profession?: string
          registration_number?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          verification?: Json | null
        }
        Relationships: []
      }
      partner_batch_items: {
        Row: {
          accepted_at: string | null
          activity: string
          batch_id: string
          business_id: string | null
          city: string
          created_at: string
          expires_at: string
          first_name: string
          id: string
          intent: string
          mandate_confirmed: boolean
          status: string
          token_hash: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          activity: string
          batch_id: string
          business_id?: string | null
          city: string
          created_at?: string
          expires_at: string
          first_name: string
          id?: string
          intent: string
          mandate_confirmed: boolean
          status?: string
          token_hash: string
          user_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          activity?: string
          batch_id?: string
          business_id?: string | null
          city?: string
          created_at?: string
          expires_at?: string
          first_name?: string
          id?: string
          intent?: string
          mandate_confirmed?: boolean
          status?: string
          token_hash?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_batch_items_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "partner_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_batch_items_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_batches: {
        Row: {
          billing: string
          convention_reference: string | null
          country: string
          created_at: string
          id: string
          label: string
          partner_user_id: string
        }
        ComputedFields: never
        Insert: {
          billing: string
          convention_reference?: string | null
          country: string
          created_at?: string
          id?: string
          label: string
          partner_user_id: string
        }
        Update: {
          billing?: string
          convention_reference?: string | null
          country?: string
          created_at?: string
          id?: string
          label?: string
          partner_user_id?: string
        }
        Relationships: []
      }
      partner_commission_settings: {
        Row: {
          id: number
          rate_bp: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          rate_bp?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          rate_bp?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      partner_commissions: {
        Row: {
          amount: number
          base_amount: number
          business_id: string | null
          client_id: string
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          paid_by: string | null
          paid_reference: string | null
          partner_id: string
          payment_id: string
          product: string
          rate_bp: number
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          base_amount: number
          business_id?: string | null
          client_id: string
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          paid_by?: string | null
          paid_reference?: string | null
          partner_id: string
          payment_id: string
          product: string
          rate_bp: number
          status?: string
        }
        Update: {
          amount?: number
          base_amount?: number
          business_id?: string | null
          client_id?: string
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          paid_by?: string | null
          paid_reference?: string | null
          partner_id?: string
          payment_id?: string
          product?: string
          rate_bp?: number
          status?: string
        }
        Relationships: []
      }
      partner_contracts: {
        Row: {
          application_id: string
          checksum: string
          country: string
          created_at: string
          fingerprint: string
          id: string
          kind: string
          lang: string
          legal_basis: string
          parent_id: string | null
          signed_at: string | null
          signer_email: string | null
          signer_id: string | null
          signer_name: string | null
          size: number
          storage_path: string
          template_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          checksum: string
          country: string
          created_at?: string
          fingerprint: string
          id?: string
          kind: string
          lang: string
          legal_basis: string
          parent_id?: string | null
          signed_at?: string | null
          signer_email?: string | null
          signer_id?: string | null
          signer_name?: string | null
          size: number
          storage_path: string
          template_version: string
          user_id: string
        }
        Update: {
          application_id?: string
          checksum?: string
          country?: string
          created_at?: string
          fingerprint?: string
          id?: string
          kind?: string
          lang?: string
          legal_basis?: string
          parent_id?: string | null
          signed_at?: string | null
          signer_email?: string | null
          signer_id?: string | null
          signer_name?: string | null
          size?: number
          storage_path?: string
          template_version?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_contracts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "partner_contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_handovers: {
        Row: {
          business_id: string
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          expires_at: string
          id: string
          partner_user_id: string
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          expires_at: string
          id?: string
          partner_user_id: string
          token_hash?: string | null
        }
        Update: {
          business_id?: string
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          partner_user_id?: string
          token_hash?: string | null
        }
        Relationships: []
      }
      partner_services: {
        Row: {
          active: boolean
          country: string
          created_at: string
          delay_days: number
          description: string
          id: string
          partner_user_id: string
          price_fcfa: number
          profession: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          country: string
          created_at?: string
          delay_days: number
          description: string
          id?: string
          partner_user_id: string
          price_fcfa: number
          profession: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          country?: string
          created_at?: string
          delay_days?: number
          description?: string
          id?: string
          partner_user_id?: string
          price_fcfa?: number
          profession?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      passkey_challenges: {
        Row: {
          challenge: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          grant_hash: string | null
          grant_used_at: string | null
          id: string
          ip_hash: string | null
          origin: string
          purpose: string
          rp_id: string
          session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          challenge: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          grant_hash?: string | null
          grant_used_at?: string | null
          id?: string
          ip_hash?: string | null
          origin: string
          purpose: string
          rp_id: string
          session_id?: string | null
          user_id?: string | null
        }
        Update: {
          challenge?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          grant_hash?: string | null
          grant_used_at?: string | null
          id?: string
          ip_hash?: string | null
          origin?: string
          purpose?: string
          rp_id?: string
          session_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      passkey_credentials: {
        Row: {
          backed_up: boolean
          counter: number
          created_at: string
          credential_id: string
          device_type: string
          id: string
          label: string
          last_used_at: string | null
          public_key: string
          revoked_at: string | null
          rp_id: string
          status: string
          transports: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          backed_up?: boolean
          counter?: number
          created_at?: string
          credential_id: string
          device_type?: string
          id?: string
          label?: string
          last_used_at?: string | null
          public_key: string
          revoked_at?: string | null
          rp_id: string
          status?: string
          transports?: string[]
          user_id: string
        }
        Update: {
          backed_up?: boolean
          counter?: number
          created_at?: string
          credential_id?: string
          device_type?: string
          id?: string
          label?: string
          last_used_at?: string | null
          public_key?: string
          revoked_at?: string | null
          rp_id?: string
          status?: string
          transports?: string[]
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          business_id: string | null
          created_at: string
          currency: string
          discount: number
          discount_source: string | null
          id: string
          paid_at: string | null
          product: string
          provider: string
          provider_payload: NonNullable<Json>
          status: string
          target_id: string | null
          transaction_id: string
          updated_at: string
          user_id: string
          vat_amount: number
          vat_rate_bp: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id?: string | null
          created_at?: string
          currency?: string
          discount?: number
          discount_source?: string | null
          id?: string
          paid_at?: string | null
          product: string
          provider?: string
          provider_payload?: NonNullable<Json>
          status?: string
          target_id?: string | null
          transaction_id: string
          updated_at?: string
          user_id: string
          vat_amount?: number
          vat_rate_bp?: number
        }
        Update: {
          amount?: number
          business_id?: string | null
          created_at?: string
          currency?: string
          discount?: number
          discount_source?: string | null
          id?: string
          paid_at?: string | null
          product?: string
          provider?: string
          provider_payload?: NonNullable<Json>
          status?: string
          target_id?: string | null
          transaction_id?: string
          updated_at?: string
          user_id?: string
          vat_amount?: number
          vat_rate_bp?: number
        }
        Relationships: [
          {
            foreignKeyName: "payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_admin_grants: {
        Row: {
          created_at: string
          email: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          scope: string
        }
        Update: {
          created_at?: string
          email?: string
          scope?: string
        }
        Relationships: []
      }
      pnri_transition_saves: {
        Row: {
          country: string
          data: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country?: string
          data?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          country?: string
          data?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      precheck_runs: {
        Row: {
          anomalies: NonNullable<Json>
          business_id: string
          created_at: string
          created_by: string | null
          id: string
          record_id: string
          rules_version: string
          state: string
          trigger: string
        }
        ComputedFields: never
        Insert: {
          anomalies?: NonNullable<Json>
          business_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          record_id: string
          rules_version: string
          state: string
          trigger?: string
        }
        Update: {
          anomalies?: NonNullable<Json>
          business_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          record_id?: string
          rules_version?: string
          state?: string
          trigger?: string
        }
        Relationships: [
          {
            foreignKeyName: "precheck_runs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          phone: string
          phone_verified: boolean
          referral_code: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          id: string
          name?: string
          phone?: string
          phone_verified?: boolean
          referral_code?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          phone?: string
          phone_verified?: boolean
          referral_code?: string
        }
        Relationships: []
      }
      record_documents: {
        Row: {
          business_id: string
          created_at: string
          document_id: string
          field: string
          generation_action: string | null
          id: string
          link_source: string
          linked_by: string | null
          note: string | null
          record_id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          document_id: string
          field?: string
          generation_action?: string | null
          id?: string
          link_source: string
          linked_by?: string | null
          note?: string | null
          record_id: string
          role: string
        }
        Update: {
          business_id?: string
          created_at?: string
          document_id?: string
          field?: string
          generation_action?: string | null
          id?: string
          link_source?: string
          linked_by?: string | null
          note?: string | null
          record_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "record_documents_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "record_documents_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "record_documents_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
        ]
      }
      records: {
        Row: {
          business_id: string
          created_at: string
          data: NonNullable<Json>
          id: string
          kind: string
          revision: number
          status: string
          status_changed_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          kind: string
          revision?: number
          status: string
          status_changed_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          kind?: string
          revision?: number
          status?: string
          status_changed_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "records_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      recovery_preferences: {
        Row: {
          reminders_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          reminders_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          reminders_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          referred_id: string
          referrer_id: string
          revoked_at: string | null
          reward_kind: string | null
          rewarded_at: string | null
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          referred_id: string
          referrer_id: string
          revoked_at?: string | null
          reward_kind?: string | null
          rewarded_at?: string | null
          source?: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          referred_id?: string
          referrer_id?: string
          revoked_at?: string | null
          reward_kind?: string | null
          rewarded_at?: string | null
          source?: string
          status?: string
        }
        Relationships: []
      }
      regional_correspondents: {
        Row: {
          city: string
          city_label: string
          country: string
          created_at: string
          created_by: string
          id: string
          name: string
          note: string
          phone: string
          revision: number
          status: string
          updated_at: string
          validated_at: string | null
          validated_by: string | null
        }
        ComputedFields: never
        Insert: {
          city: string
          city_label: string
          country?: string
          created_at?: string
          created_by: string
          id?: string
          name: string
          note?: string
          phone?: string
          revision?: number
          status?: string
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Update: {
          city?: string
          city_label?: string
          country?: string
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          note?: string
          phone?: string
          revision?: number
          status?: string
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Relationships: []
      }
      regional_deposit_events: {
        Row: {
          action: string
          actor_id: string
          business_id: string | null
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          payload: NonNullable<Json>
          record_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          business_id?: string | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          payload?: NonNullable<Json>
          record_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          business_id?: string | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          payload?: NonNullable<Json>
          record_id?: string | null
        }
        Relationships: []
      }
      regional_deposit_quotes: {
        Row: {
          base_fcfa: number
          business_id: string
          city: string
          correspondent_id: string | null
          created_at: string
          created_by: string
          decided_at: string | null
          decided_by: string | null
          disbursements: NonNullable<Json>
          extra_fcfa: number
          extra_trips: number
          id: string
          kind: string
          official_fees: NonNullable<Json>
          pack: string | null
          parent_id: string | null
          record_id: string
          revision: number
          sankofa_total_fcfa: number
          sent_at: string | null
          status: string
          supplement_fcfa: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_fcfa?: number
          business_id: string
          city?: string
          correspondent_id?: string | null
          created_at?: string
          created_by: string
          decided_at?: string | null
          decided_by?: string | null
          disbursements?: NonNullable<Json>
          extra_fcfa?: number
          extra_trips?: number
          id?: string
          kind: string
          official_fees?: NonNullable<Json>
          pack?: string | null
          parent_id?: string | null
          record_id: string
          revision?: number
          sankofa_total_fcfa: number
          sent_at?: string | null
          status?: string
          supplement_fcfa?: number
          updated_at?: string
        }
        Update: {
          base_fcfa?: number
          business_id?: string
          city?: string
          correspondent_id?: string | null
          created_at?: string
          created_by?: string
          decided_at?: string | null
          decided_by?: string | null
          disbursements?: NonNullable<Json>
          extra_fcfa?: number
          extra_trips?: number
          id?: string
          kind?: string
          official_fees?: NonNullable<Json>
          pack?: string | null
          parent_id?: string | null
          record_id?: string
          revision?: number
          sankofa_total_fcfa?: number
          sent_at?: string | null
          status?: string
          supplement_fcfa?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "regional_deposit_quotes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regional_deposit_quotes_correspondent_id_fkey"
            columns: ["correspondent_id"]
            isOneToOne: false
            referencedRelation: "regional_correspondents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regional_deposit_quotes_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "regional_deposit_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      regional_missions: {
        Row: {
          business_id: string
          cap_fcfa: number
          correspondent_id: string
          created_at: string
          created_by: string
          done_at: string | null
          id: string
          kind: string
          proof_reference: string
          quote_id: string
          record_id: string
          revision: number
          spent_fcfa: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          cap_fcfa: number
          correspondent_id: string
          created_at?: string
          created_by: string
          done_at?: string | null
          id?: string
          kind: string
          proof_reference?: string
          quote_id: string
          record_id: string
          revision?: number
          spent_fcfa?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          cap_fcfa?: number
          correspondent_id?: string
          created_at?: string
          created_by?: string
          done_at?: string | null
          id?: string
          kind?: string
          proof_reference?: string
          quote_id?: string
          record_id?: string
          revision?: number
          spent_fcfa?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "regional_missions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regional_missions_correspondent_id_fkey"
            columns: ["correspondent_id"]
            isOneToOne: false
            referencedRelation: "regional_correspondents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regional_missions_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "regional_deposit_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      regulatory_rule_events: {
        Row: {
          action: string
          actor_id: string
          actor_name: string
          created_at: string
          id: string
          note: string
          rule_id: string
          version_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          actor_name?: string
          created_at?: string
          id?: string
          note?: string
          rule_id: string
          version_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          actor_name?: string
          created_at?: string
          id?: string
          note?: string
          rule_id?: string
          version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "regulatory_rule_events_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "regulatory_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regulatory_rule_events_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "regulatory_rule_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      regulatory_rule_versions: {
        Row: {
          ai_assisted: boolean
          approved_at: string | null
          approved_by: string | null
          approved_name: string | null
          author_id: string
          author_name: string
          body: NonNullable<Json>
          cases: NonNullable<Json>
          checksum: string
          created_at: string
          effective_from: string
          effective_to: string | null
          id: string
          published_at: string | null
          published_by: string | null
          published_name: string | null
          retired_at: string | null
          retired_by: string | null
          retired_note: string | null
          rule_id: string
          source_title: string
          source_url: string | null
          status: string
          submitted_at: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          ai_assisted?: boolean
          approved_at?: string | null
          approved_by?: string | null
          approved_name?: string | null
          author_id: string
          author_name?: string
          body: NonNullable<Json>
          cases?: NonNullable<Json>
          checksum: string
          created_at?: string
          effective_from: string
          effective_to?: string | null
          id?: string
          published_at?: string | null
          published_by?: string | null
          published_name?: string | null
          retired_at?: string | null
          retired_by?: string | null
          retired_note?: string | null
          rule_id: string
          source_title: string
          source_url?: string | null
          status?: string
          submitted_at?: string | null
          version: number
        }
        Update: {
          ai_assisted?: boolean
          approved_at?: string | null
          approved_by?: string | null
          approved_name?: string | null
          author_id?: string
          author_name?: string
          body?: NonNullable<Json>
          cases?: NonNullable<Json>
          checksum?: string
          created_at?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          published_at?: string | null
          published_by?: string | null
          published_name?: string | null
          retired_at?: string | null
          retired_by?: string | null
          retired_note?: string | null
          rule_id?: string
          source_title?: string
          source_url?: string | null
          status?: string
          submitted_at?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "regulatory_rule_versions_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "regulatory_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      regulatory_rules: {
        Row: {
          authority: string
          category: string
          country: string
          created_at: string
          created_by: string
          id: string
          legal_form: string | null
          rule_key: string
          sensitive: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          authority: string
          category: string
          country: string
          created_at?: string
          created_by: string
          id?: string
          legal_form?: string | null
          rule_key: string
          sensitive?: boolean
          title: string
        }
        Update: {
          authority?: string
          category?: string
          country?: string
          created_at?: string
          created_by?: string
          id?: string
          legal_form?: string | null
          rule_key?: string
          sensitive?: boolean
          title?: string
        }
        Relationships: []
      }
      reviewer_designations: {
        Row: {
          countries: string[]
          created_at: string
          designated_by: string
          email: string
          id: string
          name: string
          note: string
          revoked_at: string | null
          revoked_by: string | null
          rights: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          countries: string[]
          created_at?: string
          designated_by: string
          email?: string
          id?: string
          name?: string
          note?: string
          revoked_at?: string | null
          revoked_by?: string | null
          rights?: string[]
          user_id: string
        }
        Update: {
          countries?: string[]
          created_at?: string
          designated_by?: string
          email?: string
          id?: string
          name?: string
          note?: string
          revoked_at?: string | null
          revoked_by?: string | null
          rights?: string[]
          user_id?: string
        }
        Relationships: []
      }
      rule_applications: {
        Row: {
          applied_at: string
          business_id: string
          checksum: string
          id: string
          record_id: string
          reference_date: string
          rule_key: string
          rule_version_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          business_id: string
          checksum: string
          id?: string
          record_id: string
          reference_date: string
          rule_key: string
          rule_version_id: string
          version: number
        }
        Update: {
          applied_at?: string
          business_id?: string
          checksum?: string
          id?: string
          record_id?: string
          reference_date?: string
          rule_key?: string
          rule_version_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "rule_applications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rule_applications_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rule_applications_rule_version_id_fkey"
            columns: ["rule_version_id"]
            isOneToOne: false
            referencedRelation: "regulatory_rule_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      security_reports: {
        Row: {
          created_at: string
          findings: NonNullable<Json>
          id: string
          level: string
          rules_version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          findings?: NonNullable<Json>
          id?: string
          level: string
          rules_version: string
        }
        Update: {
          created_at?: string
          findings?: NonNullable<Json>
          id?: string
          level?: string
          rules_version?: string
        }
        Relationships: []
      }
      service_orders: {
        Row: {
          booking_fee_fcfa: number
          booking_paid_at: string | null
          business_id: string
          created_at: string
          id: string
          note: string | null
          ordered_by: string
          partner_user_id: string
          price_fcfa: number
          service_id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_fee_fcfa: number
          booking_paid_at?: string | null
          business_id: string
          created_at?: string
          id?: string
          note?: string | null
          ordered_by: string
          partner_user_id: string
          price_fcfa: number
          service_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          booking_fee_fcfa?: number
          booking_paid_at?: string | null
          business_id?: string
          created_at?: string
          id?: string
          note?: string | null
          ordered_by?: string
          partner_user_id?: string
          price_fcfa?: number
          service_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "partner_services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_quote_events: {
        Row: {
          action: string
          actor_id: string | null
          amount: number | null
          created_at: string
          id: number
          quote_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          amount?: number | null
          created_at?: string
          id?: never
          quote_id: string
          version?: number
        }
        Update: {
          action?: string
          actor_id?: string | null
          amount?: number | null
          created_at?: string
          id?: never
          quote_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_quote_events_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "service_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      service_quotes: {
        Row: {
          accepted_at: string | null
          accepted_version: number | null
          amount: number | null
          business_id: string | null
          category: string | null
          client_request_id: string
          contact: string | null
          contact_name: string | null
          country: string
          created_at: string
          details: NonNullable<Json>
          floor_amount: number
          id: string
          kind: string
          payment_transaction: string | null
          quoted_at: string | null
          quoted_by: string | null
          reference: string
          scope: string | null
          status: string
          updated_at: string
          user_id: string | null
          valid_until: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_version?: number | null
          amount?: number | null
          business_id?: string | null
          category?: string | null
          client_request_id: string
          contact?: string | null
          contact_name?: string | null
          country?: string
          created_at?: string
          details?: NonNullable<Json>
          floor_amount?: number
          id?: string
          kind: string
          payment_transaction?: string | null
          quoted_at?: string | null
          quoted_by?: string | null
          reference: string
          scope?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          valid_until?: string | null
          version?: number
        }
        Update: {
          accepted_at?: string | null
          accepted_version?: number | null
          amount?: number | null
          business_id?: string | null
          category?: string | null
          client_request_id?: string
          contact?: string | null
          contact_name?: string | null
          country?: string
          created_at?: string
          details?: NonNullable<Json>
          floor_amount?: number
          id?: string
          kind?: string
          payment_transaction?: string | null
          quoted_at?: string | null
          quoted_by?: string | null
          reference?: string
          scope?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          valid_until?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_quotes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_quotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      signature_requests: {
        Row: {
          business_id: string
          created_at: string
          created_by: string
          current_document_id: string
          document_id: string
          id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          created_by: string
          current_document_id: string
          document_id: string
          id?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string
          current_document_id?: string
          document_id?: string
          id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "signature_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      signature_review_exceptions: {
        Row: {
          business_id: string
          created_at: string
          document_checksum: string
          document_id: string
          document_version: number
          granted_by: string
          granted_by_name: string
          id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          document_checksum: string
          document_id: string
          document_version: number
          granted_by: string
          granted_by_name?: string
          id?: string
          reason: string
        }
        Update: {
          business_id?: string
          created_at?: string
          document_checksum?: string
          document_id?: string
          document_version?: number
          granted_by?: string
          granted_by_name?: string
          id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "signature_review_exceptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_review_exceptions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      signature_signers: {
        Row: {
          claimed_at: string | null
          email: string
          expires_at: string | null
          id: string
          name: string
          position: number
          request_id: string
          revoked_at: string | null
          signed_at: string | null
          signed_document_id: string | null
          status: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          email: string
          expires_at?: string | null
          id?: string
          name: string
          position: number
          request_id: string
          revoked_at?: string | null
          signed_at?: string | null
          signed_document_id?: string | null
          status?: string
          token_hash: string
        }
        Update: {
          claimed_at?: string | null
          email?: string
          expires_at?: string | null
          id?: string
          name?: string
          position?: number
          request_id?: string
          revoked_at?: string | null
          signed_at?: string | null
          signed_document_id?: string | null
          status?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "signature_signers_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "signature_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_codes: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          phone: string
          purpose: string
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          phone: string
          purpose: string
          session_id?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          phone?: string
          purpose?: string
          session_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sms_second_factors: {
        Row: {
          enabled: boolean
          phone: string
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          phone: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          enabled?: boolean
          phone?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      sms_verified_sessions: {
        Row: {
          channel: string
          session_id: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          session_id: string
          user_id: string
          verified_at?: string
        }
        Update: {
          channel?: string
          session_id?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
      staff_alert_cursor: {
        Row: {
          id: string
          last_at: string
          last_seq: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          last_at?: string
          last_seq?: number
          updated_at?: string
        }
        Update: {
          id?: string
          last_at?: string
          last_seq?: number
          updated_at?: string
        }
        Relationships: []
      }
      state_agents: {
        Row: {
          active: boolean
          added_by: string
          administration_id: string
          created_at: string
          deactivated_at: string | null
          email: string
          id: string
          name: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          added_by: string
          administration_id: string
          created_at?: string
          deactivated_at?: string | null
          email: string
          id?: string
          name: string
          role: string
          user_id: string
        }
        Update: {
          active?: boolean
          added_by?: string
          administration_id?: string
          created_at?: string
          deactivated_at?: string | null
          email?: string
          id?: string
          name?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "state_agents_administration_id_fkey"
            columns: ["administration_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      state_filing_events: {
        Row: {
          action: string
          actor_id: string
          actor_name: string
          actor_role: string
          created_at: string
          filing_id: string
          from_status: string | null
          id: string
          note: string | null
          to_status: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          actor_name?: string
          actor_role: string
          created_at?: string
          filing_id: string
          from_status?: string | null
          id?: string
          note?: string | null
          to_status?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          actor_name?: string
          actor_role?: string
          created_at?: string
          filing_id?: string
          from_status?: string | null
          id?: string
          note?: string | null
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "state_filing_events_filing_id_fkey"
            columns: ["filing_id"]
            isOneToOne: false
            referencedRelation: "state_filings"
            referencedColumns: ["id"]
          },
        ]
      }
      state_filings: {
        Row: {
          administration_id: string
          assigned_name: string | null
          assigned_to: string | null
          business_id: string
          country: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decided_name: string | null
          decision_note: string | null
          document_ids: string[]
          id: string
          info_request: string | null
          official_date: string | null
          official_document_id: string | null
          official_reference: string | null
          proposal_note: string | null
          proposed_by: string | null
          proposed_name: string | null
          record_id: string
          revision: number
          status: string
          transmitted_at: string
          transmitted_by: string
          transmitted_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          administration_id: string
          assigned_name?: string | null
          assigned_to?: string | null
          business_id: string
          country: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decided_name?: string | null
          decision_note?: string | null
          document_ids?: string[]
          id?: string
          info_request?: string | null
          official_date?: string | null
          official_document_id?: string | null
          official_reference?: string | null
          proposal_note?: string | null
          proposed_by?: string | null
          proposed_name?: string | null
          record_id: string
          revision?: number
          status?: string
          transmitted_at?: string
          transmitted_by: string
          transmitted_name?: string
          updated_at?: string
        }
        Update: {
          administration_id?: string
          assigned_name?: string | null
          assigned_to?: string | null
          business_id?: string
          country?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decided_name?: string | null
          decision_note?: string | null
          document_ids?: string[]
          id?: string
          info_request?: string | null
          official_date?: string | null
          official_document_id?: string | null
          official_reference?: string | null
          proposal_note?: string | null
          proposed_by?: string | null
          proposed_name?: string | null
          record_id?: string
          revision?: number
          status?: string
          transmitted_at?: string
          transmitted_by?: string
          transmitted_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "state_filings_administration_id_fkey"
            columns: ["administration_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "state_filings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "state_filings_official_document_id_fkey"
            columns: ["official_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "state_filings_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_events: {
        Row: {
          actor_id: string
          business_id: string
          created_at: string
          days: number | null
          id: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          business_id: string
          created_at?: string
          days?: number | null
          id?: string
          kind: string
        }
        Update: {
          actor_id?: string
          business_id?: string
          created_at?: string
          days?: number | null
          id?: string
          kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_operations: {
        Row: {
          base_revision: number
          business_id: string
          completed_at: string | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          idempotency_key: string
          intent: string
          request_hash: string
          result_revision: number | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_revision: number
          business_id: string
          completed_at?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          idempotency_key: string
          intent: string
          request_hash: string
          result_revision?: number | null
          status?: string
          user_id: string
        }
        Update: {
          base_revision?: number
          business_id?: string
          completed_at?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          idempotency_key?: string
          intent?: string
          request_hash?: string
          result_revision?: number | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      tax_profile_events: {
        Row: {
          actor_id: string | null
          business_id: string
          created_at: string
          id: number
          snapshot: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          business_id: string
          created_at?: string
          id?: number
          snapshot: NonNullable<Json>
          status: string
        }
        Update: {
          actor_id?: string | null
          business_id?: string
          created_at?: string
          id?: number
          snapshot?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tax_profile_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      tax_profiles: {
        Row: {
          business_id: string
          country: string
          effective_on: string | null
          evidence_document_id: string | null
          review_note: string | null
          review_source: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision: number
          status: string
          submitted_at: string | null
          submitted_by: string | null
          tax_center: string | null
          tax_regime: string | null
          taxpayer_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          country: string
          effective_on?: string | null
          evidence_document_id?: string | null
          review_note?: string | null
          review_source?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          tax_center?: string | null
          tax_regime?: string | null
          taxpayer_id?: string | null
          updated_at?: string
        }
        Update: {
          business_id?: string
          country?: string
          effective_on?: string | null
          evidence_document_id?: string | null
          review_note?: string | null
          review_source?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          tax_center?: string | null
          tax_regime?: string | null
          taxpayer_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tax_profiles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      translation_cache: {
        Row: {
          cache_key: string
          content: NonNullable<Json>
          created_at: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          content: NonNullable<Json>
          created_at?: string
        }
        Update: {
          cache_key?: string
          content?: NonNullable<Json>
          created_at?: string
        }
        Relationships: []
      }
      travel_requests: {
        Row: {
          agency_name: string | null
          agency_user_id: string | null
          business_id: string
          cabin: string
          country: string
          created_at: string
          depart_date: string
          destination: string
          flexible: boolean
          id: string
          origin: string
          purpose: string
          quote_amount: number | null
          quote_currency: string | null
          quote_note: string | null
          quote_valid_until: string | null
          requested_by: string
          requested_by_name: string
          return_date: string | null
          revision: number
          status: string
          ticket_reference: string | null
          traveler_names: string
          travelers: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agency_name?: string | null
          agency_user_id?: string | null
          business_id: string
          cabin: string
          country: string
          created_at?: string
          depart_date: string
          destination: string
          flexible?: boolean
          id?: string
          origin: string
          purpose: string
          quote_amount?: number | null
          quote_currency?: string | null
          quote_note?: string | null
          quote_valid_until?: string | null
          requested_by: string
          requested_by_name?: string
          return_date?: string | null
          revision?: number
          status?: string
          ticket_reference?: string | null
          traveler_names: string
          travelers: number
          updated_at?: string
        }
        Update: {
          agency_name?: string | null
          agency_user_id?: string | null
          business_id?: string
          cabin?: string
          country?: string
          created_at?: string
          depart_date?: string
          destination?: string
          flexible?: boolean
          id?: string
          origin?: string
          purpose?: string
          quote_amount?: number | null
          quote_currency?: string | null
          quote_note?: string | null
          quote_valid_until?: string | null
          requested_by?: string
          requested_by_name?: string
          return_date?: string | null
          revision?: number
          status?: string
          ticket_reference?: string | null
          traveler_names?: string
          travelers?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "travel_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      user_consents: {
        Row: {
          granted: boolean
          policy_version: string
          purpose: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted: boolean
          policy_version: string
          purpose: string
          updated_at?: string
          user_id: string
        }
        Update: {
          granted?: boolean
          policy_version?: string
          purpose?: string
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
        ComputedFields: never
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
      vat_rates: {
        Row: {
          country: string
          rate_bp: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          country: string
          rate_bp?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          country?: string
          rate_bp?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      voice_engines: {
        Row: {
          commercial_rights_verified: boolean
          created_at: string
          enabled: boolean
          endpoint_env: string
          id: string
          key_env: string
          kind: string
          lang: string
          licence: string
          model: string
          provider: string
          rights_evidence: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
          verified_by_name: string
        }
        ComputedFields: never
        Insert: {
          commercial_rights_verified?: boolean
          created_at?: string
          enabled?: boolean
          endpoint_env: string
          id?: string
          key_env: string
          kind: string
          lang: string
          licence?: string
          model: string
          provider: string
          rights_evidence?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
          verified_by_name?: string
        }
        Update: {
          commercial_rights_verified?: boolean
          created_at?: string
          enabled?: boolean
          endpoint_env?: string
          id?: string
          key_env?: string
          kind?: string
          lang?: string
          licence?: string
          model?: string
          provider?: string
          rights_evidence?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
          verified_by_name?: string
        }
        Relationships: []
      }
      wa_identities: {
        Row: {
          country: string | null
          created_at: string
          last_login_at: string | null
          phone_e164: string
          phone_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          last_login_at?: string | null
          phone_e164: string
          phone_hash: string
          user_id: string
        }
        Update: {
          country?: string | null
          created_at?: string
          last_login_at?: string | null
          phone_e164?: string
          phone_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      wa_login_challenges: {
        Row: {
          attempts: number
          code_hash: string
          completed_at: string | null
          consumed_at: string | null
          country: string | null
          created_at: string
          delivery_error: string | null
          delivery_status: string
          expires_at: string
          id: string
          ip_hash: string | null
          max_attempts: number
          nonce_hash: string
          phone_e164: string
          phone_hash: string
          provider_message_id: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          completed_at?: string | null
          consumed_at?: string | null
          country?: string | null
          created_at?: string
          delivery_error?: string | null
          delivery_status?: string
          expires_at: string
          id?: string
          ip_hash?: string | null
          max_attempts?: number
          nonce_hash: string
          phone_e164: string
          phone_hash: string
          provider_message_id?: string | null
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          completed_at?: string | null
          consumed_at?: string | null
          country?: string | null
          created_at?: string
          delivery_error?: string | null
          delivery_status?: string
          expires_at?: string
          id?: string
          ip_hash?: string | null
          max_attempts?: number
          nonce_hash?: string
          phone_e164?: string
          phone_hash?: string
          provider_message_id?: string | null
          verified_at?: string | null
        }
        Relationships: []
      }
      whatsapp_advisors: {
        Row: {
          granted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          user_id: string
        }
        Update: {
          granted_at?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_alert_outbox: {
        Row: {
          alert_type: string
          attempts: number
          business_id: string | null
          created_at: string
          dedupe_key: string
          delivery_at: string | null
          delivery_status: string | null
          expires_at: string
          id: string
          lang: string
          last_error: string | null
          module: string
          next_attempt_at: string
          params: NonNullable<Json>
          provider_message_id: string | null
          sent_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          attempts?: number
          business_id?: string | null
          created_at?: string
          dedupe_key: string
          delivery_at?: string | null
          delivery_status?: string | null
          expires_at: string
          id?: string
          lang?: string
          last_error?: string | null
          module: string
          next_attempt_at?: string
          params?: NonNullable<Json>
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          alert_type?: string
          attempts?: number
          business_id?: string | null
          created_at?: string
          dedupe_key?: string
          delivery_at?: string | null
          delivery_status?: string | null
          expires_at?: string
          id?: string
          lang?: string
          last_error?: string | null
          module?: string
          next_attempt_at?: string
          params?: NonNullable<Json>
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_alert_prefs: {
        Row: {
          enabled: boolean
          module: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled: boolean
          module: string
          updated_at?: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          module?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_contacts: {
        Row: {
          answers: NonNullable<Json>
          closed_at: string | null
          country: string | null
          created_at: string
          handoff_at: string | null
          handoff_by: string | null
          last_inbound_at: string | null
          link_attempts: number
          link_locked_until: string | null
          linked_at: string | null
          opted_out_at: string | null
          step: string
          updated_at: string
          user_id: string | null
          wa_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          closed_at?: string | null
          country?: string | null
          created_at?: string
          handoff_at?: string | null
          handoff_by?: string | null
          last_inbound_at?: string | null
          link_attempts?: number
          link_locked_until?: string | null
          linked_at?: string | null
          opted_out_at?: string | null
          step?: string
          updated_at?: string
          user_id?: string | null
          wa_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          closed_at?: string | null
          country?: string | null
          created_at?: string
          handoff_at?: string | null
          handoff_by?: string | null
          last_inbound_at?: string | null
          link_attempts?: number
          link_locked_until?: string | null
          linked_at?: string | null
          opted_out_at?: string | null
          step?: string
          updated_at?: string
          user_id?: string | null
          wa_id?: string
        }
        Relationships: []
      }
      whatsapp_events: {
        Row: {
          claimed_until: string | null
          error_code: string | null
          event_type: string
          external_id: string
          id: string
          kind: string
          outcome: string | null
          processed_at: string | null
          received_at: string
        }
        ComputedFields: never
        Insert: {
          claimed_until?: string | null
          error_code?: string | null
          event_type?: string
          external_id: string
          id?: string
          kind: string
          outcome?: string | null
          processed_at?: string | null
          received_at?: string
        }
        Update: {
          claimed_until?: string | null
          error_code?: string | null
          event_type?: string
          external_id?: string
          id?: string
          kind?: string
          outcome?: string | null
          processed_at?: string | null
          received_at?: string
        }
        Relationships: []
      }
      whatsapp_link_codes: {
        Row: {
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          user_id: string
        }
        Update: {
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_messages: {
        Row: {
          author: string
          author_user_id: string | null
          av_checked_at: string | null
          av_status: string | null
          body: string
          created_at: string
          direction: string
          filename: string | null
          id: string
          kind: string
          media_id: string | null
          meta_message_id: string | null
          mime: string | null
          sha256: string | null
          size_bytes: number | null
          status: string
          storage_path: string | null
          wa_id: string
        }
        ComputedFields: never
        Insert: {
          author: string
          author_user_id?: string | null
          av_checked_at?: string | null
          av_status?: string | null
          body?: string
          created_at?: string
          direction: string
          filename?: string | null
          id?: string
          kind?: string
          media_id?: string | null
          meta_message_id?: string | null
          mime?: string | null
          sha256?: string | null
          size_bytes?: number | null
          status?: string
          storage_path?: string | null
          wa_id: string
        }
        Update: {
          author?: string
          author_user_id?: string | null
          av_checked_at?: string | null
          av_status?: string | null
          body?: string
          created_at?: string
          direction?: string
          filename?: string | null
          id?: string
          kind?: string
          media_id?: string | null
          meta_message_id?: string | null
          mime?: string | null
          sha256?: string | null
          size_bytes?: number | null
          status?: string
          storage_path?: string | null
          wa_id?: string
        }
        Relationships: []
      }
      whatsapp_pins: {
        Row: {
          failed_count: number
          locked_until: string | null
          pin_hash: string
          salt: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          failed_count?: number
          locked_until?: string | null
          pin_hash: string
          salt: string
          updated_at?: string
          user_id: string
        }
        Update: {
          failed_count?: number
          locked_until?: string | null
          pin_hash?: string
          salt?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_reply_outbox: {
        Row: {
          attempts: number
          body: string
          created_at: string
          last_error: string | null
          message_id: string
          next_attempt_at: string
          provider_message_id: string | null
          status: string
          updated_at: string
          wa_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body?: string
          created_at?: string
          last_error?: string | null
          message_id: string
          next_attempt_at?: string
          provider_message_id?: string | null
          status?: string
          updated_at?: string
          wa_id: string
        }
        Update: {
          attempts?: number
          body?: string
          created_at?: string
          last_error?: string | null
          message_id?: string
          next_attempt_at?: string
          provider_message_id?: string | null
          status?: string
          updated_at?: string
          wa_id?: string
        }
        Relationships: []
      }
      whatsapp_voice_messages: {
        Row: {
          created_at: string
          failure_code: string | null
          id: string
          is_voice: boolean
          media_id: string | null
          message_id: string
          mime: string | null
          status: string
          wa_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failure_code?: string | null
          id?: string
          is_voice?: boolean
          media_id?: string | null
          message_id: string
          mime?: string | null
          status?: string
          wa_hash: string
        }
        Update: {
          created_at?: string
          failure_code?: string | null
          id?: string
          is_voice?: boolean
          media_id?: string | null
          message_id?: string
          mime?: string | null
          status?: string
          wa_hash?: string
        }
        Relationships: []
      }
      whatsapp_webhook_events: {
        Row: {
          attempts: number
          delivery_id: string
          event: string
          id: string
          next_attempt_at: string
          payload: NonNullable<Json>
          processed_at: string | null
          processing_error: string | null
          received_at: string
          source: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          delivery_id: string
          event: string
          id?: string
          next_attempt_at?: string
          payload: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
          source?: string
        }
        Update: {
          attempts?: number
          delivery_id?: string
          event?: string
          id?: string
          next_attempt_at?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
          source?: string
        }
        Relationships: []
      }
      youth_card_events: {
        Row: {
          action: string
          actor_id: string
          actor_name: string
          created_at: string
          from_status: string | null
          id: string
          link_id: string
          note: string
          to_status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          actor_name?: string
          created_at?: string
          from_status?: string | null
          id?: string
          link_id: string
          note?: string
          to_status: string
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          actor_name?: string
          created_at?: string
          from_status?: string | null
          id?: string
          link_id?: string
          note?: string
          to_status?: string
          user_id?: string
        }
        Relationships: []
      }
      youth_card_links: {
        Row: {
          attempts: number
          auto_verified: boolean
          card_hash: string
          card_image_mime: string | null
          card_image_path: string | null
          card_last4: string
          country: string
          id: string
          note: string | null
          ocr_checked_at: string | null
          provider: string
          recheck: string | null
          rechecked_at: string | null
          rechecked_by_name: string | null
          requested_at: string
          revision: number
          status: string
          updated_at: string
          user_id: string
          valid_until: string | null
          verification_ref: string | null
          verified_at: string | null
          verified_by: string | null
          verified_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          auto_verified?: boolean
          card_hash: string
          card_image_mime?: string | null
          card_image_path?: string | null
          card_last4: string
          country?: string
          id?: string
          note?: string | null
          ocr_checked_at?: string | null
          provider?: string
          recheck?: string | null
          rechecked_at?: string | null
          rechecked_by_name?: string | null
          requested_at?: string
          revision?: number
          status?: string
          updated_at?: string
          user_id: string
          valid_until?: string | null
          verification_ref?: string | null
          verified_at?: string | null
          verified_by?: string | null
          verified_by_name?: string | null
        }
        Update: {
          attempts?: number
          auto_verified?: boolean
          card_hash?: string
          card_image_mime?: string | null
          card_image_path?: string | null
          card_last4?: string
          country?: string
          id?: string
          note?: string | null
          ocr_checked_at?: string | null
          provider?: string
          recheck?: string | null
          rechecked_at?: string | null
          rechecked_by_name?: string | null
          requested_at?: string
          revision?: number
          status?: string
          updated_at?: string
          user_id?: string
          valid_until?: string | null
          verification_ref?: string | null
          verified_at?: string | null
          verified_by?: string | null
          verified_by_name?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      agency_desk_role: { Args: { _user: string }; Returns: string }
      api_request_counts: {
        Args: { _clients: string[]; _since: string }
        Returns: {
          calls: number
          client_id: string
          errors: number
        }[]
      }
      api_submission_counts: {
        Args: { _clients: string[]; _since: string }
        Returns: {
          client_id: string
          n: number
          status: string
        }[]
      }
      apply_corporate_change: {
        Args: {
          p_actor: string
          p_change: string
          p_city: string
          p_events: Json
          p_note: string
          p_proof: string
        }
        Returns: Json
      }
      apply_user_consent: {
        Args: {
          _email: string
          _granted: boolean
          _purpose: string
          _source?: string
          _user: string
          _version: string
        }
        Returns: string
      }
      approve_desk_tariff: {
        Args: { _admin: string; _id: string; _note: string }
        Returns: boolean
      }
      auth_user_id_by_email: { Args: { p_email: string }; Returns: string }
      bump_message_usage: {
        Args: {
          p_category: string
          p_country: string
          p_field: string
          p_provider: string
        }
        Returns: undefined
      }
      cancel_stale_youth_payments: {
        Args: { p_user?: string }
        Returns: number
      }
      claim_wa_login_completion: {
        Args: { p_id: string; p_nonce_hash: string }
        Returns: {
          country: string
          phone_e164: string
          phone_hash: string
        }[]
      }
      consume_auth_challenge: {
        Args: { p_hash: string; p_id: string; p_user: string }
        Returns: {
          attempts: number
          exhausted: boolean
          ok: boolean
        }[]
      }
      consume_email_login_challenge: {
        Args: { p_hash: string; p_id: string; p_nonce_hash: string }
        Returns: {
          exhausted: boolean
          ok: boolean
          user_id: string
        }[]
      }
      consume_passkey_challenge: {
        Args: { _id: string; _purpose: string }
        Returns: {
          challenge: string
          origin: string
          rp_id: string
          session_id: string
          user_id: string
        }[]
      }
      consume_sms_code: {
        Args: {
          _hash: string
          _id: string
          _max: number
          _purpose: string
          _session: string
          _user: string
        }
        Returns: string
      }
      consume_wa_login_challenge: {
        Args: { p_hash: string; p_id: string; p_nonce_hash: string }
        Returns: {
          attempts: number
          exhausted: boolean
          ok: boolean
        }[]
      }
      desk_aid_step: {
        Args: {
          _action: string
          _actor: string
          _answers: Json
          _census: string
          _covered: number
          _note: string
          _version: string
        }
        Returns: string
      }
      desk_census_status_counts: {
        Args: { _agent: string; _app: string; _region: string; _site: string }
        Returns: {
          n: number
          status: string
        }[]
      }
      document_storage_self_check: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      finalize_document_correction: {
        Args: {
          p_actor: string
          p_actor_name: string
          p_applied: number[]
          p_docs: Json
          p_key: string
          p_precheck: string
          p_skipped: number[]
        }
        Returns: Json
      }
      finalize_sankofa_payment: {
        Args: {
          p_amount: number
          p_currency: string
          p_payload: Json
          p_status: string
          p_transaction: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_approved_partner: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_global_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_member: { Args: { _business: string }; Returns: boolean }
      next_invoice_number: {
        Args: { _business: string; _year: number }
        Returns: number
      }
      prepare_booking_payment: {
        Args: {
          p_kind: string
          p_target: string
          p_transaction: string
          p_user: string
        }
        Returns: Json
      }
      prepare_corporate_change_payment: {
        Args: { p_change: string; p_transaction: string; p_user: string }
        Returns: Json
      }
      prepare_ef_payment: {
        Args: { p_case: string; p_transaction: string; p_user: string }
        Returns: Json
      }
      prepare_quote_payment: {
        Args: { p_quote: string; p_transaction: string; p_user: string }
        Returns: Json
      }
      prepare_sankofa_payment:
        | {
            Args: { p_product: string; p_transaction: string; p_user: string }
            Returns: Json
          }
        | {
            Args: {
              p_business: string
              p_product: string
              p_transaction: string
              p_user: string
            }
            Returns: Json
          }
      prepare_subscription_upgrade: {
        Args: {
          p_amount: number
          p_business: string
          p_transaction: string
          p_user: string
        }
        Returns: Json
      }
      queue_search_text: { Args: { v: string }; Returns: string }
      record_ai_entitlement: {
        Args: {
          _business_id: string
          _category: string
          _feature: string
          _policy_version: string
          _quota: number
          _request_id: string
          _units: number
          _user_id: string
          _wallet_key: string
          _wallet_kind: string
        }
        Returns: Json
      }
      record_ai_entitlement_v2: {
        Args: {
          _business_id: string
          _category: string
          _feature: string
          _measure: string
          _policy_version: string
          _quota: number
          _request_id: string
          _unit: string
          _units: number
          _user_id: string
          _wallet_key: string
          _wallet_kind: string
        }
        Returns: Json
      }
      record_funnel_event: {
        Args: {
          _channel?: string
          _correlation_id: string
          _country?: string
          _event: string
          _intent?: string
          _is_test?: boolean
          _ruleset_version?: string
        }
        Returns: undefined
      }
      record_public_funnel_event: {
        Args: {
          _channel?: string
          _correlation_id: string
          _country?: string
          _event: string
          _intent?: string
          _is_test?: boolean
          _ruleset_version?: string
          _subject: string
        }
        Returns: boolean
      }
      reserve_ai_usage: {
        Args: { _feature: string; _limit: number; _subject: string }
        Returns: boolean
      }
      sankofa_review_queue: {
        Args: {
          p_country: string
          p_digits: string
          p_filter: string
          p_from: string
          p_global: boolean
          p_now: string
          p_page: number
          p_scope: string[]
          p_search: string
          p_supported: string[]
          p_term: string
          p_to: string
        }
        Returns: Json
      }
      second_step_ok: { Args: Record<PropertyKey, never>; Returns: boolean }
      security_self_check: { Args: Record<PropertyKey, never>; Returns: Json }
      self_census_demographic_totals: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "client"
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
      app_role: ["admin", "client"],
    },
  },
} as const
