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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      music_taste: {
        Row: { user_id: string; genres: string[]; artists: string[]; visible: boolean; updated_at: string }
        Insert: { user_id?: string; genres?: string[]; artists?: string[]; visible?: boolean }
        Update: { user_id?: string; genres?: string[]; artists?: string[]; visible?: boolean }
        Relationships: []
      }
      music_queue: {
        Row: { id: string; room: string; added_by: string; kind: string; ref: string; title: string; approved: boolean; created_at: string }
        Insert: { room: string; kind: string; ref: string; title: string }
        Update: { approved?: boolean }
        Relationships: []
      }
      music_votes: {
        Row: { track_id: string; user_id: string }
        Insert: { track_id: string }
        Update: { track_id?: string }
        Relationships: []
      }
      study_circles: {
        Row: { id: string; owner_id: string; name: string; next_at: string | null; created_at: string }
        Insert: { name: string }
        Update: { next_at?: string | null }
        Relationships: []
      }
      study_circle_members: {
        Row: { circle_id: string; user_id: string; approved: boolean }
        Insert: { circle_id: string }
        Update: { approved?: boolean }
        Relationships: []
      }
      ambient_rooms: {
        Row: { id: string; owner_id: string; name: string; description: string; category: string; kind: string; visibility: string; voice_enabled: boolean; text_enabled: boolean; closed: boolean; expires_at: string | null; created_at: string }
        Insert: never
        Update: { closed?: boolean }
        Relationships: []
      }
      ambient_room_codes: {
        Row: { room_id: string; code: string }
        Insert: never
        Update: { code?: string }
        Relationships: []
      }
      ambient_messages: {
        Row: { id: string; room: string; user_id: string; content: string; created_at: string }
        Insert: { room: string; content: string }
        Update: { content?: string }
        Relationships: []
      }
      user_blocks: {
        Row: { blocker_id: string; blocked_id: string; created_at: string }
        Insert: { blocker_id?: string; blocked_id: string }
        Update: { blocker_id?: string; blocked_id: string }
        Relationships: []
      }
      user_reports: {
        Row: { id: string; reporter_id: string; reported_id: string; reason: string; created_at: string }
        Insert: { reporter_id?: string; reported_id: string; reason: string }
        Update: { reporter_id?: string; reported_id: string; reason: string }
        Relationships: []
      }
      channel_floor: {
        Row: {
          acquired_at: string | null
          channel_id: string
          current_speaker_id: string | null
          expires_at: string | null
          speaker_name: string | null
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string | null
          channel_id: string
          current_speaker_id?: string | null
          expires_at?: string | null
          speaker_name?: string | null
        }
        Update: {
          acquired_at?: string | null
          channel_id?: string
          current_speaker_id?: string | null
          expires_at?: string | null
          speaker_name?: string | null
        }
        Relationships: []
      }
      channel_members: {
        Row: {
          channel_id: string
          id: string
          is_banned: boolean
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          id?: string
          is_banned?: boolean
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          channel_id?: string
          id?: string
          is_banned?: boolean
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_members_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      channels: {
        Row: {
          duo_mode: string | null
          is_duo: boolean
          created_at: string
          created_by: string
          description: string | null
          frequency_code: string | null
          id: string
          is_private: boolean
          language: string
          max_members: number
          member_count: number
          name: string
          topic_tag: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          duo_mode?: string | null
          is_duo?: boolean
          created_at?: string
          created_by: string
          description?: string | null
          frequency_code?: string | null
          id?: string
          is_private?: boolean
          language?: string
          max_members?: number
          member_count?: number
          name: string
          topic_tag?: string | null
          updated_at?: string
        }
        Update: {
          duo_mode?: string | null
          is_duo?: boolean
          created_at?: string
          created_by?: string
          description?: string | null
          frequency_code?: string | null
          id?: string
          is_private?: boolean
          language?: string
          max_members?: number
          member_count?: number
          name?: string
          topic_tag?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channels_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          responded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          created_at: string
          created_by: string | null
          dm_key: string | null
          id: string
          last_message_at: string | null
          last_message_sender: string | null
          last_message_text: string | null
          members_changed_at: string
          name: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          dm_key?: string | null
          id?: string
          last_message_at?: string | null
          last_message_sender?: string | null
          last_message_text?: string | null
          members_changed_at?: string
          name?: string | null
          type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          dm_key?: string | null
          id?: string
          last_message_at?: string | null
          last_message_sender?: string | null
          last_message_text?: string | null
          members_changed_at?: string
          name?: string | null
          type?: string
        }
        Relationships: []
      }
      conversation_members: {
        Row: {
          conversation_id: string
          joined_at: string
          last_read_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          joined_at?: string
          last_read_at?: string
          role?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          joined_at?: string
          last_read_at?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          topic: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          topic: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          topic?: string
          user_id?: string | null
        }
        Relationships: []
      }
      duo_queue: {
        Row: {
          mode: string
          interest_tags: string[]
          matched_channel_id: string | null
          queued_at: string
          shared_tags: string[] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          mode?: string
          interest_tags: string[]
          matched_channel_id?: string | null
          queued_at?: string
          shared_tags?: string[] | null
          user_id: string
        }
        Update: {
          mode?: string
          interest_tags?: string[]
          matched_channel_id?: string | null
          queued_at?: string
          shared_tags?: string[] | null
          user_id?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          channel_id: string
          content: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          content: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          channel_id?: string
          content?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          interest_tags: string[]
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          is_verified: boolean
          last_active_at: string
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          interest_tags?: string[]
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          is_verified?: boolean
          last_active_at?: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          interest_tags?: string[]
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          is_verified?: boolean
          last_active_at?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_ambient_room: { Args: { _name: string; _description: string; _category: string; _kind: string; _visibility: string; _voice: boolean; _text: boolean }; Returns: Database["public"]["Tables"]["ambient_rooms"]["Row"] }
      join_ambient_room: { Args: { _code: string }; Returns: Database["public"]["Tables"]["ambient_rooms"]["Row"] }
      blocked_ids: { Args: never; Returns: string[] }
      send_friend_request: { Args: { _to: string }; Returns: string }
      respond_friend_request: { Args: { _requester: string; _accept: boolean }; Returns: string }
      cancel_friend_request: { Args: { _to: string }; Returns: boolean }
      remove_friend: { Args: { _user: string }; Returns: boolean }
      start_dm: { Args: { _friend: string }; Returns: string }
      create_group: { Args: { _name: string; _members: string[] }; Returns: string }
      add_group_members: { Args: { _cid: string; _members: string[] }; Returns: number }
      remove_group_member: { Args: { _cid: string; _user: string }; Returns: boolean }
      leave_conversation: { Args: { _cid: string }; Returns: string }
      rename_group: { Args: { _cid: string; _name: string }; Returns: boolean }
      mark_conversation_read: { Args: { _cid: string }; Returns: undefined }
      my_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          last_message_at: string | null
          last_message_sender: string | null
          last_message_text: string | null
          member_count: number
          members_changed_at: string
          my_role: string
          name: string | null
          other_user_id: string | null
          type: string
          unread_count: number
        }[]
      }
      generate_frequency_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      is_username_available: { Args: { _username: string }; Returns: boolean }
      join_channel_by_code: { Args: { _code: string }; Returns: Json }
      list_public_channels: {
        Args: { _limit?: number }
        Returns: {
          created_at: string
          description: string | null
          frequency_code: string | null
          id: string
          language: string
          max_members: number
          live_count: number
          member_count: number
          name: string
          topic_tag: string | null
        }[]
      }
      touch_channel: { Args: { _cid: string }; Returns: string }
      sweep_channels: { Args: Record<PropertyKey, never>; Returns: undefined }
      leave_channel_room: { Args: { _cid: string }; Returns: undefined }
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
    Enums: {},
  },
} as const
