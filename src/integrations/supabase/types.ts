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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      retraction_source_state: {
        Row: {
          content_length: number | null
          etag: string | null
          id: string
          last_modified: string | null
          source_url: string
          updated_at: string
        }
        Insert: {
          content_length?: number | null
          etag?: string | null
          id?: string
          last_modified?: string | null
          source_url: string
          updated_at?: string
        }
        Update: {
          content_length?: number | null
          etag?: string | null
          id?: string
          last_modified?: string | null
          source_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      retraction_sync_runs: {
        Row: {
          batch_number: number
          error_message: string | null
          failed_count: number
          finished_at: string | null
          id: string
          processed_count: number
          started_at: string
          status: string
          total_batches: number | null
        }
        Insert: {
          batch_number?: number
          error_message?: string | null
          failed_count?: number
          finished_at?: string | null
          id?: string
          processed_count?: number
          started_at?: string
          status?: string
          total_batches?: number | null
        }
        Update: {
          batch_number?: number
          error_message?: string | null
          failed_count?: number
          finished_at?: string | null
          id?: string
          processed_count?: number
          started_at?: string
          status?: string
          total_batches?: number | null
        }
        Relationships: []
      }
      retractions: {
        Row: {
          article_type: string | null
          author: string | null
          author_search_terms: string[] | null
          country: string | null
          created_at: string
          id: string
          institution: string | null
          journal: string | null
          notes: string | null
          original_paper_date: string | null
          original_paper_doi: string | null
          original_paper_pubmed_id: string | null
          paywalled: boolean | null
          publisher: string | null
          reason: string | null
          record_id: string | null
          retraction_date: string | null
          retraction_doi: string | null
          retraction_nature: string | null
          retraction_pubmed_id: string | null
          subject: string | null
          title: string | null
          urls: string | null
        }
        Insert: {
          article_type?: string | null
          author?: string | null
          author_search_terms?: string[] | null
          country?: string | null
          created_at?: string
          id?: string
          institution?: string | null
          journal?: string | null
          notes?: string | null
          original_paper_date?: string | null
          original_paper_doi?: string | null
          original_paper_pubmed_id?: string | null
          paywalled?: boolean | null
          publisher?: string | null
          reason?: string | null
          record_id?: string | null
          retraction_date?: string | null
          retraction_doi?: string | null
          retraction_nature?: string | null
          retraction_pubmed_id?: string | null
          subject?: string | null
          title?: string | null
          urls?: string | null
        }
        Update: {
          article_type?: string | null
          author?: string | null
          author_search_terms?: string[] | null
          country?: string | null
          created_at?: string
          id?: string
          institution?: string | null
          journal?: string | null
          notes?: string | null
          original_paper_date?: string | null
          original_paper_doi?: string | null
          original_paper_pubmed_id?: string | null
          paywalled?: boolean | null
          publisher?: string | null
          reason?: string | null
          record_id?: string | null
          retraction_date?: string | null
          retraction_doi?: string | null
          retraction_nature?: string | null
          retraction_pubmed_id?: string | null
          subject?: string | null
          title?: string | null
          urls?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      truncate_retractions: { Args: never; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
