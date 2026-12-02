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
      acceptance_criteria: {
        Row: {
          created_at: string
          created_by: string | null
          criteria_version: string
          deleted_at: string | null
          id: string
          is_active: boolean
          lower_limit: number | null
          match_by: string
          nominal_value: number | null
          organization_id: string
          parameter: string
          profile_id: string
          reference_source: string | null
          tolerance_type: string | null
          unit: string | null
          updated_at: string
          updated_by: string | null
          upper_limit: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          criteria_version?: string
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          lower_limit?: number | null
          match_by?: string
          nominal_value?: number | null
          organization_id: string
          parameter: string
          profile_id: string
          reference_source?: string | null
          tolerance_type?: string | null
          unit?: string | null
          updated_at?: string
          updated_by?: string | null
          upper_limit?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          criteria_version?: string
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          lower_limit?: number | null
          match_by?: string
          nominal_value?: number | null
          organization_id?: string
          parameter?: string
          profile_id?: string
          reference_source?: string | null
          tolerance_type?: string | null
          unit?: string | null
          updated_at?: string
          updated_by?: string | null
          upper_limit?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "acceptance_criteria_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acceptance_criteria_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "calibration_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          new_value: Json | null
          organization_id: string | null
          previous_value: Json | null
          reason: string | null
          record_id: string | null
          table_name: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          new_value?: Json | null
          organization_id?: string | null
          previous_value?: Json | null
          reason?: string | null
          record_id?: string | null
          table_name?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          new_value?: Json | null
          organization_id?: string | null
          previous_value?: Json | null
          reason?: string | null
          record_id?: string | null
          table_name?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      calibration_attachments: {
        Row: {
          created_at: string
          created_by: string | null
          file_name: string
          id: string
          mime_type: string | null
          organization_id: string
          record_id: string | null
          size_bytes: number | null
          storage_path: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_name: string
          id?: string
          mime_type?: string | null
          organization_id: string
          record_id?: string | null
          size_bytes?: number | null
          storage_path: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_name?: string
          id?: string
          mime_type?: string | null
          organization_id?: string
          record_id?: string | null
          size_bytes?: number | null
          storage_path?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calibration_attachments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_attachments_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "calibration_records"
            referencedColumns: ["id"]
          },
        ]
      }
      calibration_interpretations: {
        Row: {
          ai_model: string | null
          classification: Json | null
          created_at: string
          created_by: string | null
          error_message: string | null
          id: string
          organization_id: string
          prompt_version: string | null
          raw_output: Json | null
          record_id: string
          status: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ai_model?: string | null
          classification?: Json | null
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          id?: string
          organization_id: string
          prompt_version?: string | null
          raw_output?: Json | null
          record_id: string
          status?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ai_model?: string | null
          classification?: Json | null
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          id?: string
          organization_id?: string
          prompt_version?: string | null
          raw_output?: Json | null
          record_id?: string
          status?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calibration_interpretations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_interpretations_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "calibration_records"
            referencedColumns: ["id"]
          },
        ]
      }
      calibration_measurements: {
        Row: {
          calculated_error: number | null
          correction: number | null
          coverage_factor: number | null
          created_at: string
          created_by: string | null
          error: number | null
          error_unit: string | null
          id: string
          indication_value: number | null
          measured_value: number | null
          nominal_value: number | null
          organization_id: string
          parameter: string | null
          point_index: number
          point_result: Database["public"]["Enums"]["calibration_result"]
          record_id: string
          reference_value: number | null
          reported_result: string | null
          source: string
          tolerance: string | null
          uncertainty: number | null
          uncertainty_source: string | null
          uncertainty_unit: string | null
          unit: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          calculated_error?: number | null
          correction?: number | null
          coverage_factor?: number | null
          created_at?: string
          created_by?: string | null
          error?: number | null
          error_unit?: string | null
          id?: string
          indication_value?: number | null
          measured_value?: number | null
          nominal_value?: number | null
          organization_id: string
          parameter?: string | null
          point_index?: number
          point_result?: Database["public"]["Enums"]["calibration_result"]
          record_id: string
          reference_value?: number | null
          reported_result?: string | null
          source?: string
          tolerance?: string | null
          uncertainty?: number | null
          uncertainty_source?: string | null
          uncertainty_unit?: string | null
          unit?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          calculated_error?: number | null
          correction?: number | null
          coverage_factor?: number | null
          created_at?: string
          created_by?: string | null
          error?: number | null
          error_unit?: string | null
          id?: string
          indication_value?: number | null
          measured_value?: number | null
          nominal_value?: number | null
          organization_id?: string
          parameter?: string | null
          point_index?: number
          point_result?: Database["public"]["Enums"]["calibration_result"]
          record_id?: string
          reference_value?: number | null
          reported_result?: string | null
          source?: string
          tolerance?: string | null
          uncertainty?: number | null
          uncertainty_source?: string | null
          uncertainty_unit?: string | null
          unit?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calibration_measurements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_measurements_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "calibration_records"
            referencedColumns: ["id"]
          },
        ]
      }
      calibration_profiles: {
        Row: {
          approved_by_name: string | null
          calculation_formula: string | null
          calculation_version: string
          created_at: string
          created_by: string | null
          decision_rule: string | null
          decision_rule_code: string | null
          deleted_at: string | null
          effective_date: string | null
          id: string
          name: string
          organization_id: string
          parameter: string | null
          previous_version_id: string | null
          status: Database["public"]["Enums"]["profile_status"]
          type_id: string | null
          uncertainty_requirements: string | null
          unit: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_by_name?: string | null
          calculation_formula?: string | null
          calculation_version?: string
          created_at?: string
          created_by?: string | null
          decision_rule?: string | null
          decision_rule_code?: string | null
          deleted_at?: string | null
          effective_date?: string | null
          id?: string
          name: string
          organization_id: string
          parameter?: string | null
          previous_version_id?: string | null
          status?: Database["public"]["Enums"]["profile_status"]
          type_id?: string | null
          uncertainty_requirements?: string | null
          unit?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          approved_by_name?: string | null
          calculation_formula?: string | null
          calculation_version?: string
          created_at?: string
          created_by?: string | null
          decision_rule?: string | null
          decision_rule_code?: string | null
          deleted_at?: string | null
          effective_date?: string | null
          id?: string
          name?: string
          organization_id?: string
          parameter?: string | null
          previous_version_id?: string | null
          status?: Database["public"]["Enums"]["profile_status"]
          type_id?: string | null
          uncertainty_requirements?: string | null
          unit?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calibration_profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_profiles_previous_version_id_fkey"
            columns: ["previous_version_id"]
            isOneToOne: false
            referencedRelation: "calibration_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_profiles_type_id_fkey"
            columns: ["type_id"]
            isOneToOne: false
            referencedRelation: "equipment_types"
            referencedColumns: ["id"]
          },
        ]
      }
      calibration_records: {
        Row: {
          ai_model: string | null
          ai_prompt_version: string | null
          calculated_data: Json | null
          calibration_date: string | null
          calibration_location: string | null
          calibration_provider: string | null
          certificate_number: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          confirmed_data: Json | null
          corrected_data: Json | null
          created_at: string
          created_by: string | null
          criteria_snapshot: Json | null
          decision_rule_snapshot: string | null
          deleted_at: string | null
          engine_version: string | null
          equipment_id: string | null
          extracted_data: Json | null
          id: string
          next_due_date: string | null
          organization_id: string
          profile_id: string | null
          report_date: string | null
          result: Database["public"]["Enums"]["calibration_result"]
          revision_number: number
          revision_of: string | null
          updated_at: string
          updated_by: string | null
          workflow_status: Database["public"]["Enums"]["workflow_status"]
        }
        ComputedFields: never
        Insert: {
          ai_model?: string | null
          ai_prompt_version?: string | null
          calculated_data?: Json | null
          calibration_date?: string | null
          calibration_location?: string | null
          calibration_provider?: string | null
          certificate_number?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          confirmed_data?: Json | null
          corrected_data?: Json | null
          created_at?: string
          created_by?: string | null
          criteria_snapshot?: Json | null
          decision_rule_snapshot?: string | null
          deleted_at?: string | null
          engine_version?: string | null
          equipment_id?: string | null
          extracted_data?: Json | null
          id?: string
          next_due_date?: string | null
          organization_id: string
          profile_id?: string | null
          report_date?: string | null
          result?: Database["public"]["Enums"]["calibration_result"]
          revision_number?: number
          revision_of?: string | null
          updated_at?: string
          updated_by?: string | null
          workflow_status?: Database["public"]["Enums"]["workflow_status"]
        }
        Update: {
          ai_model?: string | null
          ai_prompt_version?: string | null
          calculated_data?: Json | null
          calibration_date?: string | null
          calibration_location?: string | null
          calibration_provider?: string | null
          certificate_number?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          confirmed_data?: Json | null
          corrected_data?: Json | null
          created_at?: string
          created_by?: string | null
          criteria_snapshot?: Json | null
          decision_rule_snapshot?: string | null
          deleted_at?: string | null
          engine_version?: string | null
          equipment_id?: string | null
          extracted_data?: Json | null
          id?: string
          next_due_date?: string | null
          organization_id?: string
          profile_id?: string | null
          report_date?: string | null
          result?: Database["public"]["Enums"]["calibration_result"]
          revision_number?: number
          revision_of?: string | null
          updated_at?: string
          updated_by?: string | null
          workflow_status?: Database["public"]["Enums"]["workflow_status"]
        }
        Relationships: [
          {
            foreignKeyName: "calibration_records_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_records_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "calibration_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_records_revision_of_fkey"
            columns: ["revision_of"]
            isOneToOne: false
            referencedRelation: "calibration_records"
            referencedColumns: ["id"]
          },
        ]
      }
      calibration_reviews: {
        Row: {
          action: string
          comment: string | null
          created_at: string
          created_by: string | null
          data_snapshot: Json | null
          id: string
          organization_id: string
          record_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          comment?: string | null
          created_at?: string
          created_by?: string | null
          data_snapshot?: Json | null
          id?: string
          organization_id: string
          record_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          action?: string
          comment?: string | null
          created_at?: string
          created_by?: string | null
          data_snapshot?: Json | null
          id?: string
          organization_id?: string
          record_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calibration_reviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_reviews_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "calibration_records"
            referencedColumns: ["id"]
          },
        ]
      }
      calibration_revisions: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          new_record_id: string
          organization_id: string
          original_record_id: string
          reason: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          new_record_id: string
          organization_id: string
          original_record_id: string
          reason: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          new_record_id?: string
          organization_id?: string
          original_record_id?: string
          reason?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calibration_revisions_new_record_id_fkey"
            columns: ["new_record_id"]
            isOneToOne: false
            referencedRelation: "calibration_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_revisions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_revisions_original_record_id_fkey"
            columns: ["original_record_id"]
            isOneToOne: false
            referencedRelation: "calibration_records"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment: {
        Row: {
          asset_number: string | null
          brand: string | null
          calibration_interval_months: number | null
          category_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          department: string | null
          equipment_code: string
          id: string
          installation_date: string | null
          last_calibration_date: string | null
          location: string | null
          measurement_range: string | null
          model: string | null
          name: string
          next_calibration_due: string | null
          organization_id: string
          purchase_date: string | null
          remarks: string | null
          resolution: string | null
          responsible_person: string | null
          schedule_deleted_at: string | null
          schedule_due_override: string | null
          serial_number: string | null
          status: Database["public"]["Enums"]["equipment_status"]
          type_id: string | null
          unit: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          asset_number?: string | null
          brand?: string | null
          calibration_interval_months?: number | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department?: string | null
          equipment_code: string
          id?: string
          installation_date?: string | null
          last_calibration_date?: string | null
          location?: string | null
          measurement_range?: string | null
          model?: string | null
          name: string
          next_calibration_due?: string | null
          organization_id: string
          purchase_date?: string | null
          remarks?: string | null
          resolution?: string | null
          responsible_person?: string | null
          schedule_deleted_at?: string | null
          schedule_due_override?: string | null
          serial_number?: string | null
          status?: Database["public"]["Enums"]["equipment_status"]
          type_id?: string | null
          unit?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          asset_number?: string | null
          brand?: string | null
          calibration_interval_months?: number | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department?: string | null
          equipment_code?: string
          id?: string
          installation_date?: string | null
          last_calibration_date?: string | null
          location?: string | null
          measurement_range?: string | null
          model?: string | null
          name?: string
          next_calibration_due?: string | null
          organization_id?: string
          purchase_date?: string | null
          remarks?: string | null
          resolution?: string | null
          responsible_person?: string | null
          schedule_deleted_at?: string | null
          schedule_due_override?: string | null
          serial_number?: string | null
          status?: Database["public"]["Enums"]["equipment_status"]
          type_id?: string | null
          unit?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipment_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "equipment_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_type_id_fkey"
            columns: ["type_id"]
            isOneToOne: false
            referencedRelation: "equipment_types"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_categories: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          is_active: boolean
          name_en: string
          name_th: string
          organization_id: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          name_en: string
          name_th: string
          organization_id: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          name_en?: string
          name_th?: string
          organization_id?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipment_categories_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_types: {
        Row: {
          category_id: string
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          is_active: boolean
          name_en: string
          name_th: string | null
          organization_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category_id: string
          code: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          name_en: string
          name_th?: string | null
          organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category_id?: string
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          name_en?: string
          name_th?: string | null
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipment_types_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "equipment_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_types_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      import_batches: {
        Row: {
          created_at: string
          created_by: string | null
          error_rows: number | null
          file_name: string | null
          id: string
          organization_id: string
          status: string
          success_rows: number | null
          total_rows: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          error_rows?: number | null
          file_name?: string | null
          id?: string
          organization_id: string
          status?: string
          success_rows?: number | null
          total_rows?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error_rows?: number | null
          file_name?: string | null
          id?: string
          organization_id?: string
          status?: string
          success_rows?: number | null
          total_rows?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_batches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      import_rows: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          data: Json | null
          error: string | null
          id: string
          organization_id: string
          row_number: number | null
          status: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          data?: Json | null
          error?: string | null
          id?: string
          organization_id: string
          row_number?: number | null
          status?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          data?: Json | null
          error?: string | null
          id?: string
          organization_id?: string
          row_number?: number | null
          status?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_rows_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_rows_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_records: {
        Row: {
          attachment_path: string | null
          cost: number | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          equipment_id: string
          id: string
          maintenance_date: string
          maintenance_type: string
          next_maintenance_date: string | null
          organization_id: string
          provider: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          attachment_path?: string | null
          cost?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          equipment_id: string
          id?: string
          maintenance_date: string
          maintenance_type: string
          next_maintenance_date?: string | null
          organization_id: string
          provider?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          attachment_path?: string | null
          cost?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          equipment_id?: string
          id?: string
          maintenance_date?: string
          maintenance_type?: string
          next_maintenance_date?: string | null
          organization_id?: string
          provider?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_records_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_schedules: {
        Row: {
          created_at: string
          created_by: string | null
          equipment_id: string
          id: string
          interval_months: number | null
          is_active: boolean
          maintenance_type: string
          next_date: string | null
          organization_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          equipment_id: string
          id?: string
          interval_months?: number | null
          is_active?: boolean
          maintenance_type: string
          next_date?: string | null
          organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          equipment_id?: string
          id?: string
          interval_months?: number | null
          is_active?: boolean
          maintenance_type?: string
          next_date?: string | null
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_schedules_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_schedules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          created_by: string | null
          equipment_id: string | null
          id: string
          kind: string
          organization_id: string
          read_at: string | null
          record_id: string | null
          title: string
          updated_at: string
          updated_by: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          equipment_id?: string | null
          id?: string
          kind: string
          organization_id: string
          read_at?: string | null
          record_id?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          equipment_id?: string | null
          id?: string
          kind?: string
          organization_id?: string
          read_at?: string | null
          record_id?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "calibration_records"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          code: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          department: string | null
          email: string | null
          full_name: string | null
          id: string
          is_active: boolean
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          is_active?: boolean
          organization_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          is_active?: boolean
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          key: string
          organization_id: string
          updated_at: string
          updated_by: string | null
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          key: string
          organization_id: string
          updated_at?: string
          updated_by?: string | null
          value?: Json | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          key?: string
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "system_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_calibration_profile: {
        Args: { _profile_id: string }
        Returns: undefined
      }
      add_lab_criterion: {
        Args: { _profile_id: string; _reason: string; _values: Json }
        Returns: string
      }
      apply_engine_result: {
        Args: {
          _actor: string
          _calc: Json
          _criteria: Json
          _engine_version: string
          _points: Json
          _profile_id: string
          _record_id: string
          _result: Database["public"]["Enums"]["calibration_result"]
          _rule: string
        }
        Returns: undefined
      }
      confirm_calibration: {
        Args: { _comment: string; _record_id: string }
        Returns: undefined
      }
      copy_lab_profile: {
        Args: { _profile_id: string; _reason: string; _version: string }
        Returns: string
      }
      create_calibration_revision: {
        Args: { _reason: string; _record_id: string }
        Returns: string
      }
      current_org: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_org_admin: { Args: { _org: string }; Returns: boolean }
      manage_lab_data: {
        Args: {
          _action: string
          _entity: string
          _id: string
          _patch: Json
          _reason: string
        }
        Returns: string
      }
      save_lab_corrections: {
        Args: {
          _calibration_date: string
          _certificate: Json
          _equipment_id: string
          _measurements: Json
          _reason: string
          _record_id: string
          _report_date: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "viewer"
      calibration_result:
        | "pass"
        | "fail"
        | "indeterminate"
        | "not_evaluated"
        | "missing_uncertainty"
      equipment_status:
        | "active"
        | "inactive"
        | "under_maintenance"
        | "out_of_service"
        | "retired"
      profile_status: "not_configured" | "draft" | "active" | "retired"
      workflow_status:
        | "draft"
        | "uploaded"
        | "processing"
        | "extraction_completed"
        | "extraction_failed"
        | "pending_review"
        | "revision_required"
        | "re_analysis"
        | "confirmed"
        | "rejected"
        | "superseded"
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
      app_role: ["admin", "viewer"],
      calibration_result: [
        "pass",
        "fail",
        "indeterminate",
        "not_evaluated",
        "missing_uncertainty",
      ],
      equipment_status: [
        "active",
        "inactive",
        "under_maintenance",
        "out_of_service",
        "retired",
      ],
      profile_status: ["not_configured", "draft", "active", "retired"],
      workflow_status: [
        "draft",
        "uploaded",
        "processing",
        "extraction_completed",
        "extraction_failed",
        "pending_review",
        "revision_required",
        "re_analysis",
        "confirmed",
        "rejected",
        "superseded",
      ],
    },
  },
} as const
