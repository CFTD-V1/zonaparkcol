export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      demo_requests: {
        Row: {
          city: string;
          created_at: string;
          id: string;
          message: string | null;
          name: string;
          parking_name: string;
          sede_count: number;
          status: Database["public"]["Enums"]["demo_request_status"];
          updated_at: string;
          whatsapp: string;
        };
        ComputedFields: never;
        Insert: {
          city?: string;
          created_at?: string;
          id?: string;
          message?: string | null;
          name: string;
          parking_name: string;
          sede_count?: number;
          status?: Database["public"]["Enums"]["demo_request_status"];
          updated_at?: string;
          whatsapp: string;
        };
        Update: {
          city?: string;
          created_at?: string;
          id?: string;
          message?: string | null;
          name?: string;
          parking_name?: string;
          sede_count?: number;
          status?: Database["public"]["Enums"]["demo_request_status"];
          updated_at?: string;
          whatsapp?: string;
        };
        Relationships: [];
      };
      memberships: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["member_role"];
          sede_id: string | null;
          tenant_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["member_role"];
          sede_id?: string | null;
          tenant_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["member_role"];
          sede_id?: string | null;
          tenant_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memberships_sede_tenant_fkey";
            columns: ["sede_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "sedes";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "memberships_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      mensualidades: {
        Row: {
          activa: boolean;
          created_at: string;
          id: string;
          placa: string;
          sede_id: string;
          tenant_id: string;
          titular: string | null;
          updated_at: string;
          vigente_desde: string;
          vigente_hasta: string;
        };
        ComputedFields: never;
        Insert: {
          activa?: boolean;
          created_at?: string;
          id?: string;
          placa: string;
          sede_id: string;
          tenant_id: string;
          titular?: string | null;
          updated_at?: string;
          vigente_desde: string;
          vigente_hasta: string;
        };
        Update: {
          activa?: boolean;
          created_at?: string;
          id?: string;
          placa?: string;
          sede_id?: string;
          tenant_id?: string;
          titular?: string | null;
          updated_at?: string;
          vigente_desde?: string;
          vigente_hasta?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mensualidades_sede_tenant_fkey";
            columns: ["sede_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "sedes";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "mensualidades_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      pagos: {
        Row: {
          cambio_cop: number | null;
          client_operation_id: string;
          created_at: string;
          created_by: string;
          id: string;
          metodo: Database["public"]["Enums"]["metodo_pago"];
          monto_cop: number;
          recibido_cop: number | null;
          referencia: string | null;
          sede_id: string;
          tenant_id: string;
          ticket_id: string | null;
          tipo_movimiento: Database["public"]["Enums"]["tipo_movimiento_caja"];
          turno_id: string;
        };
        ComputedFields: never;
        Insert: {
          cambio_cop?: number | null;
          client_operation_id: string;
          created_at?: string;
          created_by: string;
          id?: string;
          metodo: Database["public"]["Enums"]["metodo_pago"];
          monto_cop: number;
          recibido_cop?: number | null;
          referencia?: string | null;
          sede_id: string;
          tenant_id: string;
          ticket_id?: string | null;
          tipo_movimiento?: Database["public"]["Enums"]["tipo_movimiento_caja"];
          turno_id: string;
        };
        Update: {
          cambio_cop?: number | null;
          client_operation_id?: string;
          created_at?: string;
          created_by?: string;
          id?: string;
          metodo?: Database["public"]["Enums"]["metodo_pago"];
          monto_cop?: number;
          recibido_cop?: number | null;
          referencia?: string | null;
          sede_id?: string;
          tenant_id?: string;
          ticket_id?: string | null;
          tipo_movimiento?: Database["public"]["Enums"]["tipo_movimiento_caja"];
          turno_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pagos_sede_tenant_fkey";
            columns: ["sede_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "sedes";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "pagos_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pagos_ticket_sede_fkey";
            columns: ["ticket_id", "sede_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id", "sede_id"];
          },
          {
            foreignKeyName: "pagos_turno_sede_fkey";
            columns: ["turno_id", "sede_id"];
            isOneToOne: false;
            referencedRelation: "turnos";
            referencedColumns: ["id", "sede_id"];
          },
        ];
      };
      platform_admins: {
        Row: {
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string | null;
          full_name: string;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          full_name?: string;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          full_name?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      sedes: {
        Row: {
          active: boolean;
          address: string;
          capacidad_total: number | null;
          city: string;
          created_at: string;
          department: string;
          id: string;
          name: string;
          permite_sobrecupo: boolean;
          tenant_id: string;
          timezone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          address: string;
          capacidad_total?: number | null;
          city?: string;
          created_at?: string;
          department?: string;
          id?: string;
          name: string;
          permite_sobrecupo?: boolean;
          tenant_id: string;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          address?: string;
          capacidad_total?: number | null;
          city?: string;
          created_at?: string;
          department?: string;
          id?: string;
          name?: string;
          permite_sobrecupo?: boolean;
          tenant_id?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sedes_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tarifas: {
        Row: {
          activa: boolean;
          created_at: string;
          id: string;
          minutos_gracia: number;
          minutos_primer_tramo: number;
          minutos_tramo_siguiente: number;
          nombre: string;
          precio_primer_tramo_cop: number;
          precio_tramo_siguiente_cop: number;
          sede_id: string;
          tenant_id: string;
          tipo_vehiculo_id: string;
          updated_at: string;
          vigente_desde: string;
          vigente_hasta: string | null;
        };
        ComputedFields: never;
        Insert: {
          activa?: boolean;
          created_at?: string;
          id?: string;
          minutos_gracia?: number;
          minutos_primer_tramo: number;
          minutos_tramo_siguiente: number;
          nombre: string;
          precio_primer_tramo_cop: number;
          precio_tramo_siguiente_cop: number;
          sede_id: string;
          tenant_id: string;
          tipo_vehiculo_id: string;
          updated_at?: string;
          vigente_desde?: string;
          vigente_hasta?: string | null;
        };
        Update: {
          activa?: boolean;
          created_at?: string;
          id?: string;
          minutos_gracia?: number;
          minutos_primer_tramo?: number;
          minutos_tramo_siguiente?: number;
          nombre?: string;
          precio_primer_tramo_cop?: number;
          precio_tramo_siguiente_cop?: number;
          sede_id?: string;
          tenant_id?: string;
          tipo_vehiculo_id?: string;
          updated_at?: string;
          vigente_desde?: string;
          vigente_hasta?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tarifas_sede_tenant_fkey";
            columns: ["sede_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "sedes";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "tarifas_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tarifas_tipo_sede_fkey";
            columns: ["tipo_vehiculo_id", "sede_id"];
            isOneToOne: false;
            referencedRelation: "tipos_vehiculo";
            referencedColumns: ["id", "sede_id"];
          },
        ];
      };
      tenants: {
        Row: {
          contact_email: string | null;
          contact_name: string | null;
          contact_phone: string | null;
          created_at: string;
          id: string;
          legal_name: string | null;
          name: string;
          status: Database["public"]["Enums"]["tenant_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          contact_email?: string | null;
          contact_name?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          id?: string;
          legal_name?: string | null;
          name: string;
          status?: Database["public"]["Enums"]["tenant_status"];
          updated_at?: string;
        };
        Update: {
          contact_email?: string | null;
          contact_name?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          id?: string;
          legal_name?: string | null;
          name?: string;
          status?: Database["public"]["Enums"]["tenant_status"];
          updated_at?: string;
        };
        Relationships: [];
      };
      tickets: {
        Row: {
          client_operation_id: string;
          created_at: string;
          created_by: string;
          duracion_minutos: number | null;
          entrada_at: string;
          es_mensualidad: boolean;
          estado: Database["public"]["Enums"]["estado_ticket"];
          id: string;
          motivo_excepcion: string | null;
          numero: number;
          placa: string;
          salida_at: string | null;
          sede_id: string;
          tarifa: NonNullable<Json>;
          tarifa_id: string;
          tenant_id: string;
          tipo_vehiculo_id: string;
          total_calculado_cop: number | null;
          total_cop: number | null;
          turno_entrada_id: string;
          turno_salida_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          client_operation_id: string;
          created_at?: string;
          created_by: string;
          duracion_minutos?: number | null;
          entrada_at: string;
          es_mensualidad?: boolean;
          estado?: Database["public"]["Enums"]["estado_ticket"];
          id?: string;
          motivo_excepcion?: string | null;
          numero?: number;
          placa: string;
          salida_at?: string | null;
          sede_id: string;
          tarifa: NonNullable<Json>;
          tarifa_id: string;
          tenant_id: string;
          tipo_vehiculo_id: string;
          total_calculado_cop?: number | null;
          total_cop?: number | null;
          turno_entrada_id: string;
          turno_salida_id?: string | null;
        };
        Update: {
          client_operation_id?: string;
          created_at?: string;
          created_by?: string;
          duracion_minutos?: number | null;
          entrada_at?: string;
          es_mensualidad?: boolean;
          estado?: Database["public"]["Enums"]["estado_ticket"];
          id?: string;
          motivo_excepcion?: string | null;
          numero?: number;
          placa?: string;
          salida_at?: string | null;
          sede_id?: string;
          tarifa?: NonNullable<Json>;
          tarifa_id?: string;
          tenant_id?: string;
          tipo_vehiculo_id?: string;
          total_calculado_cop?: number | null;
          total_cop?: number | null;
          turno_entrada_id?: string;
          turno_salida_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tickets_sede_tenant_fkey";
            columns: ["sede_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "sedes";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "tickets_tarifa_id_fkey";
            columns: ["tarifa_id"];
            isOneToOne: false;
            referencedRelation: "tarifas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tickets_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tickets_tipo_sede_fkey";
            columns: ["tipo_vehiculo_id", "sede_id"];
            isOneToOne: false;
            referencedRelation: "tipos_vehiculo";
            referencedColumns: ["id", "sede_id"];
          },
          {
            foreignKeyName: "tickets_turno_entrada_sede_fkey";
            columns: ["turno_entrada_id", "sede_id"];
            isOneToOne: false;
            referencedRelation: "turnos";
            referencedColumns: ["id", "sede_id"];
          },
          {
            foreignKeyName: "tickets_turno_salida_sede_fkey";
            columns: ["turno_salida_id", "sede_id"];
            isOneToOne: false;
            referencedRelation: "turnos";
            referencedColumns: ["id", "sede_id"];
          },
        ];
      };
      tipos_vehiculo: {
        Row: {
          activo: boolean;
          capacidad: number | null;
          codigo: string;
          created_at: string;
          id: string;
          nombre: string;
          orden: number;
          sede_id: string;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          activo?: boolean;
          capacidad?: number | null;
          codigo: string;
          created_at?: string;
          id?: string;
          nombre: string;
          orden?: number;
          sede_id: string;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          activo?: boolean;
          capacidad?: number | null;
          codigo?: string;
          created_at?: string;
          id?: string;
          nombre?: string;
          orden?: number;
          sede_id?: string;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tipos_vehiculo_sede_tenant_fkey";
            columns: ["sede_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "sedes";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "tipos_vehiculo_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      turno_conteos: {
        Row: {
          client_operation_id: string;
          contado_efectivo_cop: number;
          contado_otro_cop: number;
          contado_transferencia_cop: number;
          registrado_at: string;
          registrado_por: string;
          sede_id: string;
          tenant_id: string;
          turno_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_operation_id: string;
          contado_efectivo_cop: number;
          contado_otro_cop: number;
          contado_transferencia_cop: number;
          registrado_at?: string;
          registrado_por: string;
          sede_id: string;
          tenant_id: string;
          turno_id: string;
        };
        Update: {
          client_operation_id?: string;
          contado_efectivo_cop?: number;
          contado_otro_cop?: number;
          contado_transferencia_cop?: number;
          registrado_at?: string;
          registrado_por?: string;
          sede_id?: string;
          tenant_id?: string;
          turno_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "turno_conteos_sede_tenant_fkey";
            columns: ["sede_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "sedes";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "turno_conteos_turno_sede_fkey";
            columns: ["turno_id", "sede_id"];
            isOneToOne: false;
            referencedRelation: "turnos";
            referencedColumns: ["id", "sede_id"];
          },
        ];
      };
      turnos: {
        Row: {
          abierto_at: string;
          autorizo_tickets_abiertos: boolean;
          base_efectivo_cop: number;
          cajero_id: string;
          cerrado_at: string | null;
          cerrado_por: string | null;
          cierre_client_operation_id: string | null;
          client_operation_id: string;
          contado_efectivo_cop: number | null;
          contado_otro_cop: number | null;
          contado_transferencia_cop: number | null;
          diferencia_efectivo_cop: number | null;
          diferencia_otro_cop: number | null;
          diferencia_transferencia_cop: number | null;
          esperado_efectivo_cop: number | null;
          esperado_otro_cop: number | null;
          esperado_transferencia_cop: number | null;
          estado: Database["public"]["Enums"]["estado_turno"];
          id: string;
          motivo_autorizacion: string | null;
          observacion: string | null;
          sede_id: string;
          tenant_id: string;
          total_mensualidades: number | null;
          total_vehiculos: number | null;
          total_ventas_cop: number | null;
        };
        ComputedFields: never;
        Insert: {
          abierto_at?: string;
          autorizo_tickets_abiertos?: boolean;
          base_efectivo_cop: number;
          cajero_id: string;
          cerrado_at?: string | null;
          cerrado_por?: string | null;
          cierre_client_operation_id?: string | null;
          client_operation_id?: string;
          contado_efectivo_cop?: number | null;
          contado_otro_cop?: number | null;
          contado_transferencia_cop?: number | null;
          diferencia_efectivo_cop?: number | null;
          diferencia_otro_cop?: number | null;
          diferencia_transferencia_cop?: number | null;
          esperado_efectivo_cop?: number | null;
          esperado_otro_cop?: number | null;
          esperado_transferencia_cop?: number | null;
          estado?: Database["public"]["Enums"]["estado_turno"];
          id?: string;
          motivo_autorizacion?: string | null;
          observacion?: string | null;
          sede_id: string;
          tenant_id: string;
          total_mensualidades?: number | null;
          total_vehiculos?: number | null;
          total_ventas_cop?: number | null;
        };
        Update: {
          abierto_at?: string;
          autorizo_tickets_abiertos?: boolean;
          base_efectivo_cop?: number;
          cajero_id?: string;
          cerrado_at?: string | null;
          cerrado_por?: string | null;
          cierre_client_operation_id?: string | null;
          client_operation_id?: string;
          contado_efectivo_cop?: number | null;
          contado_otro_cop?: number | null;
          contado_transferencia_cop?: number | null;
          diferencia_efectivo_cop?: number | null;
          diferencia_otro_cop?: number | null;
          diferencia_transferencia_cop?: number | null;
          esperado_efectivo_cop?: number | null;
          esperado_otro_cop?: number | null;
          esperado_transferencia_cop?: number | null;
          estado?: Database["public"]["Enums"]["estado_turno"];
          id?: string;
          motivo_autorizacion?: string | null;
          observacion?: string | null;
          sede_id?: string;
          tenant_id?: string;
          total_mensualidades?: number | null;
          total_vehiculos?: number | null;
          total_ventas_cop?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "turnos_sede_tenant_fkey";
            columns: ["sede_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "sedes";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "turnos_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      abrir_turno: {
        Args: { p_base_efectivo_cop: number; p_client_operation_id?: string; p_sede_id: string };
        Returns: Json;
      };
      cerrar_turno: {
        Args: {
          p_autorizar_tickets_abiertos?: boolean;
          p_client_operation_id?: string;
          p_contado_efectivo_cop: number;
          p_contado_otro_cop?: number;
          p_contado_transferencia_cop?: number;
          p_motivo_autorizacion?: string;
          p_observacion?: string;
          p_turno_id: string;
        };
        Returns: Json;
      };
      cotizar_salida: { Args: { p_captured_at?: string; p_ticket_id: string }; Returns: Json };
      obtener_cupos_sede: { Args: { p_sede_id: string }; Returns: Json };
      obtener_estado_caja: { Args: { p_sede_id: string }; Returns: Json };
      registrar_conteo_turno: {
        Args: {
          p_client_operation_id?: string;
          p_contado_efectivo_cop: number;
          p_contado_otro_cop?: number;
          p_contado_transferencia_cop?: number;
          p_turno_id: string;
        };
        Returns: Json;
      };
      registrar_entrada: {
        Args: {
          p_captured_at?: string;
          p_client_operation_id: string;
          p_permitir_placa_especial?: boolean;
          p_placa: string;
          p_sede_id: string;
          p_tipo_vehiculo_id: string;
        };
        Returns: Json;
      };
      registrar_salida: {
        Args: {
          p_captured_at?: string;
          p_client_operation_id: string;
          p_metodo: Database["public"]["Enums"]["metodo_pago"];
          p_motivo_excepcion?: string;
          p_recibido_cop?: number;
          p_referencia?: string;
          p_ticket_id: string;
          p_total_excepcion_cop?: number;
        };
        Returns: Json;
      };
    };
    Enums: {
      demo_request_status: "new" | "contacted" | "converted" | "discarded";
      estado_ticket: "abierto" | "cerrado";
      estado_turno: "abierto" | "cerrado";
      member_role: "owner" | "admin" | "cashier";
      metodo_pago: "efectivo" | "transferencia" | "otro" | "mensualidad";
      tenant_status: "trial" | "active" | "suspended" | "cancelled";
      tipo_movimiento_caja: "cobro" | "devolucion" | "ajuste";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      demo_request_status: ["new", "contacted", "converted", "discarded"],
      estado_ticket: ["abierto", "cerrado"],
      estado_turno: ["abierto", "cerrado"],
      member_role: ["owner", "admin", "cashier"],
      metodo_pago: ["efectivo", "transferencia", "otro", "mensualidad"],
      tenant_status: ["trial", "active", "suspended", "cancelled"],
      tipo_movimiento_caja: ["cobro", "devolucion", "ajuste"],
    },
  },
} as const;
