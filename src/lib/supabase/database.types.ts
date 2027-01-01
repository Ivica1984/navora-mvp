
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "absence_releases": {
                  Row: {
                    "absence_id": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "absence_id": string,"visit_id": string
                  }
                  Update: {
                    "absence_id"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "absence_releases_absence_id_fkey"
      columns: ["absence_id"]
isOneToOne: false
      referencedRelation: "member_absences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "absence_releases_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_agent_definitions": {
                  Row: {
                    "brief": string,"eval_bar": number | null,"fixture": string | null,"key": string,"kind": string,"level": string,"name": string,"provider": string | null,"region": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brief": string,"eval_bar"?: number | null,"fixture"?: string | null,"key": string,"kind": string,"level": string,"name": string,"provider"?: string | null,"region"?: string | null,"version": string
                  }
                  Update: {
                    "brief"?: string,"eval_bar"?: number | null,"fixture"?: string | null,"key"?: string,"kind"?: string,"level"?: string,"name"?: string,"provider"?: string | null,"region"?: string | null,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_agent_fields": {
                  Row: {
                    "agent_key": string,"class": string,"class_brief": string | null,"class_cra_ref": string | null,"field": string,"target_column": string,"target_table": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_key": string,"class"?: string,"class_brief"?: string | null,"class_cra_ref"?: string | null,"field": string,"target_column": string,"target_table": string
                  }
                  Update: {
                    "agent_key"?: string,"class"?: string,"class_brief"?: string | null,"class_cra_ref"?: string | null,"field"?: string,"target_column"?: string,"target_table"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_agent_fields_agent_key_fkey"
      columns: ["agent_key"]
isOneToOne: false
      referencedRelation: "ai_agent_definitions"
      referencedColumns: ["key"]
    }
                  ]
                },"ai_agent_settings": {
                  Row: {
                    "agent_key": string,"id": string,"last_stop_id": string | null,"on_provider": string | null,"on_region": string | null,"on_version": string | null,"organization_id": string,"state": string,"stop_min_proposals": number | null,"stop_share": number | null,"stop_window_days": number | null,"switched_on_at": string | null,"switched_on_by": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_key": string,"id"?: string,"last_stop_id"?: string | null,"on_provider"?: string | null,"on_region"?: string | null,"on_version"?: string | null,"organization_id": string,"state"?: string,"stop_min_proposals"?: number | null,"stop_share"?: number | null,"stop_window_days"?: number | null,"switched_on_at"?: string | null,"switched_on_by"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "agent_key"?: string,"id"?: string,"last_stop_id"?: string | null,"on_provider"?: string | null,"on_region"?: string | null,"on_version"?: string | null,"organization_id"?: string,"state"?: string,"stop_min_proposals"?: number | null,"stop_share"?: number | null,"stop_window_days"?: number | null,"switched_on_at"?: string | null,"switched_on_by"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_agent_settings_agent_key_fkey"
      columns: ["agent_key"]
isOneToOne: false
      referencedRelation: "ai_agent_definitions"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "ai_agent_settings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_agent_stops": {
                  Row: {
                    "agent_key": string,"confirmation_seq": number,"created_at": string,"decided": number | null,"id": string,"organization_id": string,"reason": string,"seq": number,"share": number | null,"suggestion_seq": number,"window_from": string,"window_to": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_key": string,"confirmation_seq"?: number,"created_at"?: string,"decided"?: number | null,"id"?: string,"organization_id": string,"reason": string,"seq"?: never,"share"?: number | null,"suggestion_seq"?: number,"window_from": string,"window_to": string
                  }
                  Update: {
                    "agent_key"?: string,"confirmation_seq"?: number,"created_at"?: string,"decided"?: number | null,"id"?: string,"organization_id"?: string,"reason"?: string,"seq"?: never,"share"?: number | null,"suggestion_seq"?: number,"window_from"?: string,"window_to"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_agent_stops_agent_key_fkey"
      columns: ["agent_key"]
isOneToOne: false
      referencedRelation: "ai_agent_definitions"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "ai_agent_stops_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_confirmations": {
                  Row: {
                    "bulk": boolean,"confirmed_at": string,"confirmed_by": string,"final_value": Json | null,"id": string,"organization_id": string,"outcome": string,"seq": number,"suggestion_id": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bulk"?: boolean,"confirmed_at"?: string,"confirmed_by": string,"final_value"?: Json | null,"id"?: string,"organization_id": string,"outcome": string,"seq"?: never,"suggestion_id": string,"team_id": string
                  }
                  Update: {
                    "bulk"?: boolean,"confirmed_at"?: string,"confirmed_by"?: string,"final_value"?: Json | null,"id"?: string,"organization_id"?: string,"outcome"?: string,"seq"?: never,"suggestion_id"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_confirmations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_confirmations_suggestion_id_fkey"
      columns: ["suggestion_id"]
isOneToOne: false
      referencedRelation: "ai_suggestions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_confirmations_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_one_by_one_fields": {
                  Row: {
                    "added_at": string,"agent_key": string,"field": string,"id": string,"organization_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"agent_key": string,"field": string,"id"?: string,"organization_id": string
                  }
                  Update: {
                    "added_at"?: string,"agent_key"?: string,"field"?: string,"id"?: string,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_one_by_one_fields_agent_key_field_fkey"
      columns: ["agent_key","field"]
isOneToOne: false
      referencedRelation: "ai_agent_fields"
      referencedColumns: ["agent_key","field"]
    },{
      foreignKeyName: "ai_one_by_one_fields_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_suggestions": {
                  Row: {
                    "agent_key": string,"agent_version": string,"case_id": string | null,"created_at": string,"entity_id": string,"entity_type": string,"field": string,"id": string,"input_refs": NonNullable<Json>,"not_found": boolean,"organization_id": string,"proposal_id": string,"proposed_value": Json | null,"seq": number,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_key": string,"agent_version": string,"case_id"?: string | null,"created_at"?: string,"entity_id": string,"entity_type": string,"field": string,"id"?: string,"input_refs": NonNullable<Json>,"not_found"?: boolean,"organization_id": string,"proposal_id": string,"proposed_value"?: Json | null,"seq"?: never,"team_id": string
                  }
                  Update: {
                    "agent_key"?: string,"agent_version"?: string,"case_id"?: string | null,"created_at"?: string,"entity_id"?: string,"entity_type"?: string,"field"?: string,"id"?: string,"input_refs"?: NonNullable<Json>,"not_found"?: boolean,"organization_id"?: string,"proposal_id"?: string,"proposed_value"?: Json | null,"seq"?: never,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_suggestions_agent_key_field_fkey"
      columns: ["agent_key","field"]
isOneToOne: false
      referencedRelation: "ai_agent_fields"
      referencedColumns: ["agent_key","field"]
    },{
      foreignKeyName: "ai_suggestions_case_id_fkey"
      columns: ["case_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_suggestions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_suggestions_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"assessment_confirmations": {
                  Row: {
                    "confirmed_at": string,"confirmed_by": string,"id": string,"organization_id": string,"record_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string,"confirmed_by": string,"id"?: string,"organization_id": string,"record_id": string
                  }
                  Update: {
                    "confirmed_at"?: string,"confirmed_by"?: string,"id"?: string,"organization_id"?: string,"record_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_confirmations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_confirmations_record_id_fkey"
      columns: ["record_id"]
isOneToOne: true
      referencedRelation: "assessment_records"
      referencedColumns: ["id"]
    }
                  ]
                },"assessment_instruments": {
                  Row: {
                    "created_at": string,"created_by": string,"ended_at": string | null,"ended_by": string | null,"id": string,"name": string,"organization_id": string,"third_party_mark": boolean,"valid_from": string,"valid_to": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"ended_at"?: string | null,"ended_by"?: string | null,"id"?: string,"name": string,"organization_id": string,"third_party_mark"?: boolean,"valid_from": string,"valid_to"?: string | null,"version": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"ended_at"?: string | null,"ended_by"?: string | null,"id"?: string,"name"?: string,"organization_id"?: string,"third_party_mark"?: boolean,"valid_from"?: string,"valid_to"?: string | null,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_instruments_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"assessment_records": {
                  Row: {
                    "assessment_date": string,"assessor_id": string,"case_id": string,"created_at": string,"document_ref": string | null,"entered_by": string,"id": string,"instrument_id": string,"minutes_a": number | null,"minutes_b": number | null,"minutes_c": number | null,"organization_id": string,"period_a": string | null,"period_b": string | null,"period_c": string | null,"supersede_reason": string | null,"supersedes_id": string | null,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assessment_date": string,"assessor_id": string,"case_id": string,"created_at"?: string,"document_ref"?: string | null,"entered_by": string,"id"?: string,"instrument_id": string,"minutes_a"?: number | null,"minutes_b"?: number | null,"minutes_c"?: number | null,"organization_id": string,"period_a"?: string | null,"period_b"?: string | null,"period_c"?: string | null,"supersede_reason"?: string | null,"supersedes_id"?: string | null,"team_id": string
                  }
                  Update: {
                    "assessment_date"?: string,"assessor_id"?: string,"case_id"?: string,"created_at"?: string,"document_ref"?: string | null,"entered_by"?: string,"id"?: string,"instrument_id"?: string,"minutes_a"?: number | null,"minutes_b"?: number | null,"minutes_c"?: number | null,"organization_id"?: string,"period_a"?: string | null,"period_b"?: string | null,"period_c"?: string | null,"supersede_reason"?: string | null,"supersedes_id"?: string | null,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_records_case_id_organization_id_fkey"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "assessment_records_instrument_id_organization_id_fkey"
      columns: ["instrument_id","organization_id"]
isOneToOne: false
      referencedRelation: "assessment_instruments"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "assessment_records_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_records_supersedes_id_fkey"
      columns: ["supersedes_id"]
isOneToOne: true
      referencedRelation: "assessment_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_records_team_id_organization_id_fkey"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"assessment_voids": {
                  Row: {
                    "id": string,"organization_id": string,"reason": string,"reason_kind": string,"record_id": string,"voided_at": string,"voided_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"organization_id": string,"reason": string,"reason_kind": string,"record_id": string,"voided_at"?: string,"voided_by": string
                  }
                  Update: {
                    "id"?: string,"organization_id"?: string,"reason"?: string,"reason_kind"?: string,"record_id"?: string,"voided_at"?: string,"voided_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_voids_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_voids_record_id_fkey"
      columns: ["record_id"]
isOneToOne: true
      referencedRelation: "assessment_records"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_events": {
                  Row: {
                    "actor_id": string | null,"actor_role": string,"changed": NonNullable<Json>,"command": string | null,"entity_id": string,"id": number,"idempotency_key": string | null,"occurred_at": string,"organization_id": string,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"actor_role": string,"changed": NonNullable<Json>,"command"?: string | null,"entity_id": string,"id"?: never,"idempotency_key"?: string | null,"occurred_at"?: string,"organization_id": string,"table_name": string
                  }
                  Update: {
                    "actor_id"?: string | null,"actor_role"?: string,"changed"?: NonNullable<Json>,"command"?: string | null,"entity_id"?: string,"id"?: never,"idempotency_key"?: string | null,"occurred_at"?: string,"organization_id"?: string,"table_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_events_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_read_log": {
                  Row: {
                    "entity_id": string,"entity_type": string,"id": number,"organization_id": string | null,"purpose": string,"read_at": string,"reader_id": string,"rows_returned": number
                  }
                  ComputedFields: never
                  Insert: {
                    "entity_id": string,"entity_type": string,"id"?: never,"organization_id"?: string | null,"purpose": string,"read_at"?: string,"reader_id": string,"rows_returned": number
                  }
                  Update: {
                    "entity_id"?: string,"entity_type"?: string,"id"?: never,"organization_id"?: string | null,"purpose"?: string,"read_at"?: string,"reader_id"?: string,"rows_returned"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_read_log_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"billable_facts": {
                  Row: {
                    "actual_care_minutes": number | null,"billable": boolean,"billable_minutes_a": number | null,"billable_minutes_b": number | null,"billable_minutes_c": number | null,"case_id": string,"cause": string,"created_at": string,"created_by": string,"hold_id": string | null,"id": string,"measured_care_minutes": number | null,"order_as_of": string | null,"order_basis": string,"order_recorded": Json | null,"organization_id": string,"payer_chain": NonNullable<Json>,"planned_minutes_a": number,"planned_minutes_b": number,"planned_minutes_c": number,"reasons": (string)[],"report_id": string,"rule_version": string,"snapshot_hash": string | null,"supersedes_id": string | null,"tariff_versions": NonNullable<Json>,"team_id": string,"visit_date": string,"visit_id": string,"warnings": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_care_minutes"?: number | null,"billable": boolean,"billable_minutes_a"?: number | null,"billable_minutes_b"?: number | null,"billable_minutes_c"?: number | null,"case_id": string,"cause"?: string,"created_at"?: string,"created_by": string,"hold_id"?: string | null,"id"?: string,"measured_care_minutes"?: number | null,"order_as_of"?: string | null,"order_basis": string,"order_recorded"?: Json | null,"organization_id": string,"payer_chain": NonNullable<Json>,"planned_minutes_a"?: number,"planned_minutes_b"?: number,"planned_minutes_c"?: number,"reasons"?: (string)[],"report_id": string,"rule_version"?: string,"snapshot_hash"?: string | null,"supersedes_id"?: string | null,"tariff_versions": NonNullable<Json>,"team_id": string,"visit_date": string,"visit_id": string,"warnings"?: (string)[]
                  }
                  Update: {
                    "actual_care_minutes"?: number | null,"billable"?: boolean,"billable_minutes_a"?: number | null,"billable_minutes_b"?: number | null,"billable_minutes_c"?: number | null,"case_id"?: string,"cause"?: string,"created_at"?: string,"created_by"?: string,"hold_id"?: string | null,"id"?: string,"measured_care_minutes"?: number | null,"order_as_of"?: string | null,"order_basis"?: string,"order_recorded"?: Json | null,"organization_id"?: string,"payer_chain"?: NonNullable<Json>,"planned_minutes_a"?: number,"planned_minutes_b"?: number,"planned_minutes_c"?: number,"reasons"?: (string)[],"report_id"?: string,"rule_version"?: string,"snapshot_hash"?: string | null,"supersedes_id"?: string | null,"tariff_versions"?: NonNullable<Json>,"team_id"?: string,"visit_date"?: string,"visit_id"?: string,"warnings"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "billable_facts_hold_id_fkey"
      columns: ["hold_id"]
isOneToOne: false
      referencedRelation: "quality_holds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billable_facts_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billable_facts_report_id_fkey"
      columns: ["report_id"]
isOneToOne: false
      referencedRelation: "visit_reports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billable_facts_supersedes_id_fkey"
      columns: ["supersedes_id"]
isOneToOne: false
      referencedRelation: "billable_facts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billable_facts_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"billing_rules": {
                  Row: {
                    "id": string,"min_billable_minutes": number,"region": string,"source": string,"valid_from": string,"valid_to": string | null,"validated": boolean,"validation_note": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"min_billable_minutes": number,"region": string,"source": string,"valid_from": string,"valid_to"?: string | null,"validated"?: boolean,"validation_note"?: string | null,"version": string
                  }
                  Update: {
                    "id"?: string,"min_billable_minutes"?: number,"region"?: string,"source"?: string,"valid_from"?: string,"valid_to"?: string | null,"validated"?: boolean,"validation_note"?: string | null,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"care_notes": {
                  Row: {
                    "author_name": string | null,"case_id": string | null,"content": string,"created_at": string,"id": string,"note_type": string,"organization_id": string,"status": string,"team_id": string | null,"visit_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_name"?: string | null,"case_id"?: string | null,"content": string,"created_at"?: string,"id"?: string,"note_type": string,"organization_id": string,"status"?: string,"team_id"?: string | null,"visit_id"?: string | null
                  }
                  Update: {
                    "author_name"?: string | null,"case_id"?: string | null,"content"?: string,"created_at"?: string,"id"?: string,"note_type"?: string,"organization_id"?: string,"status"?: string,"team_id"?: string | null,"visit_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_notes_case_id_fkey"
      columns: ["case_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_notes_case_same_org"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "care_notes_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_notes_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_notes_team_same_org"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "care_notes_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_notes_visit_same_org"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"care_plan_assessment_reviews": {
                  Row: {
                    "case_id": string,"id": string,"item_ids": (string)[],"organization_id": string,"record_id": string,"record_state": string,"reviewed_at": string,"reviewed_by": string,"seq": number
                  }
                  ComputedFields: never
                  Insert: {
                    "case_id": string,"id"?: string,"item_ids": (string)[],"organization_id": string,"record_id": string,"record_state": string,"reviewed_at"?: string,"reviewed_by": string,"seq"?: never
                  }
                  Update: {
                    "case_id"?: string,"id"?: string,"item_ids"?: (string)[],"organization_id"?: string,"record_id"?: string,"record_state"?: string,"reviewed_at"?: string,"reviewed_by"?: string,"seq"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_plan_assessment_reviews_case_id_organization_id_fkey"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "care_plan_assessment_reviews_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_plan_assessment_reviews_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "assessment_records"
      referencedColumns: ["id"]
    }
                  ]
                },"care_plan_items": {
                  Row: {
                    "active": boolean,"assessment_id": string | null,"case_id": string,"category": string,"created_at": string,"created_by": string,"freq_period": string | null,"freq_times": number | null,"freq_weekdays": (number)[] | null,"frequency": string,"goal": string | null,"id": string,"organization_id": string,"planned_minutes": number,"retire_reason": string | null,"retired_at": string | null,"retired_by": string | null,"review_date": string,"service": string,"team_id": string,"window_end": string | null,"window_start": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"assessment_id"?: string | null,"case_id": string,"category": string,"created_at"?: string,"created_by": string,"freq_period"?: string | null,"freq_times"?: number | null,"freq_weekdays"?: (number)[] | null,"frequency": string,"goal"?: string | null,"id"?: string,"organization_id": string,"planned_minutes": number,"retire_reason"?: string | null,"retired_at"?: string | null,"retired_by"?: string | null,"review_date": string,"service": string,"team_id": string,"window_end"?: string | null,"window_start"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"assessment_id"?: string | null,"case_id"?: string,"category"?: string,"created_at"?: string,"created_by"?: string,"freq_period"?: string | null,"freq_times"?: number | null,"freq_weekdays"?: (number)[] | null,"frequency"?: string,"goal"?: string | null,"id"?: string,"organization_id"?: string,"planned_minutes"?: number,"retire_reason"?: string | null,"retired_at"?: string | null,"retired_by"?: string | null,"review_date"?: string,"service"?: string,"team_id"?: string,"window_end"?: string | null,"window_start"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_plan_items_assessment_id_fkey"
      columns: ["assessment_id"]
isOneToOne: false
      referencedRelation: "assessment_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_plan_items_case_id_organization_id_fkey"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "care_plan_items_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_plan_items_team_id_organization_id_fkey"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"care_visits": {
                  Row: {
                    "billable": boolean | null,"case_id": string | null,"cover_team_id": string | null,"covered_at": string | null,"covered_by": string | null,"created_at": string,"id": string,"is_needs_assessment": boolean,"notes": string | null,"order_take_id": string | null,"organization_id": string,"plan_generated": boolean,"plan_slot_date": string | null,"plan_slot_start": string | null,"planned_minutes_a": number | null,"planned_minutes_b": number | null,"planned_minutes_c": number | null,"responsible_user_id": string | null,"services_provided": (string)[] | null,"status": string | null,"suspended_at": string | null,"suspended_by": string | null,"system_end_reason": string | null,"take_block": number | null,"team_id": string | null,"team_member_name": string | null,"time_end": string | null,"time_start": string | null,"visit_date": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "billable"?: boolean | null,"case_id"?: string | null,"cover_team_id"?: string | null,"covered_at"?: string | null,"covered_by"?: string | null,"created_at"?: string,"id"?: string,"is_needs_assessment"?: boolean,"notes"?: string | null,"order_take_id"?: string | null,"organization_id": string,"plan_generated"?: boolean,"plan_slot_date"?: string | null,"plan_slot_start"?: string | null,"planned_minutes_a"?: number | null,"planned_minutes_b"?: number | null,"planned_minutes_c"?: number | null,"responsible_user_id"?: string | null,"services_provided"?: (string)[] | null,"status"?: string | null,"suspended_at"?: string | null,"suspended_by"?: string | null,"system_end_reason"?: string | null,"take_block"?: number | null,"team_id"?: string | null,"team_member_name"?: string | null,"time_end"?: string | null,"time_start"?: string | null,"visit_date"?: string | null
                  }
                  Update: {
                    "billable"?: boolean | null,"case_id"?: string | null,"cover_team_id"?: string | null,"covered_at"?: string | null,"covered_by"?: string | null,"created_at"?: string,"id"?: string,"is_needs_assessment"?: boolean,"notes"?: string | null,"order_take_id"?: string | null,"organization_id"?: string,"plan_generated"?: boolean,"plan_slot_date"?: string | null,"plan_slot_start"?: string | null,"planned_minutes_a"?: number | null,"planned_minutes_b"?: number | null,"planned_minutes_c"?: number | null,"responsible_user_id"?: string | null,"services_provided"?: (string)[] | null,"status"?: string | null,"suspended_at"?: string | null,"suspended_by"?: string | null,"system_end_reason"?: string | null,"take_block"?: number | null,"team_id"?: string | null,"team_member_name"?: string | null,"time_end"?: string | null,"time_start"?: string | null,"visit_date"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_visits_case_id_fkey"
      columns: ["case_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_visits_case_same_org"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "care_visits_cover_team_id_fkey"
      columns: ["cover_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_visits_order_take_id_fkey"
      columns: ["order_take_id"]
isOneToOne: false
      referencedRelation: "order_takes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_visits_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_visits_suspended_by_fkey"
      columns: ["suspended_by"]
isOneToOne: false
      referencedRelation: "case_lifecycle_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_visits_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_visits_team_same_org"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"case_gp_notices": {
                  Row: {
                    "case_id": string,"channel": string,"id": string,"informed_on": string,"organization_id": string,"recorded_at": string,"recorded_by": string,"task_id": string | null,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "case_id": string,"channel": string,"id"?: string,"informed_on": string,"organization_id": string,"recorded_at"?: string,"recorded_by": string,"task_id"?: string | null,"team_id": string
                  }
                  Update: {
                    "case_id"?: string,"channel"?: string,"id"?: string,"informed_on"?: string,"organization_id"?: string,"recorded_at"?: string,"recorded_by"?: string,"task_id"?: string | null,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "case_gp_notices_case_id_organization_id_fkey"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "case_gp_notices_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "case_gp_notices_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "case_tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "case_gp_notices_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"case_lifecycle_events": {
                  Row: {
                    "actor_id": string,"case_id": string,"created_at": string,"expected_end": string | null,"id": string,"idempotency_key": string,"kind": string,"note": string | null,"organization_id": string,"previous_end": string | null,"reason_code": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"case_id": string,"created_at"?: string,"expected_end"?: string | null,"id"?: string,"idempotency_key": string,"kind": string,"note"?: string | null,"organization_id": string,"previous_end"?: string | null,"reason_code"?: string | null
                  }
                  Update: {
                    "actor_id"?: string,"case_id"?: string,"created_at"?: string,"expected_end"?: string | null,"id"?: string,"idempotency_key"?: string,"kind"?: string,"note"?: string | null,"organization_id"?: string,"previous_end"?: string | null,"reason_code"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "case_lifecycle_events_case_id_organization_id_fkey"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "case_lifecycle_events_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"case_safety_alert_values": {
                  Row: {
                    "actor_id": string,"case_id": string,"category_id": string,"created_at": string,"id": string,"idempotency_key": string,"note": string | null,"organization_id": string,"seq": number,"source": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"case_id": string,"category_id": string,"created_at"?: string,"id"?: string,"idempotency_key": string,"note"?: string | null,"organization_id": string,"seq"?: never,"source": string,"value": string
                  }
                  Update: {
                    "actor_id"?: string,"case_id"?: string,"category_id"?: string,"created_at"?: string,"id"?: string,"idempotency_key"?: string,"note"?: string | null,"organization_id"?: string,"seq"?: never,"source"?: string,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "case_safety_alert_values_case_id_organization_id_fkey"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "case_safety_alert_values_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "safety_alert_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "case_safety_alert_values_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"case_tasks": {
                  Row: {
                    "case_id": string,"created_at": string,"detail": string | null,"done_at": string | null,"done_by": string | null,"id": string,"kind": string,"organization_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "case_id": string,"created_at"?: string,"detail"?: string | null,"done_at"?: string | null,"done_by"?: string | null,"id"?: string,"kind": string,"organization_id": string,"status"?: string
                  }
                  Update: {
                    "case_id"?: string,"created_at"?: string,"detail"?: string | null,"done_at"?: string | null,"done_by"?: string | null,"id"?: string,"kind"?: string,"organization_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "case_tasks_case_id_organization_id_fkey"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "case_tasks_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"cases": {
                  Row: {
                    "access_notes": string | null,"address": string | null,"assigned_team": string | null,"assigned_team_id": string | null,"auto_planning": boolean,"bedarf": string | null,"care_level": string | null,"care_needs": (string)[] | null,"care_needs_source": string | null,"cognitive_status": string | null,"created_at": string,"date_of_birth": string | null,"deputy_nurse_id": string | null,"diagnosis_tags": (string)[] | null,"emergency_contact_name": string | null,"emergency_contact_phone": string | null,"expected_hours_per_week": number | null,"first_name": string | null,"gender": string | null,"gp_named": boolean | null,"id": string,"insurance_provider": string | null,"insurance_type": string | null,"insurer_name": string | null,"intake_consent_confirmed_at": string | null,"intake_consent_confirmed_by": string | null,"language_notes": string | null,"last_name": string | null,"lifecycle": string,"medical_order_status": string | null,"medical_order_valid_until": string | null,"mobility_status": string | null,"name": string | null,"needs_assessment_done_at": string | null,"next_step": string | null,"notes": string | null,"organization_id": string,"ort": string | null,"other_providers_active": boolean | null,"phone": string | null,"plan_generated_on": string | null,"plz": string | null,"previous_case_id": string | null,"primary_nurse_id": string | null,"proposed_primary_nurse_id": string | null,"ready_for_matching_at": string | null,"referral_source": string | null,"referrer_requested_start": string | null,"region": string | null,"reopened_at": string | null,"requested_start": string | null,"residence_canton": string | null,"residence_municipality": string | null,"source_partner_request_id": string | null,"start_date": string | null,"status": string | null,"time_info": string | null,"urgency": string | null,"urgency_source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access_notes"?: string | null,"address"?: string | null,"assigned_team"?: string | null,"assigned_team_id"?: string | null,"auto_planning"?: boolean,"bedarf"?: string | null,"care_level"?: string | null,"care_needs"?: (string)[] | null,"care_needs_source"?: string | null,"cognitive_status"?: string | null,"created_at"?: string,"date_of_birth"?: string | null,"deputy_nurse_id"?: string | null,"diagnosis_tags"?: (string)[] | null,"emergency_contact_name"?: string | null,"emergency_contact_phone"?: string | null,"expected_hours_per_week"?: number | null,"first_name"?: string | null,"gender"?: string | null,"gp_named"?: boolean | null,"id"?: string,"insurance_provider"?: string | null,"insurance_type"?: string | null,"insurer_name"?: string | null,"intake_consent_confirmed_at"?: string | null,"intake_consent_confirmed_by"?: string | null,"language_notes"?: string | null,"last_name"?: string | null,"lifecycle"?: string,"medical_order_status"?: string | null,"medical_order_valid_until"?: string | null,"mobility_status"?: string | null,"name"?: string | null,"needs_assessment_done_at"?: string | null,"next_step"?: string | null,"notes"?: string | null,"organization_id": string,"ort"?: string | null,"other_providers_active"?: boolean | null,"phone"?: string | null,"plan_generated_on"?: string | null,"plz"?: string | null,"previous_case_id"?: string | null,"primary_nurse_id"?: string | null,"proposed_primary_nurse_id"?: string | null,"ready_for_matching_at"?: string | null,"referral_source"?: string | null,"referrer_requested_start"?: string | null,"region"?: string | null,"reopened_at"?: string | null,"requested_start"?: string | null,"residence_canton"?: string | null,"residence_municipality"?: string | null,"source_partner_request_id"?: string | null,"start_date"?: string | null,"status"?: string | null,"time_info"?: string | null,"urgency"?: string | null,"urgency_source"?: string
                  }
                  Update: {
                    "access_notes"?: string | null,"address"?: string | null,"assigned_team"?: string | null,"assigned_team_id"?: string | null,"auto_planning"?: boolean,"bedarf"?: string | null,"care_level"?: string | null,"care_needs"?: (string)[] | null,"care_needs_source"?: string | null,"cognitive_status"?: string | null,"created_at"?: string,"date_of_birth"?: string | null,"deputy_nurse_id"?: string | null,"diagnosis_tags"?: (string)[] | null,"emergency_contact_name"?: string | null,"emergency_contact_phone"?: string | null,"expected_hours_per_week"?: number | null,"first_name"?: string | null,"gender"?: string | null,"gp_named"?: boolean | null,"id"?: string,"insurance_provider"?: string | null,"insurance_type"?: string | null,"insurer_name"?: string | null,"intake_consent_confirmed_at"?: string | null,"intake_consent_confirmed_by"?: string | null,"language_notes"?: string | null,"last_name"?: string | null,"lifecycle"?: string,"medical_order_status"?: string | null,"medical_order_valid_until"?: string | null,"mobility_status"?: string | null,"name"?: string | null,"needs_assessment_done_at"?: string | null,"next_step"?: string | null,"notes"?: string | null,"organization_id"?: string,"ort"?: string | null,"other_providers_active"?: boolean | null,"phone"?: string | null,"plan_generated_on"?: string | null,"plz"?: string | null,"previous_case_id"?: string | null,"primary_nurse_id"?: string | null,"proposed_primary_nurse_id"?: string | null,"ready_for_matching_at"?: string | null,"referral_source"?: string | null,"referrer_requested_start"?: string | null,"region"?: string | null,"reopened_at"?: string | null,"requested_start"?: string | null,"residence_canton"?: string | null,"residence_municipality"?: string | null,"source_partner_request_id"?: string | null,"start_date"?: string | null,"status"?: string | null,"time_info"?: string | null,"urgency"?: string | null,"urgency_source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cases_assigned_team_id_fkey"
      columns: ["assigned_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cases_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cases_previous_same_org"
      columns: ["previous_case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "cases_source_request_same_org"
      columns: ["source_partner_request_id","organization_id"]
isOneToOne: false
      referencedRelation: "partner_requests"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "cases_team_same_org"
      columns: ["assigned_team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"change_log": {
                  Row: {
                    "actor_id": string,"changes": NonNullable<Json>,"command": string,"created_at": string,"entity_id": string,"entity_table": string,"id": number,"idempotency_key": string,"organization_id": string,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"changes": NonNullable<Json>,"command": string,"created_at"?: string,"entity_id": string,"entity_table": string,"id"?: never,"idempotency_key": string,"organization_id": string,"reason": string
                  }
                  Update: {
                    "actor_id"?: string,"changes"?: NonNullable<Json>,"command"?: string,"created_at"?: string,"entity_id"?: string,"entity_table"?: string,"id"?: never,"idempotency_key"?: string,"organization_id"?: string,"reason"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "change_log_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"client_account_members": {
                  Row: {
                    "client_account_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_account_id": string,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "client_account_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_account_members_client_account_id_fkey"
      columns: ["client_account_id"]
isOneToOne: false
      referencedRelation: "client_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"client_accounts": {
                  Row: {
                    "client_kind": string,"created_at": string,"display_name": string,"id": string,"institution_id": string | null,"organization_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_kind": string,"created_at"?: string,"display_name": string,"id"?: string,"institution_id"?: string | null,"organization_id": string
                  }
                  Update: {
                    "client_kind"?: string,"created_at"?: string,"display_name"?: string,"id"?: string,"institution_id"?: string | null,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_accounts_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_accounts_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"client_care_requests": {
                  Row: {
                    "client_account_id": string,"id": string,"kind": string,"organization_id": string,"partner_request_id": string,"requested_at": string,"requested_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_account_id": string,"id"?: string,"kind": string,"organization_id": string,"partner_request_id": string,"requested_at"?: string,"requested_by": string
                  }
                  Update: {
                    "client_account_id"?: string,"id"?: string,"kind"?: string,"organization_id"?: string,"partner_request_id"?: string,"requested_at"?: string,"requested_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_care_requests_account_same_org"
      columns: ["client_account_id","organization_id"]
isOneToOne: false
      referencedRelation: "client_accounts"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "client_care_requests_request_same_org"
      columns: ["partner_request_id","organization_id"]
isOneToOne: false
      referencedRelation: "partner_requests"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"client_shift_plans": {
                  Row: {
                    "client_account_id": string,"ends_at": string,"label": string,"source": string,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_account_id": string,"ends_at": string,"label": string,"source": string,"starts_at": string
                  }
                  Update: {
                    "client_account_id"?: string,"ends_at"?: string,"label"?: string,"source"?: string,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_shift_plans_client_account_id_fkey"
      columns: ["client_account_id"]
isOneToOne: false
      referencedRelation: "client_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"cover_events": {
                  Row: {
                    "created_at": string,"id": string,"kind": string,"nurse_id": string | null,"organization_id": string,"reason": string | null,"seq": number,"team_id": string | null,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": string,"nurse_id"?: string | null,"organization_id": string,"reason"?: string | null,"seq"?: never,"team_id"?: string | null,"visit_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: string,"nurse_id"?: string | null,"organization_id"?: string,"reason"?: string | null,"seq"?: never,"team_id"?: string | null,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cover_events_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cover_events_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"cover_settings": {
                  Row: {
                    "cover_enabled": boolean,"fallback_lead_hours": number,"id": string,"offer_lead_hours": number,"order_latest_cover_lead_minutes": number,"organization_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cover_enabled"?: boolean,"fallback_lead_hours": number,"id"?: string,"offer_lead_hours": number,"order_latest_cover_lead_minutes"?: number,"organization_id"?: string | null
                  }
                  Update: {
                    "cover_enabled"?: boolean,"fallback_lead_hours"?: number,"id"?: string,"offer_lead_hours"?: number,"order_latest_cover_lead_minutes"?: number,"organization_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cover_settings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"day_plan_line_closures": {
                  Row: {
                    "closed_at": string,"closed_by_proposal_id": string,"closure_source": string | null,"id": string,"organization_id": string,"plan_date": string,"suggestion_id": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string,"closed_by_proposal_id": string,"closure_source"?: string | null,"id"?: string,"organization_id": string,"plan_date": string,"suggestion_id": string,"team_id": string
                  }
                  Update: {
                    "closed_at"?: string,"closed_by_proposal_id"?: string,"closure_source"?: string | null,"id"?: string,"organization_id"?: string,"plan_date"?: string,"suggestion_id"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "day_plan_line_closures_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "day_plan_line_closures_suggestion_id_fkey"
      columns: ["suggestion_id"]
isOneToOne: true
      referencedRelation: "ai_suggestions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "day_plan_line_closures_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"day_plan_lines": {
                  Row: {
                    "assigned_before": string | null,"created_at": string,"decided_by_distance": boolean | null,"include_assigned": boolean,"known_visits": number | null,"not_found_reason": string | null,"organization_id": string,"plan_date": string,"proposal_id": string,"reason": string | null,"suggestion_id": string,"team_id": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_before"?: string | null,"created_at"?: string,"decided_by_distance"?: boolean | null,"include_assigned": boolean,"known_visits"?: number | null,"not_found_reason"?: string | null,"organization_id": string,"plan_date": string,"proposal_id": string,"reason"?: string | null,"suggestion_id": string,"team_id": string,"visit_id": string
                  }
                  Update: {
                    "assigned_before"?: string | null,"created_at"?: string,"decided_by_distance"?: boolean | null,"include_assigned"?: boolean,"known_visits"?: number | null,"not_found_reason"?: string | null,"organization_id"?: string,"plan_date"?: string,"proposal_id"?: string,"reason"?: string | null,"suggestion_id"?: string,"team_id"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "day_plan_lines_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "day_plan_lines_suggestion_id_fkey"
      columns: ["suggestion_id"]
isOneToOne: true
      referencedRelation: "ai_suggestions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "day_plan_lines_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "day_plan_lines_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id"]
    }
                  ]
                },"exception_events": {
                  Row: {
                    "access_seq": number | null,"actor_id": string | null,"created_at": string,"exception_key": string,"id": number,"idempotency_key": string | null,"kind": string,"organization_id": string,"text": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access_seq"?: number | null,"actor_id"?: string | null,"created_at"?: string,"exception_key": string,"id"?: never,"idempotency_key"?: string | null,"kind": string,"organization_id": string,"text"?: string | null
                  }
                  Update: {
                    "access_seq"?: number | null,"actor_id"?: string | null,"created_at"?: string,"exception_key"?: string,"id"?: never,"idempotency_key"?: string | null,"kind"?: string,"organization_id"?: string,"text"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "exception_events_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"exception_rule_overrides": {
                  Row: {
                    "amount": number | null,"escalate_to_p1_after_hours": number | null,"exception_type": string,"id": string,"organization_id": string,"priority": string,"updated_at": string,"updated_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"escalate_to_p1_after_hours"?: number | null,"exception_type": string,"id"?: string,"organization_id": string,"priority": string,"updated_at"?: string,"updated_by": string
                  }
                  Update: {
                    "amount"?: number | null,"escalate_to_p1_after_hours"?: number | null,"exception_type"?: string,"id"?: string,"organization_id"?: string,"priority"?: string,"updated_at"?: string,"updated_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exception_rule_overrides_exception_type_fkey"
      columns: ["exception_type"]
isOneToOne: false
      referencedRelation: "exception_rules"
      referencedColumns: ["exception_type"]
    },{
      foreignKeyName: "exception_rule_overrides_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"exception_rules": {
                  Row: {
                    "amount": number | null,"amount_direction": string | null,"escalate_to_p1_after_hours": number | null,"exception_type": string,"label": string,"next_step": string,"priority": string,"unit": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"amount_direction"?: string | null,"escalate_to_p1_after_hours"?: number | null,"exception_type": string,"label": string,"next_step": string,"priority": string,"unit"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number | null,"amount_direction"?: string | null,"escalate_to_p1_after_hours"?: number | null,"exception_type"?: string,"label"?: string,"next_step"?: string,"priority"?: string,"unit"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"handover_settings": {
                  Row: {
                    "id": string,"lookback_visits": number,"organization_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"lookback_visits": number,"organization_id"?: string | null
                  }
                  Update: {
                    "id"?: string,"lookback_visits"?: number,"organization_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "handover_settings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"handover_shown": {
                  Row: {
                    "after_start": boolean,"all_shown": boolean,"case_id": string | null,"created_at": string,"entries": Json | null,"entry_count": number | null,"id": number,"look_back": string | null,"nurse_id": string,"organization_id": string,"period_from": string | null,"rule": string,"since_at": string,"visit_event_id": number,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "after_start"?: boolean,"all_shown"?: boolean,"case_id"?: string | null,"created_at"?: string,"entries"?: Json | null,"entry_count"?: number | null,"id"?: never,"look_back"?: string | null,"nurse_id": string,"organization_id": string,"period_from"?: string | null,"rule": string,"since_at": string,"visit_event_id": number,"visit_id": string
                  }
                  Update: {
                    "after_start"?: boolean,"all_shown"?: boolean,"case_id"?: string | null,"created_at"?: string,"entries"?: Json | null,"entry_count"?: number | null,"id"?: never,"look_back"?: string | null,"nurse_id"?: string,"organization_id"?: string,"period_from"?: string | null,"rule"?: string,"since_at"?: string,"visit_event_id"?: number,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "handover_shown_case_id_organization_id_fkey"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "handover_shown_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "handover_shown_visit_event_id_fkey"
      columns: ["visit_event_id"]
isOneToOne: false
      referencedRelation: "visit_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "handover_shown_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"institution_absences": {
                  Row: {
                    "created_at": string,"created_by": string | null,"ends_on": string,"id": string,"institution_id": string,"kind": string,"staff_id": string,"starts_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"ends_on": string,"id"?: string,"institution_id": string,"kind"?: string,"staff_id": string,"starts_on": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"ends_on"?: string,"id"?: string,"institution_id"?: string,"kind"?: string,"staff_id"?: string,"starts_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_absences_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "institution_absences_staff_id_institution_id_fkey"
      columns: ["staff_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_staff"
      referencedColumns: ["id","institution_id"]
    }
                  ]
                },"institution_assignments": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"institution_id": string,"override_at": string | null,"override_by": string | null,"override_rules": (string)[] | null,"shift_type_id": string,"staff_id": string,"station_id": string,"work_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"institution_id": string,"override_at"?: string | null,"override_by"?: string | null,"override_rules"?: (string)[] | null,"shift_type_id": string,"staff_id": string,"station_id": string,"work_date": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"institution_id"?: string,"override_at"?: string | null,"override_by"?: string | null,"override_rules"?: (string)[] | null,"shift_type_id"?: string,"staff_id"?: string,"station_id"?: string,"work_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_assignments_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "institution_assignments_shift_type_id_institution_id_fkey"
      columns: ["shift_type_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_shift_types"
      referencedColumns: ["id","institution_id"]
    },{
      foreignKeyName: "institution_assignments_staff_id_institution_id_fkey"
      columns: ["staff_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_staff"
      referencedColumns: ["id","institution_id"]
    },{
      foreignKeyName: "institution_assignments_station_id_institution_id_fkey"
      columns: ["station_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_stations"
      referencedColumns: ["id","institution_id"]
    }
                  ]
                },"institution_audit_events": {
                  Row: {
                    "actor_id": string | null,"changed": NonNullable<Json>,"command": string,"entity_id": string | null,"entity_table": string,"id": number,"institution_id": string,"occurred_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"changed"?: NonNullable<Json>,"command": string,"entity_id"?: string | null,"entity_table": string,"id"?: never,"institution_id": string,"occurred_at"?: string
                  }
                  Update: {
                    "actor_id"?: string | null,"changed"?: NonNullable<Json>,"command"?: string,"entity_id"?: string | null,"entity_table"?: string,"id"?: never,"institution_id"?: string,"occurred_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_audit_events_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    }
                  ]
                },"institution_draft_proposals": {
                  Row: {
                    "applied_at": string | null,"applied_by": string | null,"class_held": boolean,"class_missing": NonNullable<Json>,"compute_ms": number,"created_at": string,"created_by": string | null,"diff": Json | null,"id": string,"institution_id": string,"period_from": string,"period_to": string,"proposal_rows": NonNullable<Json>,"reason": string,"rows_count": number,"seq": number,"solver": string
                  }
                  ComputedFields: never
                  Insert: {
                    "applied_at"?: string | null,"applied_by"?: string | null,"class_held"?: boolean,"class_missing": NonNullable<Json>,"compute_ms": number,"created_at"?: string,"created_by"?: string | null,"diff"?: Json | null,"id": string,"institution_id": string,"period_from": string,"period_to": string,"proposal_rows": NonNullable<Json>,"reason": string,"rows_count": number,"seq"?: never,"solver": string
                  }
                  Update: {
                    "applied_at"?: string | null,"applied_by"?: string | null,"class_held"?: boolean,"class_missing"?: NonNullable<Json>,"compute_ms"?: number,"created_at"?: string,"created_by"?: string | null,"diff"?: Json | null,"id"?: string,"institution_id"?: string,"period_from"?: string,"period_to"?: string,"proposal_rows"?: NonNullable<Json>,"reason"?: string,"rows_count"?: number,"seq"?: never,"solver"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_draft_proposals_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    }
                  ]
                },"institution_draft_runs": {
                  Row: {
                    "applied_at": string,"applied_by": string | null,"assignment_ids": (string)[],"id": string,"institution_id": string,"provenance": string,"refused": NonNullable<Json>,"rows_applied": number,"rows_offered": number
                  }
                  ComputedFields: never
                  Insert: {
                    "applied_at"?: string,"applied_by"?: string | null,"assignment_ids"?: (string)[],"id": string,"institution_id": string,"provenance"?: string,"refused"?: NonNullable<Json>,"rows_applied"?: number,"rows_offered": number
                  }
                  Update: {
                    "applied_at"?: string,"applied_by"?: string | null,"assignment_ids"?: (string)[],"id"?: string,"institution_id"?: string,"provenance"?: string,"refused"?: NonNullable<Json>,"rows_applied"?: number,"rows_offered"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_draft_runs_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    }
                  ]
                },"institution_gap_orders": {
                  Row: {
                    "client_account_id": string,"discarded_at": string | null,"discarded_by": string | null,"grade_fixed": string | null,"id": string,"institution_id": string,"order_id": string | null,"prepared_at": string,"prepared_by": string,"sent_at": string | null,"sent_by": string | null,"shift_type_id": string,"state": string,"station_id": string,"withdrawn_at": string | null,"withdrawn_by": string | null,"work_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_account_id": string,"discarded_at"?: string | null,"discarded_by"?: string | null,"grade_fixed"?: string | null,"id"?: string,"institution_id": string,"order_id"?: string | null,"prepared_at"?: string,"prepared_by": string,"sent_at"?: string | null,"sent_by"?: string | null,"shift_type_id": string,"state"?: string,"station_id": string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null,"work_date": string
                  }
                  Update: {
                    "client_account_id"?: string,"discarded_at"?: string | null,"discarded_by"?: string | null,"grade_fixed"?: string | null,"id"?: string,"institution_id"?: string,"order_id"?: string | null,"prepared_at"?: string,"prepared_by"?: string,"sent_at"?: string | null,"sent_by"?: string | null,"shift_type_id"?: string,"state"?: string,"station_id"?: string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null,"work_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_gap_orders_client_account_id_fkey"
      columns: ["client_account_id"]
isOneToOne: false
      referencedRelation: "client_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "institution_gap_orders_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "institution_gap_orders_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "partner_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "institution_gap_orders_shift_type_id_institution_id_fkey"
      columns: ["shift_type_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_shift_types"
      referencedColumns: ["id","institution_id"]
    },{
      foreignKeyName: "institution_gap_orders_station_id_institution_id_fkey"
      columns: ["station_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_stations"
      referencedColumns: ["id","institution_id"]
    }
                  ]
                },"institution_members": {
                  Row: {
                    "created_at": string,"institution_id": string,"role": string,"station_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"institution_id": string,"role": string,"station_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"institution_id"?: string,"role"?: string,"station_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_members_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "institution_members_station_fk"
      columns: ["station_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_stations"
      referencedColumns: ["id","institution_id"]
    }
                  ]
                },"institution_monthly_targets": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"institution_id": string,"period_month": string,"staff_id": string,"target_minutes": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"institution_id": string,"period_month": string,"staff_id": string,"target_minutes": number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"institution_id"?: string,"period_month"?: string,"staff_id"?: string,"target_minutes"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_monthly_targets_staff_id_institution_id_fkey"
      columns: ["staff_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_staff"
      referencedColumns: ["id","institution_id"]
    }
                  ]
                },"institution_rule_notes": {
                  Row: {
                    "body": string,"confirmed_values": Json | null,"create_key": string,"created_at": string,"created_by": string | null,"decided_at": string | null,"decided_by": string | null,"id": string,"institution_id": string,"shift_type_id": string | null,"station_id": string | null,"status": string,"target": string | null,"wish_staff_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"confirmed_values"?: Json | null,"create_key": string,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"institution_id": string,"shift_type_id"?: string | null,"station_id"?: string | null,"status"?: string,"target"?: string | null,"wish_staff_id"?: string | null
                  }
                  Update: {
                    "body"?: string,"confirmed_values"?: Json | null,"create_key"?: string,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"institution_id"?: string,"shift_type_id"?: string | null,"station_id"?: string | null,"status"?: string,"target"?: string | null,"wish_staff_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_rule_notes_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "institution_rule_notes_shift_type_id_institution_id_fkey"
      columns: ["shift_type_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_shift_types"
      referencedColumns: ["id","institution_id"]
    },{
      foreignKeyName: "institution_rule_notes_station_id_institution_id_fkey"
      columns: ["station_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_stations"
      referencedColumns: ["id","institution_id"]
    },{
      foreignKeyName: "institution_rule_notes_wish_staff_id_institution_id_fkey"
      columns: ["wish_staff_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_staff"
      referencedColumns: ["id","institution_id"]
    }
                  ]
                },"institution_shift_types": {
                  Row: {
                    "block1_ends_at": string | null,"block2_starts_at": string | null,"code": string,"ends_at": string,"id": string,"institution_id": string,"label": string,"shift_class": string | null,"sort": number,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "block1_ends_at"?: string | null,"block2_starts_at"?: string | null,"code": string,"ends_at": string,"id"?: string,"institution_id": string,"label": string,"shift_class"?: string | null,"sort"?: number,"starts_at": string
                  }
                  Update: {
                    "block1_ends_at"?: string | null,"block2_starts_at"?: string | null,"code"?: string,"ends_at"?: string,"id"?: string,"institution_id"?: string,"label"?: string,"shift_class"?: string | null,"sort"?: number,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_shift_types_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    }
                  ]
                },"institution_staff": {
                  Row: {
                    "active": boolean,"created_at": string,"display_name": string,"grade": string,"home_station_id": string | null,"id": string,"institution_id": string,"pensum_pct": number | null,"shift_model": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"display_name": string,"grade": string,"home_station_id"?: string | null,"id"?: string,"institution_id": string,"pensum_pct"?: number | null,"shift_model"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"display_name"?: string,"grade"?: string,"home_station_id"?: string | null,"id"?: string,"institution_id"?: string,"pensum_pct"?: number | null,"shift_model"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_staff_home_station_id_institution_id_fkey"
      columns: ["home_station_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_stations"
      referencedColumns: ["id","institution_id"]
    },{
      foreignKeyName: "institution_staff_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    }
                  ]
                },"institution_staff_wishes": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"institution_id": string,"kind": string,"shift_type_id": string | null,"staff_id": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"institution_id": string,"kind": string,"shift_type_id"?: string | null,"staff_id": string,"weekday": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"institution_id"?: string,"kind"?: string,"shift_type_id"?: string | null,"staff_id"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_staff_wishes_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "institution_staff_wishes_shift_type_id_institution_id_fkey"
      columns: ["shift_type_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_shift_types"
      referencedColumns: ["id","institution_id"]
    },{
      foreignKeyName: "institution_staff_wishes_staff_id_institution_id_fkey"
      columns: ["staff_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_staff"
      referencedColumns: ["id","institution_id"]
    }
                  ]
                },"institution_staffing_rules": {
                  Row: {
                    "example": boolean,"institution_id": string,"required_grade": string | null,"required_grade_count": number,"required_total": number,"shift_type_id": string,"station_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "example"?: boolean,"institution_id": string,"required_grade"?: string | null,"required_grade_count"?: number,"required_total": number,"shift_type_id": string,"station_id": string
                  }
                  Update: {
                    "example"?: boolean,"institution_id"?: string,"required_grade"?: string | null,"required_grade_count"?: number,"required_total"?: number,"shift_type_id"?: string,"station_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_staffing_rules_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "institution_staffing_rules_shift_type_id_institution_id_fkey"
      columns: ["shift_type_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_shift_types"
      referencedColumns: ["id","institution_id"]
    },{
      foreignKeyName: "institution_staffing_rules_station_id_institution_id_fkey"
      columns: ["station_id","institution_id"]
isOneToOne: false
      referencedRelation: "institution_stations"
      referencedColumns: ["id","institution_id"]
    }
                  ]
                },"institution_stations": {
                  Row: {
                    "created_at": string,"id": string,"institution_id": string,"name": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"institution_id": string,"name": string,"sort"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"institution_id"?: string,"name"?: string,"sort"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "institution_stations_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    }
                  ]
                },"institutions": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"kind": string,"max_consecutive_days": number,"min_rest_hours": number,"monthly_target_deviation_hours": number | null,"order_postcode": string | null,"simulation": boolean,"weekly_target_hours": number | null,"work_days_per_week": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"id"?: string,"kind": string,"max_consecutive_days"?: number,"min_rest_hours"?: number,"monthly_target_deviation_hours"?: number | null,"order_postcode"?: string | null,"simulation"?: boolean,"weekly_target_hours"?: number | null,"work_days_per_week"?: number
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"kind"?: string,"max_consecutive_days"?: number,"min_rest_hours"?: number,"monthly_target_deviation_hours"?: number | null,"order_postcode"?: string | null,"simulation"?: boolean,"weekly_target_hours"?: number | null,"work_days_per_week"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "institutions_order_postcode_fkey"
      columns: ["order_postcode"]
isOneToOne: false
      referencedRelation: "postcodes"
      referencedColumns: ["postcode"]
    }
                  ]
                },"invoice_time_tolerances": {
                  Row: {
                    "created_at": string,"key": string,"lca_ref": string,"tolerance_minutes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"key": string,"lca_ref": string,"tolerance_minutes": number
                  }
                  Update: {
                    "created_at"?: string,"key"?: string,"lca_ref"?: string,"tolerance_minutes"?: number
                  }
                  Relationships: [
                    
                  ]
                },"match_candidates": {
                  Row: {
                    "created_at": string,"distance_km": number | null,"fit_score": number,"id": string,"matching_request_id": string | null,"open_slots": number | null,"organization_id": string,"reasons": (string)[] | null,"status": string,"team_id": string | null,"utilization": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"distance_km"?: number | null,"fit_score"?: number,"id"?: string,"matching_request_id"?: string | null,"open_slots"?: number | null,"organization_id": string,"reasons"?: (string)[] | null,"status"?: string,"team_id"?: string | null,"utilization"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"distance_km"?: number | null,"fit_score"?: number,"id"?: string,"matching_request_id"?: string | null,"open_slots"?: number | null,"organization_id"?: string,"reasons"?: (string)[] | null,"status"?: string,"team_id"?: string | null,"utilization"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_candidates_matching_request_id_fkey"
      columns: ["matching_request_id"]
isOneToOne: false
      referencedRelation: "matching_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_candidates_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_candidates_request_same_org"
      columns: ["matching_request_id","organization_id"]
isOneToOne: false
      referencedRelation: "matching_requests"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "match_candidates_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_candidates_team_same_org"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"matching_requests": {
                  Row: {
                    "case_id": string | null,"created_at": string,"first_refusal_until": string | null,"id": string,"notes": string | null,"organization_id": string,"preferred_team_id": string | null,"referral_type": string | null,"referrer_requested_start": string | null,"region": string,"request_title": string,"required_qualification": string | null,"required_services": (string)[] | null,"required_services_changed_at": string | null,"required_services_source": string | null,"response_due_at": string | null,"selected_team_id": string | null,"status": string,"urgency": string,"urgency_source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "case_id"?: string | null,"created_at"?: string,"first_refusal_until"?: string | null,"id"?: string,"notes"?: string | null,"organization_id": string,"preferred_team_id"?: string | null,"referral_type"?: string | null,"referrer_requested_start"?: string | null,"region": string,"request_title": string,"required_qualification"?: string | null,"required_services"?: (string)[] | null,"required_services_changed_at"?: string | null,"required_services_source"?: string | null,"response_due_at"?: string | null,"selected_team_id"?: string | null,"status"?: string,"urgency": string,"urgency_source"?: string
                  }
                  Update: {
                    "case_id"?: string | null,"created_at"?: string,"first_refusal_until"?: string | null,"id"?: string,"notes"?: string | null,"organization_id"?: string,"preferred_team_id"?: string | null,"referral_type"?: string | null,"referrer_requested_start"?: string | null,"region"?: string,"request_title"?: string,"required_qualification"?: string | null,"required_services"?: (string)[] | null,"required_services_changed_at"?: string | null,"required_services_source"?: string | null,"response_due_at"?: string | null,"selected_team_id"?: string | null,"status"?: string,"urgency"?: string,"urgency_source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "matching_requests_case_id_fkey"
      columns: ["case_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matching_requests_case_same_org"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "matching_requests_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matching_requests_preferred_same_org"
      columns: ["preferred_team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "matching_requests_selected_team_id_fkey"
      columns: ["selected_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matching_requests_team_same_org"
      columns: ["selected_team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"member_absences": {
                  Row: {
                    "absence_group": string,"created_at": string,"ends_at": string,"id": string,"organization_id": string,"recorded_by": string,"starts_at": string,"team_id": string,"user_id": string,"withdrawn_at": string | null,"withdrawn_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "absence_group": string,"created_at"?: string,"ends_at": string,"id"?: string,"organization_id": string,"recorded_by": string,"starts_at": string,"team_id": string,"user_id": string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Update: {
                    "absence_group"?: string,"created_at"?: string,"ends_at"?: string,"id"?: string,"organization_id"?: string,"recorded_by"?: string,"starts_at"?: string,"team_id"?: string,"user_id"?: string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_absences_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_absences_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"member_access_events": {
                  Row: {
                    "actor_id": string,"created_at": string,"id": string,"kind": string,"organization_id": string,"reason_code": string,"seq": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"created_at"?: string,"id"?: string,"kind": string,"organization_id": string,"reason_code": string,"seq"?: never,"user_id": string
                  }
                  Update: {
                    "actor_id"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"organization_id"?: string,"reason_code"?: string,"seq"?: never,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_access_events_organization_id_user_id_fkey"
      columns: ["organization_id","user_id"]
isOneToOne: false
      referencedRelation: "organization_memberships"
      referencedColumns: ["organization_id","user_id"]
    }
                  ]
                },"member_contract_events": {
                  Row: {
                    "actor_id": string,"created_at": string,"end_date": string | null,"id": string,"organization_id": string,"seq": number,"start_date": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"created_at"?: string,"end_date"?: string | null,"id"?: string,"organization_id": string,"seq"?: never,"start_date"?: string | null,"user_id": string
                  }
                  Update: {
                    "actor_id"?: string,"created_at"?: string,"end_date"?: string | null,"id"?: string,"organization_id"?: string,"seq"?: never,"start_date"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_contract_events_organization_id_user_id_fkey"
      columns: ["organization_id","user_id"]
isOneToOne: false
      referencedRelation: "organization_memberships"
      referencedColumns: ["organization_id","user_id"]
    }
                  ]
                },"member_invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_user": string | null,"created_at": string,"display_name": string,"email": string,"expires_at": string,"id": string,"invited_by": string,"organization_id": string,"qualification": string | null,"revoked_at": string | null,"role": string,"team_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_user"?: string | null,"created_at"?: string,"display_name": string,"email": string,"expires_at"?: string,"id"?: string,"invited_by": string,"organization_id": string,"qualification"?: string | null,"revoked_at"?: string | null,"role": string,"team_id"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_user"?: string | null,"created_at"?: string,"display_name"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string,"organization_id"?: string,"qualification"?: string | null,"revoked_at"?: string | null,"role"?: string,"team_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_invitations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_invitations_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"member_profiles": {
                  Row: {
                    "display_name": string,"id": string,"organization_id": string,"updated_at": string,"updated_by": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "display_name": string,"id"?: string,"organization_id": string,"updated_at"?: string,"updated_by"?: string | null,"user_id": string
                  }
                  Update: {
                    "display_name"?: string,"id"?: string,"organization_id"?: string,"updated_at"?: string,"updated_by"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_profiles_organization_id_user_id_fkey"
      columns: ["organization_id","user_id"]
isOneToOne: true
      referencedRelation: "organization_memberships"
      referencedColumns: ["organization_id","user_id"]
    }
                  ]
                },"member_qualification_evidence": {
                  Row: {
                    "created_at": string,"grade": string | null,"id": string,"organization_id": string,"recorded_by": string | null,"requirement": string,"seq": number,"state": string,"synthetic": boolean,"user_id": string,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"grade"?: string | null,"id"?: string,"organization_id": string,"recorded_by"?: string | null,"requirement": string,"seq"?: never,"state": string,"synthetic"?: boolean,"user_id": string,"valid_until"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"grade"?: string | null,"id"?: string,"organization_id"?: string,"recorded_by"?: string | null,"requirement"?: string,"seq"?: never,"state"?: string,"synthetic"?: boolean,"user_id"?: string,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_qualification_evidence_organization_id_user_id_fkey"
      columns: ["organization_id","user_id"]
isOneToOne: false
      referencedRelation: "organization_memberships"
      referencedColumns: ["organization_id","user_id"]
    }
                  ]
                },"order_declines": {
                  Row: {
                    "declined_at": string,"declined_by": string,"id": string,"order_id": string,"organization_id": string,"round": number,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "declined_at"?: string,"declined_by": string,"id"?: string,"order_id": string,"organization_id": string,"round": number,"team_id": string
                  }
                  Update: {
                    "declined_at"?: string,"declined_by"?: string,"id"?: string,"order_id"?: string,"organization_id"?: string,"round"?: number,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_declines_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "partner_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_declines_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_declines_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"order_exclusions": {
                  Row: {
                    "created_at": string,"id": string,"order_id": string,"organization_id": string,"reason": string,"round": number,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"order_id": string,"organization_id": string,"reason": string,"round"?: number,"team_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"order_id"?: string,"organization_id"?: string,"reason"?: string,"round"?: number,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_exclusions_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "partner_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_exclusions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_exclusions_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"order_offers": {
                  Row: {
                    "created_at": string,"distance_km": number,"id": string,"limit_km": number,"order_id": string,"organization_id": string,"round": number,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"distance_km": number,"id"?: string,"limit_km": number,"order_id": string,"organization_id": string,"round"?: number,"team_id": string
                  }
                  Update: {
                    "created_at"?: string,"distance_km"?: number,"id"?: string,"limit_km"?: number,"order_id"?: string,"organization_id"?: string,"round"?: number,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_offers_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "partner_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_offers_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_offers_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"order_take_prices": {
                  Row: {
                    "currency": string,"organization_id": string,"price_id": string | null,"price_per_hour": number | null,"recorded_at": string,"take_id": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "currency"?: string,"organization_id": string,"price_id"?: string | null,"price_per_hour"?: number | null,"recorded_at"?: string,"take_id": string,"team_id": string
                  }
                  Update: {
                    "currency"?: string,"organization_id"?: string,"price_id"?: string | null,"price_per_hour"?: number | null,"recorded_at"?: string,"take_id"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_take_prices_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_take_prices_price_id_fkey"
      columns: ["price_id"]
isOneToOne: false
      referencedRelation: "team_prices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_take_prices_take_id_fkey"
      columns: ["take_id"]
isOneToOne: true
      referencedRelation: "order_takes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_take_prices_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"order_takes": {
                  Row: {
                    "acknowledged_at": string | null,"id": string,"member_id": string,"order_id": string,"organization_id": string,"release_reason": string | null,"released_at": string | null,"released_by": string | null,"round": number,"taken_at": string,"taken_by": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string | null,"id"?: string,"member_id": string,"order_id": string,"organization_id": string,"release_reason"?: string | null,"released_at"?: string | null,"released_by"?: string | null,"round": number,"taken_at"?: string,"taken_by": string,"team_id": string
                  }
                  Update: {
                    "acknowledged_at"?: string | null,"id"?: string,"member_id"?: string,"order_id"?: string,"organization_id"?: string,"release_reason"?: string | null,"released_at"?: string | null,"released_by"?: string | null,"round"?: number,"taken_at"?: string,"taken_by"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_takes_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "partner_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_takes_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_takes_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_memberships": {
                  Row: {
                    "created_at": string,"organization_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"organization_id": string,"role": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"organization_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_memberships_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_push_settings": {
                  Row: {
                    "enabled": boolean,"enabled_since": string | null,"id": string,"organization_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled"?: boolean,"enabled_since"?: string | null,"id"?: string,"organization_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "enabled"?: boolean,"enabled_since"?: string | null,"id"?: string,"organization_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_push_settings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_watched_hours": {
                  Row: {
                    "created_at": string,"created_by": string | null,"ends": string,"id": string,"organization_id": string,"starts": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"ends": string,"id"?: string,"organization_id": string,"starts": string,"weekday": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"ends"?: string,"id"?: string,"organization_id"?: string,"starts"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_watched_hours_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"simulation": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"simulation"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"simulation"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"partner_requests": {
                  Row: {
                    "activity_tags": (string)[] | null,"city": string | null,"client_account_id": string | null,"confirmed_at": string | null,"confirmed_by": string | null,"converted_case_id": string | null,"created_at": string,"ends_at": string | null,"grade": string | null,"id": string,"need_summary": string,"notes": string | null,"order_kind": string | null,"organization_id": string,"partner_name": string,"partner_type": string | null,"pause_ends_at": string | null,"pause_starts_at": string | null,"postcode": string | null,"radius_km": number | null,"referrer_requested_start": string | null,"region": string,"request_title": string,"requested_services": (string)[] | null,"required_tags": (string)[] | null,"shift_label": string | null,"starts_at": string | null,"status": string,"time_info": string | null,"urgency": string | null,"urgency_source": string,"withdrawn_at": string | null,"withdrawn_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_tags"?: (string)[] | null,"city"?: string | null,"client_account_id"?: string | null,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"converted_case_id"?: string | null,"created_at"?: string,"ends_at"?: string | null,"grade"?: string | null,"id"?: string,"need_summary": string,"notes"?: string | null,"order_kind"?: string | null,"organization_id": string,"partner_name": string,"partner_type"?: string | null,"pause_ends_at"?: string | null,"pause_starts_at"?: string | null,"postcode"?: string | null,"radius_km"?: number | null,"referrer_requested_start"?: string | null,"region": string,"request_title": string,"requested_services"?: (string)[] | null,"required_tags"?: (string)[] | null,"shift_label"?: string | null,"starts_at"?: string | null,"status"?: string,"time_info"?: string | null,"urgency"?: string | null,"urgency_source"?: string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Update: {
                    "activity_tags"?: (string)[] | null,"city"?: string | null,"client_account_id"?: string | null,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"converted_case_id"?: string | null,"created_at"?: string,"ends_at"?: string | null,"grade"?: string | null,"id"?: string,"need_summary"?: string,"notes"?: string | null,"order_kind"?: string | null,"organization_id"?: string,"partner_name"?: string,"partner_type"?: string | null,"pause_ends_at"?: string | null,"pause_starts_at"?: string | null,"postcode"?: string | null,"radius_km"?: number | null,"referrer_requested_start"?: string | null,"region"?: string,"request_title"?: string,"requested_services"?: (string)[] | null,"required_tags"?: (string)[] | null,"shift_label"?: string | null,"starts_at"?: string | null,"status"?: string,"time_info"?: string | null,"urgency"?: string | null,"urgency_source"?: string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "partner_requests_case_same_org"
      columns: ["converted_case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "partner_requests_client_account_same_org"
      columns: ["client_account_id","organization_id"]
isOneToOne: false
      referencedRelation: "client_accounts"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "partner_requests_converted_case_id_fkey"
      columns: ["converted_case_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_requests_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_requests_postcode_fkey"
      columns: ["postcode"]
isOneToOne: false
      referencedRelation: "postcodes"
      referencedColumns: ["postcode"]
    }
                  ]
                },"plan_slot_skips": {
                  Row: {
                    "actor_id": string | null,"case_id": string,"created_at": string,"id": string,"organization_id": string,"slot_date": string,"slot_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"case_id": string,"created_at"?: string,"id"?: string,"organization_id": string,"slot_date": string,"slot_start": string
                  }
                  Update: {
                    "actor_id"?: string | null,"case_id"?: string,"created_at"?: string,"id"?: string,"organization_id"?: string,"slot_date"?: string,"slot_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_slot_skips_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"postcode_distances": {
                  Row: {
                    "distance_km": number,"from_postcode": string,"source": string,"source_version": string,"to_postcode": string
                  }
                  ComputedFields: never
                  Insert: {
                    "distance_km": number,"from_postcode": string,"source": string,"source_version": string,"to_postcode": string
                  }
                  Update: {
                    "distance_km"?: number,"from_postcode"?: string,"source"?: string,"source_version"?: string,"to_postcode"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "postcode_distances_from_postcode_fkey"
      columns: ["from_postcode"]
isOneToOne: false
      referencedRelation: "postcodes"
      referencedColumns: ["postcode"]
    },{
      foreignKeyName: "postcode_distances_to_postcode_fkey"
      columns: ["to_postcode"]
isOneToOne: false
      referencedRelation: "postcodes"
      referencedColumns: ["postcode"]
    }
                  ]
                },"postcodes": {
                  Row: {
                    "place_name": string,"postcode": string,"region_name": string,"source": string,"source_version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "place_name": string,"postcode": string,"region_name": string,"source": string,"source_version": string
                  }
                  Update: {
                    "place_name"?: string,"postcode"?: string,"region_name"?: string,"source"?: string,"source_version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth_secret": string,"claimed_at": string | null,"created_at": string,"endpoint": string,"id": string,"last_result": string | null,"last_sent_at": string | null,"organization_id": string,"p256dh": string,"test_requested_at": string | null,"user_id": string,"vendor": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth_secret": string,"claimed_at"?: string | null,"created_at"?: string,"endpoint": string,"id"?: string,"last_result"?: string | null,"last_sent_at"?: string | null,"organization_id": string,"p256dh": string,"test_requested_at"?: string | null,"user_id": string,"vendor": string
                  }
                  Update: {
                    "auth_secret"?: string,"claimed_at"?: string | null,"created_at"?: string,"endpoint"?: string,"id"?: string,"last_result"?: string | null,"last_sent_at"?: string | null,"organization_id"?: string,"p256dh"?: string,"test_requested_at"?: string | null,"user_id"?: string,"vendor"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "push_subscriptions_vendor_fkey"
      columns: ["vendor"]
isOneToOne: false
      referencedRelation: "push_vendors"
      referencedColumns: ["vendor"]
    }
                  ]
                },"push_vendors": {
                  Row: {
                    "country": string,"dpf_read_on": string | null,"dpf_swiss_status": string | null,"hosts_exact": (string)[],"hosts_suffix": (string)[],"legal_entity": string,"vendor": string
                  }
                  ComputedFields: never
                  Insert: {
                    "country": string,"dpf_read_on"?: string | null,"dpf_swiss_status"?: string | null,"hosts_exact"?: (string)[],"hosts_suffix"?: (string)[],"legal_entity": string,"vendor": string
                  }
                  Update: {
                    "country"?: string,"dpf_read_on"?: string | null,"dpf_swiss_status"?: string | null,"hosts_exact"?: (string)[],"hosts_suffix"?: (string)[],"legal_entity"?: string,"vendor"?: string
                  }
                  Relationships: [
                    
                  ]
                },"qual_activities": {
                  Row: {
                    "code": string,"klv": string | null,"label_de": string,"parent": string | null,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"klv"?: string | null,"label_de": string,"parent"?: string | null,"sort": number
                  }
                  Update: {
                    "code"?: string,"klv"?: string | null,"label_de"?: string,"parent"?: string | null,"sort"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "qual_activities_parent_fkey"
      columns: ["parent"]
isOneToOne: false
      referencedRelation: "qual_activities"
      referencedColumns: ["code"]
    }
                  ]
                },"qual_delegation_revocations": {
                  Row: {
                    "created_at": string,"delegation_id": string,"id": string,"organization_id": string,"revoked_by": string,"seq": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"delegation_id": string,"id"?: string,"organization_id": string,"revoked_by": string,"seq"?: never
                  }
                  Update: {
                    "created_at"?: string,"delegation_id"?: string,"id"?: string,"organization_id"?: string,"revoked_by"?: string,"seq"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "qual_delegation_revocations_delegation_id_fkey"
      columns: ["delegation_id"]
isOneToOne: true
      referencedRelation: "qual_delegations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qual_delegation_revocations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"qual_delegations": {
                  Row: {
                    "activity_code": string,"case_id": string,"conditions": string | null,"created_at": string,"delegate_id": string,"delegator_id": string,"id": string,"instructed_on": string,"matrix_version": string,"organization_id": string,"seq": number,"supervisor_id": string,"team_id": string,"valid_from": string,"valid_until": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_code": string,"case_id": string,"conditions"?: string | null,"created_at"?: string,"delegate_id": string,"delegator_id": string,"id"?: string,"instructed_on": string,"matrix_version": string,"organization_id": string,"seq"?: never,"supervisor_id": string,"team_id": string,"valid_from": string,"valid_until": string
                  }
                  Update: {
                    "activity_code"?: string,"case_id"?: string,"conditions"?: string | null,"created_at"?: string,"delegate_id"?: string,"delegator_id"?: string,"id"?: string,"instructed_on"?: string,"matrix_version"?: string,"organization_id"?: string,"seq"?: never,"supervisor_id"?: string,"team_id"?: string,"valid_from"?: string,"valid_until"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "qual_delegations_activity_code_fkey"
      columns: ["activity_code"]
isOneToOne: false
      referencedRelation: "qual_activities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "qual_delegations_case_id_fkey"
      columns: ["case_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qual_delegations_matrix_version_fkey"
      columns: ["matrix_version"]
isOneToOne: false
      referencedRelation: "qual_matrix_versions"
      referencedColumns: ["version"]
    },{
      foreignKeyName: "qual_delegations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qual_delegations_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"qual_matrix_cells": {
                  Row: {
                    "activity_code": string,"grade": string,"open_question": string | null,"requires": (string)[],"source": string,"status": string,"value": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_code": string,"grade": string,"open_question"?: string | null,"requires"?: (string)[],"source": string,"status": string,"value": string,"version": string
                  }
                  Update: {
                    "activity_code"?: string,"grade"?: string,"open_question"?: string | null,"requires"?: (string)[],"source"?: string,"status"?: string,"value"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "qual_matrix_cells_activity_code_fkey"
      columns: ["activity_code"]
isOneToOne: false
      referencedRelation: "qual_activities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "qual_matrix_cells_version_fkey"
      columns: ["version"]
isOneToOne: false
      referencedRelation: "qual_matrix_versions"
      referencedColumns: ["version"]
    }
                  ]
                },"qual_matrix_versions": {
                  Row: {
                    "created_at": string,"source": string,"status": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"source": string,"status": string,"version": string
                  }
                  Update: {
                    "created_at"?: string,"source"?: string,"status"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"quality_event_log": {
                  Row: {
                    "access_seq": number | null,"actor_id": string,"created_at": string,"event_id": string,"from_status": string | null,"id": number,"idempotency_key": string,"note": string | null,"organization_id": string,"to_status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access_seq"?: number | null,"actor_id": string,"created_at"?: string,"event_id": string,"from_status"?: string | null,"id"?: never,"idempotency_key": string,"note"?: string | null,"organization_id": string,"to_status": string
                  }
                  Update: {
                    "access_seq"?: number | null,"actor_id"?: string,"created_at"?: string,"event_id"?: string,"from_status"?: string | null,"id"?: never,"idempotency_key"?: string,"note"?: string | null,"organization_id"?: string,"to_status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quality_event_log_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "quality_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quality_event_log_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"quality_event_types": {
                  Row: {
                    "active": boolean,"approved_by": string,"code": string,"label": string,"serious_default": boolean,"sets_hold": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"approved_by": string,"code": string,"label": string,"serious_default": boolean,"sets_hold": boolean
                  }
                  Update: {
                    "active"?: boolean,"approved_by"?: string,"code"?: string,"label"?: string,"serious_default"?: boolean,"sets_hold"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"quality_events": {
                  Row: {
                    "author_id": string | null,"case_id": string | null,"closed_at": string | null,"closing_note": string | null,"created_at": string,"description": string | null,"event_type": string,"id": string,"occurred_at": string | null,"organization_id": string,"owner_id": string | null,"severity": string,"status": string,"team_id": string | null,"title": string,"visit_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"case_id"?: string | null,"closed_at"?: string | null,"closing_note"?: string | null,"created_at"?: string,"description"?: string | null,"event_type": string,"id"?: string,"occurred_at"?: string | null,"organization_id": string,"owner_id"?: string | null,"severity": string,"status"?: string,"team_id"?: string | null,"title": string,"visit_id"?: string | null
                  }
                  Update: {
                    "author_id"?: string | null,"case_id"?: string | null,"closed_at"?: string | null,"closing_note"?: string | null,"created_at"?: string,"description"?: string | null,"event_type"?: string,"id"?: string,"occurred_at"?: string | null,"organization_id"?: string,"owner_id"?: string | null,"severity"?: string,"status"?: string,"team_id"?: string | null,"title"?: string,"visit_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quality_events_case_id_fkey"
      columns: ["case_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quality_events_case_same_org"
      columns: ["case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "quality_events_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quality_events_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quality_events_team_same_org"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "quality_events_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quality_events_visit_same_org"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"quality_holds": {
                  Row: {
                    "event_id": string | null,"id": string,"idempotency_key": string,"lift_reason": string | null,"lifted_at": string | null,"lifted_by": string | null,"organization_id": string,"reason": string,"set_at": string,"set_by": string,"team_id": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id"?: string | null,"id"?: string,"idempotency_key": string,"lift_reason"?: string | null,"lifted_at"?: string | null,"lifted_by"?: string | null,"organization_id": string,"reason": string,"set_at"?: string,"set_by": string,"team_id": string,"visit_id": string
                  }
                  Update: {
                    "event_id"?: string | null,"id"?: string,"idempotency_key"?: string,"lift_reason"?: string | null,"lifted_at"?: string | null,"lifted_by"?: string | null,"organization_id"?: string,"reason"?: string,"set_at"?: string,"set_by"?: string,"team_id"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quality_holds_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "quality_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quality_holds_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quality_holds_team_id_organization_id_fkey"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "quality_holds_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"referral_links": {
                  Row: {
                    "actor_id": string,"created_at": string,"id": string,"idempotency_key": string,"kind": string,"linked_case_id": string,"new_case_id": string | null,"organization_id": string,"partner_request_id": string,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"created_at"?: string,"id"?: string,"idempotency_key": string,"kind": string,"linked_case_id": string,"new_case_id"?: string | null,"organization_id": string,"partner_request_id": string,"reason": string
                  }
                  Update: {
                    "actor_id"?: string,"created_at"?: string,"id"?: string,"idempotency_key"?: string,"kind"?: string,"linked_case_id"?: string,"new_case_id"?: string | null,"organization_id"?: string,"partner_request_id"?: string,"reason"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "referral_links_linked_case_id_organization_id_fkey"
      columns: ["linked_case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "referral_links_new_case_id_organization_id_fkey"
      columns: ["new_case_id","organization_id"]
isOneToOne: false
      referencedRelation: "cases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "referral_links_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "referral_links_partner_request_id_fkey"
      columns: ["partner_request_id"]
isOneToOne: true
      referencedRelation: "partner_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"region_legacy_values": {
                  Row: {
                    "first_seen_at": string,"id": string,"legacy_value": string,"mapped_at": string | null,"mapped_by": string | null,"mapping_kind": string | null,"organization_id": string,"region_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "first_seen_at"?: string,"id"?: string,"legacy_value": string,"mapped_at"?: string | null,"mapped_by"?: string | null,"mapping_kind"?: string | null,"organization_id": string,"region_id"?: string | null
                  }
                  Update: {
                    "first_seen_at"?: string,"id"?: string,"legacy_value"?: string,"mapped_at"?: string | null,"mapped_by"?: string | null,"mapping_kind"?: string | null,"organization_id"?: string,"region_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "region_legacy_values_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "region_legacy_values_region_id_organization_id_fkey"
      columns: ["region_id","organization_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"regions": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string,"organization_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"organization_id": string,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"organization_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "regions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"report_draft_stop_rules": {
                  Row: {
                    "agent_key": string,"cra_ref": string,"created_at": string,"stop_min_decided": number,"stop_share": number,"stop_window_days": number
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_key": string,"cra_ref": string,"created_at"?: string,"stop_min_decided": number,"stop_share": number,"stop_window_days": number
                  }
                  Update: {
                    "agent_key"?: string,"cra_ref"?: string,"created_at"?: string,"stop_min_decided"?: number,"stop_share"?: number,"stop_window_days"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "report_draft_stop_rules_agent_key_fkey"
      columns: ["agent_key"]
isOneToOne: true
      referencedRelation: "ai_agent_definitions"
      referencedColumns: ["key"]
    }
                  ]
                },"response_deadlines": {
                  Row: {
                    "amount": number,"id": string,"organization_id": string | null,"referral_type": string,"unit": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"id"?: string,"organization_id"?: string | null,"referral_type": string,"unit": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"id"?: string,"organization_id"?: string | null,"referral_type"?: string,"unit"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "response_deadlines_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"return_settings": {
                  Row: {
                    "first_refusal_hours_discharge": number,"first_refusal_hours_other": number,"id": string,"link_closed_days": number,"organization_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "first_refusal_hours_discharge": number,"first_refusal_hours_other": number,"id"?: string,"link_closed_days": number,"organization_id"?: string | null
                  }
                  Update: {
                    "first_refusal_hours_discharge"?: number,"first_refusal_hours_other"?: number,"id"?: string,"link_closed_days"?: number,"organization_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "return_settings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"safety_alert_categories": {
                  Row: {
                    "active_from": string,"approval_ref": string | null,"class": string,"code": string,"created_at": string,"help_text": string | null,"id": string,"label": string,"refuses_codes": boolean,"source": string,"version": number,"withdrawn": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "active_from": string,"approval_ref"?: string | null,"class": string,"code": string,"created_at"?: string,"help_text"?: string | null,"id"?: string,"label": string,"refuses_codes"?: boolean,"source": string,"version": number,"withdrawn"?: boolean
                  }
                  Update: {
                    "active_from"?: string,"approval_ref"?: string | null,"class"?: string,"code"?: string,"created_at"?: string,"help_text"?: string | null,"id"?: string,"label"?: string,"refuses_codes"?: boolean,"source"?: string,"version"?: number,"withdrawn"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"safety_signals": {
                  Row: {
                    "created_at": string,"ended_at": string | null,"escalated_at": string | null,"exception_key": string,"id": string,"organization_id": string,"outside_none_at": string | null,"p1_at": string,"signal_kind": string,"taken_at": string | null,"taken_by": string | null,"team_id": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ended_at"?: string | null,"escalated_at"?: string | null,"exception_key": string,"id"?: string,"organization_id": string,"outside_none_at"?: string | null,"p1_at": string,"signal_kind": string,"taken_at"?: string | null,"taken_by"?: string | null,"team_id": string,"visit_id": string
                  }
                  Update: {
                    "created_at"?: string,"ended_at"?: string | null,"escalated_at"?: string | null,"exception_key"?: string,"id"?: string,"organization_id"?: string,"outside_none_at"?: string | null,"p1_at"?: string,"signal_kind"?: string,"taken_at"?: string | null,"taken_by"?: string | null,"team_id"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "safety_signals_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "safety_signals_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"signal_deliveries": {
                  Row: {
                    "created_at": string,"id": string,"organization_id": string,"reason": string,"recipient_id": string,"signal_id": string,"signal_kind": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"organization_id": string,"reason": string,"recipient_id": string,"signal_id": string,"signal_kind": string,"visit_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"organization_id"?: string,"reason"?: string,"recipient_id"?: string,"signal_id"?: string,"signal_kind"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "signal_deliveries_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "signal_deliveries_signal_id_fkey"
      columns: ["signal_id"]
isOneToOne: false
      referencedRelation: "safety_signals"
      referencedColumns: ["id"]
    }
                  ]
                },"signal_outside_deliveries": {
                  Row: {
                    "claimed_at": string | null,"decided_at": string,"failure": string | null,"id": string,"organization_id": string,"recipient_id": string,"result": string,"sent_at": string | null,"signal_id": string,"tapped_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "claimed_at"?: string | null,"decided_at"?: string,"failure"?: string | null,"id": string,"organization_id": string,"recipient_id": string,"result": string,"sent_at"?: string | null,"signal_id": string,"tapped_at"?: string | null
                  }
                  Update: {
                    "claimed_at"?: string | null,"decided_at"?: string,"failure"?: string | null,"id"?: string,"organization_id"?: string,"recipient_id"?: string,"result"?: string,"sent_at"?: string | null,"signal_id"?: string,"tapped_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "signal_outside_deliveries_id_fkey"
      columns: ["id"]
isOneToOne: true
      referencedRelation: "signal_deliveries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "signal_outside_deliveries_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "signal_outside_deliveries_signal_id_fkey"
      columns: ["signal_id"]
isOneToOne: false
      referencedRelation: "safety_signals"
      referencedColumns: ["id"]
    }
                  ]
                },"signal_takes": {
                  Row: {
                    "access_seq": number | null,"id": string,"organization_id": string,"qualification": string | null,"signal_id": string,"stops_escalation": boolean,"taken_at": string,"taker_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access_seq"?: number | null,"id"?: string,"organization_id": string,"qualification"?: string | null,"signal_id": string,"stops_escalation": boolean,"taken_at"?: string,"taker_id": string
                  }
                  Update: {
                    "access_seq"?: number | null,"id"?: string,"organization_id"?: string,"qualification"?: string | null,"signal_id"?: string,"stops_escalation"?: boolean,"taken_at"?: string,"taker_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "signal_takes_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "signal_takes_signal_id_fkey"
      columns: ["signal_id"]
isOneToOne: false
      referencedRelation: "safety_signals"
      referencedColumns: ["id"]
    }
                  ]
                },"tariff_rates": {
                  Row: {
                    "amount": number,"category": string | null,"id": string,"payer": string,"region": string,"source": string,"unit": string,"valid_from": string,"valid_to": string | null,"validated": boolean,"validation_note": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category"?: string | null,"id"?: string,"payer": string,"region": string,"source": string,"unit": string,"valid_from": string,"valid_to"?: string | null,"validated"?: boolean,"validation_note"?: string | null,"version": string
                  }
                  Update: {
                    "amount"?: number,"category"?: string | null,"id"?: string,"payer"?: string,"region"?: string,"source"?: string,"unit"?: string,"valid_from"?: string,"valid_to"?: string | null,"validated"?: boolean,"validation_note"?: string | null,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"team_admission_events": {
                  Row: {
                    "actor_id": string,"created_at": string,"id": string,"kind": Database["public"]['Enums']["team_admission_event_kind"],"organization_id": string,"proposal_id": string,"reason": Database["public"]['Enums']["team_admission_objection"] | null,"seq": number,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["team_admission_event_kind"],"organization_id": string,"proposal_id": string,"reason"?: Database["public"]['Enums']["team_admission_objection"] | null,"seq"?: never,"team_id": string
                  }
                  Update: {
                    "actor_id"?: string,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["team_admission_event_kind"],"organization_id"?: string,"proposal_id"?: string,"reason"?: Database["public"]['Enums']["team_admission_objection"] | null,"seq"?: never,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_admission_events_proposal_id_fkey"
      columns: ["proposal_id"]
isOneToOne: false
      referencedRelation: "team_admission_proposals"
      referencedColumns: ["id"]
    }
                  ]
                },"team_admission_proposals": {
                  Row: {
                    "created_at": string,"id": string,"organization_id": string,"proposed_by": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"organization_id": string,"proposed_by": string,"team_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"organization_id"?: string,"proposed_by"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_admission_proposals_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_admission_proposals_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"team_admission_settings": {
                  Row: {
                    "enabled": boolean,"id": string,"organization_id": string,"updated_at": string,"updated_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled"?: boolean,"id"?: string,"organization_id": string,"updated_at"?: string,"updated_by": string
                  }
                  Update: {
                    "enabled"?: boolean,"id"?: string,"organization_id"?: string,"updated_at"?: string,"updated_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_admission_settings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"team_candidates": {
                  Row: {
                    "claimed_qualification": string,"display_name": string,"id": string,"organization_id": string,"pensum_band": string,"proposal_id": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "claimed_qualification": string,"display_name": string,"id"?: string,"organization_id": string,"pensum_band": string,"proposal_id": string,"team_id": string
                  }
                  Update: {
                    "claimed_qualification"?: string,"display_name"?: string,"id"?: string,"organization_id"?: string,"pensum_band"?: string,"proposal_id"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_candidates_proposal_id_fkey"
      columns: ["proposal_id"]
isOneToOne: true
      referencedRelation: "team_admission_proposals"
      referencedColumns: ["id"]
    }
                  ]
                },"team_day_proposal_settings": {
                  Row: {
                    "enabled": boolean,"id": string,"organization_id": string,"switched_on_at": string | null,"team_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled"?: boolean,"id"?: string,"organization_id": string,"switched_on_at"?: string | null,"team_id": string,"updated_at"?: string
                  }
                  Update: {
                    "enabled"?: boolean,"id"?: string,"organization_id"?: string,"switched_on_at"?: string | null,"team_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_day_proposal_settings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_day_proposal_settings_team_id_fkey"
      columns: ["team_id"]
isOneToOne: true
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"team_decisions": {
                  Row: {
                    "actor_id": string,"case_id": string | null,"decided_at": string,"decision": string,"id": string,"idempotency_key": string,"matching_request_id": string,"organization_id": string,"reason": string | null,"reason_code": string | null,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"case_id"?: string | null,"decided_at"?: string,"decision": string,"id"?: string,"idempotency_key": string,"matching_request_id": string,"organization_id": string,"reason"?: string | null,"reason_code"?: string | null,"team_id": string
                  }
                  Update: {
                    "actor_id"?: string,"case_id"?: string | null,"decided_at"?: string,"decision"?: string,"id"?: string,"idempotency_key"?: string,"matching_request_id"?: string,"organization_id"?: string,"reason"?: string | null,"reason_code"?: string | null,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_decisions_matching_request_id_organization_id_fkey"
      columns: ["matching_request_id","organization_id"]
isOneToOne: false
      referencedRelation: "matching_requests"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "team_decisions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_decisions_team_id_organization_id_fkey"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"team_invoice_drafts": {
                  Row: {
                    "amount_chf": number | null,"client_account_id": string | null,"created_at": string,"created_by": string | null,"currency": string,"id": string,"order_id": string,"ordered_minutes": number | null,"organization_id": string,"price_per_hour": number | null,"recorded_minutes": number | null,"refusal_reason": string | null,"report_id": string,"report_snapshot_hash": string,"report_version": number,"sent_at": string | null,"sent_by": string | null,"seq": number,"state": string,"take_id": string,"team_id": string,"tolerance_minutes": number | null,"visit_id": string,"void_reason": string | null,"voided_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_chf"?: number | null,"client_account_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"id"?: string,"order_id": string,"ordered_minutes"?: number | null,"organization_id": string,"price_per_hour"?: number | null,"recorded_minutes"?: number | null,"refusal_reason"?: string | null,"report_id": string,"report_snapshot_hash": string,"report_version": number,"sent_at"?: string | null,"sent_by"?: string | null,"seq"?: never,"state": string,"take_id": string,"team_id": string,"tolerance_minutes"?: number | null,"visit_id": string,"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Update: {
                    "amount_chf"?: number | null,"client_account_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"id"?: string,"order_id"?: string,"ordered_minutes"?: number | null,"organization_id"?: string,"price_per_hour"?: number | null,"recorded_minutes"?: number | null,"refusal_reason"?: string | null,"report_id"?: string,"report_snapshot_hash"?: string,"report_version"?: number,"sent_at"?: string | null,"sent_by"?: string | null,"seq"?: never,"state"?: string,"take_id"?: string,"team_id"?: string,"tolerance_minutes"?: number | null,"visit_id"?: string,"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_invoice_drafts_client_account_id_fkey"
      columns: ["client_account_id"]
isOneToOne: false
      referencedRelation: "client_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_invoice_drafts_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "partner_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_invoice_drafts_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_invoice_drafts_report_id_fkey"
      columns: ["report_id"]
isOneToOne: false
      referencedRelation: "visit_reports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_invoice_drafts_take_id_fkey"
      columns: ["take_id"]
isOneToOne: false
      referencedRelation: "order_takes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_invoice_drafts_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_invoice_drafts_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id"]
    }
                  ]
                },"team_memberships": {
                  Row: {
                    "created_at": string,"qualification": string | null,"team_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"qualification"?: string | null,"team_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"qualification"?: string | null,"team_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_memberships_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"team_plan_night_runs": {
                  Row: {
                    "cases_failed": number,"cases_planned": number,"created_at": string,"days": number,"duration_ms": number,"failed_sqlstate": string | null,"failed_step": string | null,"finished_at": string,"first_day": string,"id": string,"lines_closed": number,"lines_kept": number,"lines_written": number,"not_found": number,"organization_id": string,"run_id": string,"started_at": string,"status": string,"team_id": string,"trigger": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cases_failed": number,"cases_planned": number,"created_at"?: string,"days": number,"duration_ms": number,"failed_sqlstate"?: string | null,"failed_step"?: string | null,"finished_at": string,"first_day": string,"id"?: string,"lines_closed": number,"lines_kept": number,"lines_written": number,"not_found": number,"organization_id": string,"run_id": string,"started_at": string,"status": string,"team_id": string,"trigger": string
                  }
                  Update: {
                    "cases_failed"?: number,"cases_planned"?: number,"created_at"?: string,"days"?: number,"duration_ms"?: number,"failed_sqlstate"?: string | null,"failed_step"?: string | null,"finished_at"?: string,"first_day"?: string,"id"?: string,"lines_closed"?: number,"lines_kept"?: number,"lines_written"?: number,"not_found"?: number,"organization_id"?: string,"run_id"?: string,"started_at"?: string,"status"?: string,"team_id"?: string,"trigger"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_plan_night_runs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_plan_night_runs_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"team_prices": {
                  Row: {
                    "currency": string,"id": string,"note": string | null,"organization_id": string,"price_per_hour": number,"set_at": string,"set_by": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "currency"?: string,"id"?: string,"note"?: string | null,"organization_id": string,"price_per_hour": number,"set_at"?: string,"set_by": string,"team_id": string
                  }
                  Update: {
                    "currency"?: string,"id"?: string,"note"?: string | null,"organization_id"?: string,"price_per_hour"?: number,"set_at"?: string,"set_by"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_prices_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_prices_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"team_service_postcodes": {
                  Row: {
                    "created_at": string,"postcode": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"postcode": string,"team_id": string
                  }
                  Update: {
                    "created_at"?: string,"postcode"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_service_postcodes_postcode_fkey"
      columns: ["postcode"]
isOneToOne: false
      referencedRelation: "postcodes"
      referencedColumns: ["postcode"]
    },{
      foreignKeyName: "team_service_postcodes_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"teams": {
                  Row: {
                    "care_focus": string | null,"coach_name": string | null,"created_at": string,"deactivated_at": string | null,"id": string,"lead_name": string | null,"max_distance_km": number | null,"name": string,"next_step": string | null,"open_slots": number | null,"organization_id": string,"priority": boolean | null,"reach_changed_at": string | null,"region": string | null,"status": string | null,"utilization": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "care_focus"?: string | null,"coach_name"?: string | null,"created_at"?: string,"deactivated_at"?: string | null,"id"?: string,"lead_name"?: string | null,"max_distance_km"?: number | null,"name": string,"next_step"?: string | null,"open_slots"?: number | null,"organization_id": string,"priority"?: boolean | null,"reach_changed_at"?: string | null,"region"?: string | null,"status"?: string | null,"utilization"?: number | null
                  }
                  Update: {
                    "care_focus"?: string | null,"coach_name"?: string | null,"created_at"?: string,"deactivated_at"?: string | null,"id"?: string,"lead_name"?: string | null,"max_distance_km"?: number | null,"name"?: string,"next_step"?: string | null,"open_slots"?: number | null,"organization_id"?: string,"priority"?: boolean | null,"reach_changed_at"?: string | null,"region"?: string | null,"status"?: string | null,"utilization"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "teams_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"visit_activities": {
                  Row: {
                    "activity_code": string,"created_at": string,"id": string,"organization_id": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_code": string,"created_at"?: string,"id"?: string,"organization_id": string,"visit_id": string
                  }
                  Update: {
                    "activity_code"?: string,"created_at"?: string,"id"?: string,"organization_id"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_activities_activity_code_fkey"
      columns: ["activity_code"]
isOneToOne: false
      referencedRelation: "qual_activities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "visit_activities_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_activities_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id"]
    }
                  ]
                },"visit_events": {
                  Row: {
                    "actor_id": string | null,"command": string | null,"event_type": string,"from_status": string,"id": number,"idempotency_key": string | null,"occurred_at": string,"organization_id": string,"team_id": string | null,"to_status": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"command"?: string | null,"event_type": string,"from_status": string,"id"?: never,"idempotency_key"?: string | null,"occurred_at"?: string,"organization_id": string,"team_id"?: string | null,"to_status": string,"visit_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"command"?: string | null,"event_type"?: string,"from_status"?: string,"id"?: never,"idempotency_key"?: string | null,"occurred_at"?: string,"organization_id"?: string,"team_id"?: string | null,"to_status"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_events_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_events_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"visit_observations": {
                  Row: {
                    "author_id": string,"author_qualification_recorded": boolean | null,"case_id": string | null,"content": string,"for_handover": boolean,"id": string,"idempotency_key": string,"organization_id": string,"recorded_at": string,"source": string,"supersedes_id": string | null,"team_id": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"author_qualification_recorded"?: boolean | null,"case_id"?: string | null,"content": string,"for_handover"?: boolean,"id"?: string,"idempotency_key": string,"organization_id": string,"recorded_at"?: string,"source"?: string,"supersedes_id"?: string | null,"team_id": string,"visit_id": string
                  }
                  Update: {
                    "author_id"?: string,"author_qualification_recorded"?: boolean | null,"case_id"?: string | null,"content"?: string,"for_handover"?: boolean,"id"?: string,"idempotency_key"?: string,"organization_id"?: string,"recorded_at"?: string,"source"?: string,"supersedes_id"?: string | null,"team_id"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_observations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_observations_supersedes_id_fkey"
      columns: ["supersedes_id"]
isOneToOne: false
      referencedRelation: "visit_observations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_observations_team_id_organization_id_fkey"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "visit_observations_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"visit_plan_changes": {
                  Row: {
                    "actor_id": string,"after": Json | null,"before": Json | null,"case_id": string | null,"change": string,"changed_at": string,"id": number,"organization_id": string,"reason": string | null,"responsible_absent": boolean,"team_id": string | null,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"after"?: Json | null,"before"?: Json | null,"case_id"?: string | null,"change": string,"changed_at"?: string,"id"?: never,"organization_id": string,"reason"?: string | null,"responsible_absent"?: boolean,"team_id"?: string | null,"visit_id": string
                  }
                  Update: {
                    "actor_id"?: string,"after"?: Json | null,"before"?: Json | null,"case_id"?: string | null,"change"?: string,"changed_at"?: string,"id"?: never,"organization_id"?: string,"reason"?: string | null,"responsible_absent"?: boolean,"team_id"?: string | null,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_plan_changes_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"visit_report_inputs": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"lines": NonNullable<Json>,"organization_id": string,"origin": string,"report_id": string,"segment_count": number,"segments": NonNullable<Json>,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"lines": NonNullable<Json>,"organization_id": string,"origin": string,"report_id": string,"segment_count": number,"segments": NonNullable<Json>,"team_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"lines"?: NonNullable<Json>,"organization_id"?: string,"origin"?: string,"report_id"?: string,"segment_count"?: number,"segments"?: NonNullable<Json>,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_report_inputs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_report_inputs_report_id_fkey"
      columns: ["report_id"]
isOneToOne: false
      referencedRelation: "visit_reports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_report_inputs_team_id_organization_id_fkey"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"visit_report_returns": {
                  Row: {
                    "id": string,"organization_id": string,"performer_id": string,"performer_unavailable": boolean,"reason": string,"report_id": string,"report_version": number,"returned_at": string,"returned_by": string,"snapshot_hash": string,"team_id": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"organization_id": string,"performer_id": string,"performer_unavailable"?: boolean,"reason": string,"report_id": string,"report_version": number,"returned_at"?: string,"returned_by": string,"snapshot_hash": string,"team_id": string,"visit_id": string
                  }
                  Update: {
                    "id"?: string,"organization_id"?: string,"performer_id"?: string,"performer_unavailable"?: boolean,"reason"?: string,"report_id"?: string,"report_version"?: number,"returned_at"?: string,"returned_by"?: string,"snapshot_hash"?: string,"team_id"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_report_returns_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_report_returns_report_id_fkey"
      columns: ["report_id"]
isOneToOne: true
      referencedRelation: "visit_reports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_report_returns_team_id_organization_id_fkey"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "visit_report_returns_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"visit_reports": {
                  Row: {
                    "case_id": string | null,"correction_reason": string | null,"countersign_required": boolean,"countersigned_at": string | null,"countersigned_by": string | null,"created_at": string,"created_by": string,"id": string,"organization_id": string,"performer_id": string,"return_id": string | null,"signed_at": string | null,"signed_by": string | null,"snapshot": NonNullable<Json>,"status": string,"summary": string | null,"supersedes_id": string | null,"team_id": string,"version": number,"visit_id": string,"withdrawn_at": string | null,"withdrawn_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "case_id"?: string | null,"correction_reason"?: string | null,"countersign_required": boolean,"countersigned_at"?: string | null,"countersigned_by"?: string | null,"created_at"?: string,"created_by": string,"id"?: string,"organization_id": string,"performer_id": string,"return_id"?: string | null,"signed_at"?: string | null,"signed_by"?: string | null,"snapshot": NonNullable<Json>,"status"?: string,"summary"?: string | null,"supersedes_id"?: string | null,"team_id": string,"version": number,"visit_id": string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Update: {
                    "case_id"?: string | null,"correction_reason"?: string | null,"countersign_required"?: boolean,"countersigned_at"?: string | null,"countersigned_by"?: string | null,"created_at"?: string,"created_by"?: string,"id"?: string,"organization_id"?: string,"performer_id"?: string,"return_id"?: string | null,"signed_at"?: string | null,"signed_by"?: string | null,"snapshot"?: NonNullable<Json>,"status"?: string,"summary"?: string | null,"supersedes_id"?: string | null,"team_id"?: string,"version"?: number,"visit_id"?: string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_reports_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_reports_return_id_fkey"
      columns: ["return_id"]
isOneToOne: false
      referencedRelation: "visit_report_returns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_reports_supersedes_id_fkey"
      columns: ["supersedes_id"]
isOneToOne: false
      referencedRelation: "visit_reports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_reports_team_id_organization_id_fkey"
      columns: ["team_id","organization_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "visit_reports_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"visit_status_notes": {
                  Row: {
                    "actor_id": string,"at_door": boolean | null,"created_at": string,"disclosure_basis": string | null,"id": string,"idempotency_key": string,"kind": string,"note": string | null,"organization_id": string,"reason_code": string | null,"responsible_absent": boolean,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"at_door"?: boolean | null,"created_at"?: string,"disclosure_basis"?: string | null,"id"?: string,"idempotency_key": string,"kind": string,"note"?: string | null,"organization_id": string,"reason_code"?: string | null,"responsible_absent"?: boolean,"visit_id": string
                  }
                  Update: {
                    "actor_id"?: string,"at_door"?: boolean | null,"created_at"?: string,"disclosure_basis"?: string | null,"id"?: string,"idempotency_key"?: string,"kind"?: string,"note"?: string | null,"organization_id"?: string,"reason_code"?: string | null,"responsible_absent"?: boolean,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_status_notes_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_status_notes_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"visit_time_corrections": {
                  Row: {
                    "actor_id": string,"corrected_at": string,"created_at": string,"event_id": number,"id": number,"idempotency_key": string,"organization_id": string,"reason": string,"team_id": string | null,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"corrected_at": string,"created_at"?: string,"event_id": number,"id"?: never,"idempotency_key": string,"organization_id": string,"reason": string,"team_id"?: string | null,"visit_id": string
                  }
                  Update: {
                    "actor_id"?: string,"corrected_at"?: string,"created_at"?: string,"event_id"?: number,"id"?: never,"idempotency_key"?: string,"organization_id"?: string,"reason"?: string,"team_id"?: string | null,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_time_corrections_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "visit_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_time_corrections_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_time_corrections_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"working_day_exports": {
                  Row: {
                    "exported_at": string,"id": string,"month": string,"organization_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "exported_at"?: string,"id"?: string,"month": string,"organization_id": string,"user_id": string
                  }
                  Update: {
                    "exported_at"?: string,"id"?: string,"month"?: string,"organization_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "working_day_exports_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"working_day_versions": {
                  Row: {
                    "break_minutes": number,"breaks_answer": string,"care_minutes": number,"confirmed_at": string,"day_end": string,"day_start": string,"entries": NonNullable<Json>,"id": string,"note": string | null,"organization_id": string,"outside_answer": string,"paid_minutes": number,"reason_code": string | null,"team_id": string | null,"user_id": string,"version": number,"work_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "break_minutes": number,"breaks_answer": string,"care_minutes": number,"confirmed_at"?: string,"day_end": string,"day_start": string,"entries": NonNullable<Json>,"id"?: string,"note"?: string | null,"organization_id": string,"outside_answer": string,"paid_minutes": number,"reason_code"?: string | null,"team_id"?: string | null,"user_id": string,"version": number,"work_date": string
                  }
                  Update: {
                    "break_minutes"?: number,"breaks_answer"?: string,"care_minutes"?: number,"confirmed_at"?: string,"day_end"?: string,"day_start"?: string,"entries"?: NonNullable<Json>,"id"?: string,"note"?: string | null,"organization_id"?: string,"outside_answer"?: string,"paid_minutes"?: number,"reason_code"?: string | null,"team_id"?: string | null,"user_id"?: string,"version"?: number,"work_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "working_day_versions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "working_day_versions_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"working_time": {
                  Row: {
                    "day_end": string,"day_start": string,"id": boolean,"time_zone": string,"weekdays": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "day_end": string,"day_start": string,"id"?: boolean,"time_zone": string,"weekdays": (number)[]
                  }
                  Update: {
                    "day_end"?: string,"day_start"?: string,"id"?: boolean,"time_zone"?: string,"weekdays"?: (number)[]
                  }
                  Relationships: [
                    
                  ]
                },"working_time_facts": {
                  Row: {
                    "care_minutes": number | null,"created_at": string,"id": string,"organization_id": string,"pause_minutes": number | null,"performer_id": string | null,"report_id": string | null,"source": string,"supersedes_id": string | null,"team_id": string,"travel_minutes": number | null,"visit_date": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "care_minutes"?: number | null,"created_at"?: string,"id"?: string,"organization_id": string,"pause_minutes"?: number | null,"performer_id"?: string | null,"report_id"?: string | null,"source"?: string,"supersedes_id"?: string | null,"team_id": string,"travel_minutes"?: number | null,"visit_date": string,"visit_id": string
                  }
                  Update: {
                    "care_minutes"?: number | null,"created_at"?: string,"id"?: string,"organization_id"?: string,"pause_minutes"?: number | null,"performer_id"?: string | null,"report_id"?: string | null,"source"?: string,"supersedes_id"?: string | null,"team_id"?: string,"travel_minutes"?: number | null,"visit_date"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "working_time_facts_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "working_time_facts_report_id_fkey"
      columns: ["report_id"]
isOneToOne: false
      referencedRelation: "visit_reports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "working_time_facts_supersedes_id_fkey"
      columns: ["supersedes_id"]
isOneToOne: false
      referencedRelation: "working_time_facts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "working_time_facts_visit_id_organization_id_fkey"
      columns: ["visit_id","organization_id"]
isOneToOne: false
      referencedRelation: "care_visits"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"working_time_notice_acks": {
                  Row: {
                    "acknowledged_at": string,"id": string,"organization_id": string,"text_version": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string,"id"?: string,"organization_id": string,"text_version": string,"user_id": string
                  }
                  Update: {
                    "acknowledged_at"?: string,"id"?: string,"organization_id"?: string,"text_version"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "working_time_notice_acks_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_cover":
{ Args: { "p_idempotency_key": string,"p_visit_id": string }; Returns: string
                           },
"accept_my_invitations":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"acknowledge_take":
{ Args: { "p_idempotency_key": string,"p_order_id": string }; Returns: Json
                           },
"acknowledge_working_time_notice":
{ Args: { "p_idempotency_key": string,"p_text_version": string }; Returns: Json
                           },
"active_safety_alert_categories":
{ Args: Record<PropertyKey, never>; Returns: {
              "class": string,"code": string,"help_text": string,"label": string,"refuses_codes": boolean,"version": number
            }[]
                           },
"add_assessment_instrument":
{ Args: { "p_idempotency_key": string,"p_name": string,"p_organization_id": string,"p_third_party_mark": boolean,"p_valid_from": string,"p_valid_to": string,"p_version": string }; Returns: Json
                           },
"add_care_plan_item":
{ Args: { "p_case_id": string,"p_category": string,"p_frequency": string,"p_goal": string,"p_idempotency_key": string,"p_planned_minutes": number,"p_review_date": string,"p_service": string }; Returns: string
                           },
"add_team_member":
{ Args: { "p_idempotency_key": string,"p_qualification": string,"p_team_id": string,"p_user_id": string }; Returns: string
                           },
"admin_exception_rules":
{ Args: { "p_organization_id": string }; Returns: {
              "amount": number,"amount_direction": string,"default_amount": number,"default_escalate": number,"default_priority": string,"escalate_to_p1_after_hours": number,"exception_type": string,"is_default": boolean,"label": string,"max_amount": number,"max_escalate": number,"min_amount": number,"priority": string,"unit": string,"updated_at": string,"updated_by_name": string
            }[]
                           },
"admin_members":
{ Args: { "p_organization_id": string }; Returns: {
              "display_name": string,"email": string,"joined_at": string,"role": string,"teams": Json,"user_id": string
            }[]
                           },
"admin_response_deadlines":
{ Args: { "p_organization_id": string }; Returns: {
              "amount": number,"default_amount": number,"default_unit": string,"is_default": boolean,"referral_type": string,"unit": string,"updated_at": string,"updated_by_name": string
            }[]
                           },
"admin_team_admissions":
{ Args: { "p_organization_id": string }; Returns: Json
                           },
"agent_correction_rates":
{ Args: { "p_month": string }; Returns: {
              "agent_key": string,"agent_name": string,"confirmed_unchanged": number,"corrected": number,"field": string,"month": string,"not_found": number,"proposals": number,"rejected": number,"suppressed": boolean,"team_id": string,"team_name": string
            }[]
                           },
"agent_health":
{ Args: { "p_organization_id": string }; Returns: {
              "agent_key": string,"agent_name": string,"kind": string,"last_proposal_at": string,"last_window_decided": number,"last_window_expired": number,"last_window_min_reached": boolean,"last_window_share": number,"level": string,"state": string,"stop_id": string,"stop_min_proposals": number,"stop_reason": string,"stop_share": number,"stop_window_days": number,"stopped_at": string,"stops": Json,"version": string
            }[]
                           },
"agent_stop_lookback":
{ Args: { "p_stop_id": string }; Returns: {
              "case_ref": string,"entity_id": string,"entity_type": string,"field": string,"not_open": boolean,"proposed_at": string,"superseded": boolean,"superseded_at": string,"team_id": string,"team_name": string,"visit_date": string
            }[]
                           },
"agent_stop_measures":
{ Args: { "p_stop_id": string }; Returns: {
              "became_not_open": number,"days_to_zero_open": number,"lead_time_median_hours": number,"left_by_recheck": number,"lines_at_stop": number,"not_open_at_stop": number,"open_now": number,"proposals_in_window": number,"superseded": number,"team_id": string,"team_name": string
            }[]
                           },
"assign_team_coach":
{ Args: { "p_coach_name": string,"p_idempotency_key": string,"p_team_id": string }; Returns: string
                           },
"billing_preview":
{ Args: { "p_month": string }; Returns: {
              "billable_visits": number,"insurer_chf": number,"insurer_complete": boolean,"minutes_a": number,"minutes_b": number,"minutes_c": number,"not_billable": Json,"patient_on_file": boolean,"reference_validated": boolean,"residual_on_file": boolean,"team_id": string,"team_name": string
            }[]
                           },
"build_team_invoice_draft":
{ Args: { "p_idempotency_key": string,"p_report_id": string }; Returns: Json
                           },
"cancel_visit":
{ Args: { "p_idempotency_key": string,"p_reason": string,"p_reason_code": string,"p_visit_id": string }; Returns: string
                           },
"case_funding_facts":
{ Args: { "p_case_id": string }; Returns: {
              "case_id": string,"gp_named": boolean,"insurance_type": string,"insurer_name": string,"medical_order_status": string,"medical_order_valid_until": string,"open_tasks": (string)[],"ready_for_matching_at": string,"residence_canton": string,"residence_municipality": string
            }[]
                           },
"change_absence":
{ Args: { "p_absence_id": string,"p_idempotency_key": string,"p_until": string,"p_until_time": string,"p_withdraw": boolean }; Returns: Json
                           },
"client_care_requests":
{ Args: Record<PropertyKey, never>; Returns: {
              "client_account_id": string,"kind": string,"place_name": string,"postcode": string,"request_id": string,"requested_at": string,"state": string,"wished_start": string
            }[]
                           },
"client_invoices":
{ Args: Record<PropertyKey, never>; Returns: {
              "amount_chf": number,"client_account_id": string,"currency": string,"hours": number,"id": string,"price_per_hour": number,"sent_at": string,"state": string,"team_name": string,"visit_date": string,"voided_at": string
            }[]
                           },
"client_order_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "older": number,"recent_past": number,"upcoming": number
            }[]
                           },
"client_order_days":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "day": string
            }[]
                           },
"client_orders":
{ Args: Record<PropertyKey, never>; Returns: {
              "activity_tags": (string)[],"client_account_id": string,"confirmed_at": string,"cover_detail": string,"cover_state": string,"covered_team_name": string,"duration_minutes": number,"ends_at": string,"grade": string,"id": string,"latest_cover_at": string,"place_name": string,"postcode": string,"radius_km": number,"required_tags": (string)[],"sentence": string,"shift_label": string,"starts_at": string,"taken_at": string
            }[]
                           },
"client_visit_overlap":
{ Args: { "p_case_id": string,"p_time_end": string,"p_time_start": string,"p_visit_date": string,"p_visit_id": string }; Returns: Json
                           },
"close_case":
{ Args: { "p_case_id": string,"p_idempotency_key": string,"p_reason": string,"p_reason_code": string }; Returns: string
                           },
"complete_case_task":
{ Args: { "p_case_id": string,"p_idempotency_key": string,"p_kind": string }; Returns: string
                           },
"complete_visit":
{ Args: { "p_idempotency_key": string,"p_visit_id": string }; Returns: string
                           },
"confirm_assessment":
{ Args: { "p_idempotency_key": string,"p_record_id": string }; Returns: Json
                           },
"confirm_client_order":
{ Args: { "p_activity_tags": (string)[],"p_client_account_id": string,"p_end_time": string,"p_grade": string,"p_idempotency_key": string,"p_postcode": string,"p_radius_km": number,"p_required_tags": (string)[],"p_start_date": string,"p_start_time": string }; Returns: Json
                           },
"confirm_my_qualification":
{ Args: { "p_grade": string,"p_idempotency_key": string,"p_organization_id": string,"p_requirement": string }; Returns: Json
                           },
"confirm_suggestion":
{ Args: { "p_idempotency_key": string,"p_outcome": string,"p_suggestion_id": string,"p_value": Json }; Returns: Json
                           },
"confirm_suggestions":
{ Args: { "p_idempotency_key": string,"p_suggestion_ids": (string)[] }; Returns: Json
                           },
"confirm_working_day":
{ Args: { "p_date": string,"p_idempotency_key": string,"p_payload": Json }; Returns: Json
                           },
"continuity_by_case":
{ Args: { "p_month": string }; Returns: {
              "case_id": string,"client_label": string,"distinct_nurses": number,"primary_set": boolean,"primary_share_pct": number,"team_name": string,"visits": number
            }[]
                           },
"contract_end_handover":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"convert_partner_request":
{ Args: { "p_consent_confirmed": boolean,"p_facts": Json,"p_first_name": string,"p_idempotency_key": string,"p_last_name": string,"p_request_id": string }; Returns: Json
                           },
"correct_report":
{ Args: { "p_idempotency_key": string,"p_reason": string,"p_report_id": string,"p_summary": string }; Returns: Json
                           },
"correct_visit_time":
{ Args: { "p_corrected_at": string,"p_event_id": number,"p_idempotency_key": string,"p_reason": string }; Returns: string
                           },
"countersign_report":
{ Args: { "p_idempotency_key": string,"p_report_id": string }; Returns: Json
                           },
"cover_offers":
{ Args: Record<PropertyKey, never>; Returns: {
              "area": string,"closes_at": string,"minutes_a": number,"minutes_b": number,"minutes_c": number,"required_qualification": string,"services": (string)[],"team_name": string,"time_end": string,"time_start": string,"visit_date": string,"visit_id": string
            }[]
                           },
"create_report_draft":
{ Args: { "p_idempotency_key": string,"p_summary": string,"p_visit_id": string }; Returns: Json
                           },
"create_team":
{ Args: { "p_idempotency_key": string,"p_name": string,"p_organization_id": string,"p_region": string }; Returns: string
                           },
"day_plan":
{ Args: { "p_date": string,"p_team_id": string }; Returns: {
              "bulk_allowed": boolean,"case_id": string,"changes_assignment": boolean,"decided_by_distance": boolean,"decision": string,"is_needs_assessment": boolean,"known_visits": number,"member_id": string,"member_name": string,"minutes_a": number,"minutes_b": number,"minutes_c": number,"not_continuity": boolean,"not_found_reason": string,"proposal_id": string,"proposed_at": string,"reason": string,"suggestion_id": string,"time_end": string,"time_start": string,"visit_has_responsible": boolean,"visit_id": string
            }[]
                           },
"day_plan_load":
{ Args: { "p_date": string,"p_team_id": string }; Returns: {
              "member_id": string,"member_name": string,"minutes_now": number,"minutes_with_proposal": number,"other_team_visits": boolean
            }[]
                           },
"deactivate_team":
{ Args: { "p_idempotency_key": string,"p_reason": string,"p_team_id": string }; Returns: string
                           },
"decide_matching_request":
{ Args: { "p_decision": string,"p_idempotency_key": string,"p_reason": string,"p_reason_code"?: string,"p_request_id": string,"p_team_id": string }; Returns: string
                           },
"decide_report_draft_line":
{ Args: { "p_idempotency_key": string,"p_outcome": string,"p_suggestion_id": string,"p_text": string }; Returns: Json
                           },
"decide_team_candidate":
{ Args: { "p_decision": string,"p_idempotency_key": string,"p_proposal_id": string,"p_reason": string }; Returns: Json
                           },
"decline_order":
{ Args: { "p_idempotency_key": string,"p_order_id": string,"p_team_id": string }; Returns: Json
                           },
"depart_visit":
{ Args: { "p_idempotency_key": string,"p_visit_id": string }; Returns: string
                           },
"end_assessment_instrument":
{ Args: { "p_idempotency_key": string,"p_instrument_id": string,"p_valid_to": string }; Returns: Json
                           },
"end_member_access":
{ Args: { "p_idempotency_key": string,"p_reason_code": string,"p_user_id": string }; Returns: Json
                           },
"end_visit_not_completed":
{ Args: { "p_idempotency_key": string,"p_reason": string,"p_reason_code": string,"p_visit_id": string }; Returns: string
                           },
"export_working_month":
{ Args: { "p_idempotency_key": string,"p_month": string }; Returns: Json
                           },
"extend_pause":
{ Args: { "p_case_id": string,"p_expected_end": string,"p_idempotency_key": string }; Returns: string
                           },
"field_countersign_queue":
{ Args: Record<PropertyKey, never>; Returns: {
              "client_name": string,"kind": string,"performer_access_ended": string,"performer_name": string,"report_id": string,"returned": boolean,"returned_at": string,"signed_at": string,"team_name": string,"time_start": string,"visit_date": string,"visit_id": string
            }[]
                           },
"field_door_notes":
{ Args: { "p_date": string }; Returns: {
              "access_notes": string,"case_id": string,"intake_on": string,"language_notes": string,"visit_id": string
            }[]
                           },
"field_look_back_seen":
{ Args: { "p_date": string }; Returns: {
              "entry_id": string,"kind": string,"visit_id": string
            }[]
                           },
"field_notes":
{ Args: { "p_date": string }; Returns: {
              "author_name": string,"author_qualification_missing": boolean,"content": string,"edited": boolean,"for_handover": boolean,"id": string,"kind": string,"own": boolean,"recorded_at": string,"source_date": string,"visit_id": string
            }[]
                           },
"field_quality":
{ Args: { "p_date": string }; Returns: {
              "at": string,"claim_ended": boolean,"id": string,"kind": string,"label": string,"own": boolean,"person_name": string,"severity": string,"status": string,"visit_id": string
            }[]
                           },
"field_reports":
{ Args: { "p_date": string }; Returns: {
              "correction_reason": string,"countersign_required": boolean,"countersigned_at": string,"countersigned_by_name": string,"i_am_performer": boolean,"i_can_countersign": boolean,"i_can_return": boolean,"i_signed": boolean,"performer_access_ended": boolean,"performer_unavailable": boolean,"report_id": string,"return_reason": string,"returned": boolean,"returned_at": string,"returned_by_name": string,"returned_snapshot": Json,"signed_at": string,"signed_by_name": string,"snapshot": Json,"snapshot_hash": string,"status": string,"summary": string,"version": number,"visit_id": string
            }[]
                           },
"field_returned_reports":
{ Args: Record<PropertyKey, never>; Returns: {
              "client_name": string,"reason": string,"report_id": string,"returned_at": string,"returned_by_name": string,"team_name": string,"time_start": string,"visit_date": string,"visit_id": string
            }[]
                           },
"field_safety_alert_history":
{ Args: { "p_date": string }; Returns: {
              "actor_kind": string,"actor_name": string,"case_id": string,"category_code": string,"from_intake": boolean,"note": string,"recorded_at": string,"source": string,"value": string
            }[]
                           },
"field_safety_alerts":
{ Args: { "p_date": string }; Returns: {
              "actor_kind": string,"actor_name": string,"case_id": string,"category_class": string,"category_code": string,"category_label": string,"help_text": string,"note": string,"recorded_at": string,"refuses_codes": boolean,"source": string,"value": string,"visit_id": string
            }[]
                           },
"field_since_last":
{ Args: { "p_date": string }; Returns: {
              "at": string,"author": string,"detail": Json,"entry_id": string,"kind": string,"lookback": number,"rule": string,"since_date": string,"source_visit_date": string,"source_visit_start": string,"visit_id": string
            }[]
                           },
"field_visit_status_notes":
{ Args: { "p_date": string }; Returns: {
              "actor_kind": string,"actor_name": string,"actor_qualification": string,"actor_role": string,"at_door": boolean,"created_at": string,"disclosure_basis": string,"kind": string,"note": string,"reason_code": string,"responsible_absent": boolean,"visit_id": string
            }[]
                           },
"field_visits":
{ Args: { "p_date": string }; Returns: {
              "address": string,"care_goals": (string)[],"care_needs": (string)[],"carried_from_previous_day": boolean,"case_closed_on": string,"case_id": string,"client_name": string,"events": Json,"from_take": boolean,"is_needs_assessment": boolean,"ort": string,"pause_reason": string,"planned_minutes_a": number,"planned_minutes_b": number,"planned_minutes_c": number,"plz": string,"responsible_me": boolean,"responsible_set": boolean,"services_provided": (string)[],"status": string,"suspended": boolean,"system_end_reason": string,"take_block": number,"take_blocks": string,"team_id": string,"team_name": string,"time_end": string,"time_start": string,"visit_date": string,"visit_id": string
            }[]
                           },
"final_report_visits":
{ Args: Record<PropertyKey, never>; Returns: {
              "visit_id": string
            }[]
                           },
"generate_billable_facts":
{ Args: { "p_month": string }; Returns: number
                           },
"handle_exception":
{ Args: { "p_idempotency_key": string,"p_key": string,"p_kind": string,"p_text": string }; Returns: string
                           },
"institution_access_list":
{ Args: { "p_institution_id": string }; Returns: Json
                           },
"institution_add_rule_note":
{ Args: { "p_body": string,"p_idempotency_key": string,"p_institution_id": string,"p_shift_type_id": string,"p_station_id": string }; Returns: Json
                           },
"institution_add_staff":
{ Args: { "p_display_name": string,"p_grade": string,"p_home_station_id": string,"p_institution_id": string }; Returns: Json
                           },
"institution_add_station":
{ Args: { "p_institution_id": string,"p_name": string }; Returns: Json
                           },
"institution_apply_draft":
{ Args: { "p_apply_id": string,"p_institution_id": string,"p_rows": Json }; Returns: Json
                           },
"institution_apply_proposal":
{ Args: { "p_institution_id": string,"p_proposal_id": string,"p_rows": Json }; Returns: Json
                           },
"institution_apply_replacement":
{ Args: { "p_absence_ids": (string)[],"p_assignment_id": string,"p_confirm_rules"?: (string)[],"p_move_from"?: string,"p_option_position"?: number,"p_options_shown"?: number,"p_refill_staff_id"?: string,"p_staff_id": string }; Returns: Json
                           },
"institution_assign_staff":
{ Args: { "p_confirm_rules"?: (string)[],"p_institution_id": string,"p_shift_type_id": string,"p_staff_id": string,"p_station_id": string,"p_work_date": string }; Returns: Json
                           },
"institution_confirm_rule_note_staffing":
{ Args: { "p_confirm_lower"?: boolean,"p_expected_previous"?: Json,"p_institution_id": string,"p_note_id": string,"p_required_grade": string,"p_required_grade_count": number,"p_required_total": number,"p_shift_type_id": string,"p_station_id": string }; Returns: Json
                           },
"institution_confirm_rule_note_wish":
{ Args: { "p_institution_id": string,"p_kind": string,"p_note_id": string,"p_shift_type_id": string,"p_staff_id": string,"p_weekday": number }; Returns: Json
                           },
"institution_delete_rule_note":
{ Args: { "p_institution_id": string,"p_note_id": string }; Returns: Json
                           },
"institution_discard_gap_order":
{ Args: { "p_gap_order_id": string }; Returns: Json
                           },
"institution_draft_proposal":
{ Args: { "p_institution_id": string,"p_proposal_id": string }; Returns: Json
                           },
"institution_draft_run_refusals":
{ Args: { "p_apply_id": string,"p_institution_id": string }; Returns: Json
                           },
"institution_grant_access":
{ Args: { "p_email": string,"p_institution_id": string,"p_role": string,"p_station_id": string }; Returns: Json
                           },
"institution_load_example":
{ Args: { "p_institution_id": string,"p_week_start": string }; Returns: Json
                           },
"institution_mark_rule_note_not_mappable":
{ Args: { "p_institution_id": string,"p_note_id": string }; Returns: Json
                           },
"institution_plan":
{ Args: { "p_from": string,"p_institution_id": string,"p_to": string }; Returns: Json
                           },
"institution_prepare_gap_order":
{ Args: { "p_institution_id": string,"p_shift_type_id": string,"p_station_id": string,"p_work_date": string }; Returns: Json
                           },
"institution_preview_gap_order":
{ Args: { "p_activity_tags": (string)[],"p_gap_order_id": string,"p_grade": string,"p_postcode": string,"p_radius_km": number,"p_required_tags": (string)[] }; Returns: Json
                           },
"institution_record_absence":
{ Args: { "p_ends_on": string,"p_institution_id": string,"p_kind"?: string,"p_staff_id": string,"p_starts_on": string }; Returns: Json
                           },
"institution_record_draft_proposal":
{ Args: { "p_class_held": boolean,"p_class_missing": Json,"p_compute_ms": number,"p_from": string,"p_institution_id": string,"p_proposal_id": string,"p_reason": string,"p_rows": Json,"p_solver": string,"p_to": string }; Returns: Json
                           },
"institution_remove_absence":
{ Args: { "p_absence_id": string }; Returns: Json
                           },
"institution_revoke_access":
{ Args: { "p_institution_id": string,"p_user_id": string }; Returns: Json
                           },
"institution_rule_notes":
{ Args: { "p_institution_id": string }; Returns: Json
                           },
"institution_send_gap_order":
{ Args: { "p_activity_tags": (string)[],"p_gap_order_id": string,"p_grade": string,"p_idempotency_key": string,"p_postcode": string,"p_radius_km": number,"p_required_tags": (string)[] }; Returns: Json
                           },
"institution_set_monthly_target":
{ Args: { "p_expected": Json,"p_month": string,"p_staff_id": string,"p_target_minutes": number }; Returns: Json
                           },
"institution_set_monthly_target_threshold":
{ Args: { "p_expected": Json,"p_hours": number,"p_institution_id": string }; Returns: Json
                           },
"institution_set_planning_limits":
{ Args: { "p_expected": Json,"p_institution_id": string,"p_max_consecutive_days": number,"p_min_rest_hours": number,"p_weekly_target_hours": number }; Returns: Json
                           },
"institution_set_shift_class":
{ Args: { "p_expected": Json,"p_shift_class": string,"p_shift_type_id": string }; Returns: Json
                           },
"institution_set_shift_type":
{ Args: { "p_code": string,"p_ends_at": string,"p_institution_id": string,"p_label": string,"p_starts_at": string }; Returns: Json
                           },
"institution_set_split_shift_type":
{ Args: { "p_block1_ends_at": string,"p_block1_starts_at": string,"p_block2_ends_at": string,"p_block2_starts_at": string,"p_code": string,"p_institution_id": string,"p_label": string }; Returns: Json
                           },
"institution_set_staff_active":
{ Args: { "p_active": boolean,"p_staff_id": string }; Returns: Json
                           },
"institution_set_staff_planning":
{ Args: { "p_expected": Json,"p_pensum_pct": number,"p_shift_model": string,"p_staff_id": string }; Returns: Json
                           },
"institution_set_staff_wishes":
{ Args: { "p_staff_id": string,"p_wishes": Json }; Returns: Json
                           },
"institution_set_staffing_rule":
{ Args: { "p_confirm_lower"?: boolean,"p_expected_previous"?: Json,"p_institution_id": string,"p_required_grade": string,"p_required_grade_count": number,"p_required_total": number,"p_shift_type_id": string,"p_station_id": string }; Returns: Json
                           },
"institution_set_work_days_per_week":
{ Args: { "p_institution_id": string,"p_work_days_per_week": number }; Returns: Json
                           },
"institution_unassign_staff":
{ Args: { "p_assignment_id": string }; Returns: Json
                           },
"institution_withdraw_gap_order":
{ Args: { "p_gap_order_id": string }; Returns: Json
                           },
"intake_cases":
{ Args: Record<PropertyKey, never>; Returns: {
              "access_notes": string,"care_needs": (string)[],"case_id": string,"client_name": string,"created_at": string,"expected_hours_per_week": number,"gp_named": boolean,"insurance_type": string,"insurer_name": string,"language_notes": string,"medical_order_status": string,"medical_order_valid_until": string,"missing": Json,"open_tasks": (string)[],"other_providers_active": boolean,"region": string,"requested_start": string,"residence_canton": string,"residence_municipality": string,"urgency": string
            }[]
                           },
"invite_member":
{ Args: { "p_display_name": string,"p_email": string,"p_idempotency_key": string,"p_organization_id": string,"p_qualification": string,"p_role": string,"p_team_id": string }; Returns: string
                           },
"lift_quality_hold":
{ Args: { "p_hold_id": string,"p_idempotency_key": string,"p_reason": string }; Returns: string
                           },
"link_returning_referral":
{ Args: { "p_case_id": string,"p_consent_confirmed": boolean,"p_facts": Json,"p_first_name": string,"p_idempotency_key": string,"p_last_name": string,"p_reason": string,"p_request_id": string }; Returns: Json
                           },
"linkable_cases":
{ Args: { "p_request_id": string }; Returns: {
              "case_id": string,"client_name": string,"lifecycle": string,"reason_code": string,"since": string,"team_name": string
            }[]
                           },
"map_legacy_region":
{ Args: { "p_idempotency_key": string,"p_legacy_value": string,"p_organization_id": string,"p_region_id": string }; Returns: string
                           },
"matching_escalations":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"declines": Json,"eligible_teams": number,"matching_request_id": string,"reason": string,"referral_type": string,"region": string,"request_title": string,"response_due_at": string,"urgency": string
            }[]
                           },
"member_open_reports":
{ Args: { "p_user_id": string }; Returns: {
              "kind": string,"team_name": string,"visit_date": string
            }[]
                           },
"member_slot_overlap":
{ Args: { "p_case_id": string,"p_member_id": string,"p_time_end": string,"p_time_start": string,"p_visit_date": string,"p_visit_id": string }; Returns: boolean
                           },
"member_slot_take_window":
{ Args: { "p_case_id": string,"p_member_id": string,"p_time_end": string,"p_time_start": string,"p_visit_date": string,"p_visit_id": string }; Returns: boolean
                           },
"move_visit_to_today":
{ Args: { "p_idempotency_key": string,"p_member_overlap_shown"?: boolean,"p_overlap_shown"?: boolean,"p_reason": string,"p_shown_date": string,"p_time_end": string,"p_time_start": string,"p_visit_id": string }; Returns: Json
                           },
"my_access_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_assessments_to_confirm":
{ Args: Record<PropertyKey, never>; Returns: {
              "first_record_id": string,"open_count": number
            }[]
                           },
"my_client_accounts":
{ Args: Record<PropertyKey, never>; Returns: {
              "client_kind": string,"display_name": string,"id": string
            }[]
                           },
"my_contract_end":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_covers":
{ Args: Record<PropertyKey, never>; Returns: {
              "area": string,"covered_at": string,"minutes_a": number,"minutes_b": number,"minutes_c": number,"services": (string)[],"status": string,"team_name": string,"time_end": string,"time_start": string,"visit_date": string,"visit_id": string
            }[]
                           },
"my_institutions":
{ Args: Record<PropertyKey, never>; Returns: {
              "display_name": string,"id": string,"kind": string,"role": string,"simulation": boolean
            }[]
                           },
"my_push_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_signal_run_state":
{ Args: Record<PropertyKey, never>; Returns: {
              "late_live": boolean,"late_today": boolean,"organization_id": string,"running": boolean
            }[]
                           },
"my_signals":
{ Args: Record<PropertyKey, never>; Returns: {
              "delivered_at": string,"not_current": boolean,"operations_outside_app": boolean,"organization_id": string,"outside_none": boolean,"p1_at": string,"reason": string,"signal_id": string,"signal_kind": string,"taken_at": string,"taken_awaits_rn": boolean,"taken_by_me": boolean,"taken_by_name": string,"taken_by_qualification": string,"taker_access_ended": boolean,"team_id": string,"team_name": string,"time_start": string,"visit_date": string,"visit_id": string,"watched_now": boolean
            }[]
                           },
"my_take_invoice_state":
{ Args: { "p_visit_id": string }; Returns: {
              "amount_chf": number,"refusal_reason": string,"state": string
            }[]
                           },
"my_take_invoice_states":
{ Args: { "p_visit_ids": (string)[] }; Returns: {
              "amount_chf": number,"refusal_reason": string,"state": string,"visit_id": string
            }[]
                           },
"my_team_invoice_drafts":
{ Args: Record<PropertyKey, never>; Returns: {
              "amount_chf": number,"client_name": string,"created_at": string,"currency": string,"id": string,"ordered_minutes": number,"price_per_hour": number,"recorded_minutes": number,"refusal_reason": string,"report_id": string,"report_version": number,"sent_at": string,"state": string,"team_id": string,"team_name": string,"visit_date": string,"void_reason": string,"voided_at": string
            }[]
                           },
"my_team_prices":
{ Args: Record<PropertyKey, never>; Returns: {
              "currency": string,"price_per_hour": number,"set_at": string,"team_id": string,"team_name": string
            }[]
                           },
"my_team_reach":
{ Args: Record<PropertyKey, never>; Returns: {
              "max_distance_km": number,"postcodes": (string)[],"reach_changed_at": string,"team_id": string,"team_name": string,"team_status": string
            }[]
                           },
"my_unexported_working_days":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"my_working_day":
{ Args: { "p_date": string }; Returns: {
              "corrected": boolean,"ends_at": string,"kind": string,"seq": number,"starts_at": string,"visit_no": number
            }[]
                           },
"my_working_day_versions":
{ Args: { "p_date": string }; Returns: {
              "break_minutes": number,"breaks_answer": string,"care_minutes": number,"confirmed_at": string,"day_end": string,"day_start": string,"entries": Json,"note": string,"outside_answer": string,"paid_minutes": number,"reason_code": string,"version": number
            }[]
                           },
"my_working_time_notice":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"open_day_plan_lines":
{ Args: { "p_team_id": string }; Returns: {
              "plan_date": string,"suggestion_id": string
            }[]
                           },
"open_suggestions":
{ Args: { "p_team_id": string }; Returns: {
              "agent_key": string,"agent_name": string,"bulk_allowed": boolean,"created_at": string,"entity_id": string,"entity_type": string,"field": string,"not_found": boolean,"proposed_name": string,"proposed_value": Json,"suggestion_id": string,"time_start": string,"visit_date": string
            }[]
                           },
"operations_exceptions":
{ Args: Record<PropertyKey, never>; Returns: {
              "case_id": string,"case_label": string,"closable": boolean,"comments": Json,"detail": string,"entity_id": string,"entity_type": string,"exception_key": string,"exception_type": string,"flags": (string)[],"label": string,"next_step": string,"owner_name": string,"priority": string,"region": string,"since": string,"taken": boolean,"taken_at": string,"taken_by_me": boolean,"team_name": string
            }[]
                           },
"ops_case_lifecycle":
{ Args: Record<PropertyKey, never>; Returns: {
              "case_id": string,"changed_at": string,"client_name": string,"expected_end": string,"last_kind": string,"last_reason": string,"lifecycle": string,"suspended_visits": number,"team_name": string
            }[]
                           },
"order_take_candidates":
{ Args: { "p_order_id": string,"p_team_id": string }; Returns: {
              "is_caller": boolean,"user_id": string
            }[]
                           },
"org_audit_read_log":
{ Args: { "p_organization_id": string }; Returns: {
              "entity_id": string,"entity_type": string,"purpose": string,"read_at": string,"reader_id": string,"rows_returned": number
            }[]
                           },
"pause_case":
{ Args: { "p_case_id": string,"p_expected_end": string,"p_idempotency_key": string,"p_reason": string,"p_reason_code": string }; Returns: string
                           },
"pause_visit":
{ Args: { "p_idempotency_key": string,"p_visit_id": string }; Returns: string
                           },
"pilot_hypotheses":
{ Args: { "p_month": string }; Returns: {
              "base": number,"detail": string,"measure": string,"note": string,"organization_id": string,"suppressed": boolean,"team_id": string,"team_name": string,"too_few": boolean,"value": number
            }[]
                           },
"pilot_kpis":
{ Args: { "p_month": string }; Returns: {
              "base": number,"kpi": string,"note": string,"organization_id": string,"team_id": string,"team_name": string,"too_few": boolean,"value": number
            }[]
                           },
"pilot_step_spans":
{ Args: { "p_month": string }; Returns: {
              "base": number,"measure": string,"note": string,"organization_id": string,"suppressed": boolean,"team_id": string,"team_name": string,"too_few": boolean,"value": number
            }[]
                           },
"plan_from_care_plan":
{ Args: { "p_case_id": string,"p_idempotency_key": string }; Returns: Json
                           },
"plan_visit":
{ Args: { "p_case_id": string,"p_idempotency_key": string,"p_member_overlap_shown"?: boolean,"p_minutes_a": number,"p_minutes_b": number,"p_minutes_c": number,"p_needs_assessment": boolean,"p_overlap_shown"?: boolean,"p_responsible_user_id": string,"p_time_end": string,"p_time_start": string,"p_visit_date": string }; Returns: Json
                           },
"plan3_team_measures":
{ Args: { "p_month": string }; Returns: {
              "absence_end_lines_closed": number,"confirm_actions_per_plan": number,"confirmed_unchanged_share": number,"continuity_after_base": number,"continuity_after_share": number,"continuity_before_base": number,"continuity_before_share": number,"continuity_suppressed": boolean,"corrected_share": number,"day_plans": number,"decided_lines": number,"enabled_since": string,"lines": number,"lines_closed": number,"minutes_to_last_decision_median": number,"month": string,"no_proposal": number,"no_proposal_absent": number,"no_proposal_needs_rn": number,"no_proposal_not_active": number,"no_proposal_overlap": number,"no_proposal_share": number,"proposal_suppressed": boolean,"rejected_share": number,"requests_closing": number,"run_lines_closed": number,"team_id": string,"team_name": string
            }[]
                           },
"prepare_member_access_end":
{ Args: { "p_idempotency_key": string,"p_user_id": string }; Returns: Json
                           },
"preview_client_order":
{ Args: { "p_activity_tags": (string)[],"p_client_account_id": string,"p_end_time": string,"p_grade": string,"p_postcode": string,"p_radius_km": number,"p_required_tags": (string)[],"p_start_date": string,"p_start_time": string }; Returns: Json
                           },
"propose_after_absence":
{ Args: { "p_absence_id": string,"p_idempotency_key": string }; Returns: Json
                           },
"propose_day_plan":
{ Args: { "p_date": string,"p_idempotency_key": string,"p_include_assigned": boolean,"p_team_id": string }; Returns: Json
                           },
"propose_team_candidate":
{ Args: { "p_claimed_qualification": string,"p_display_name": string,"p_idempotency_key": string,"p_pensum_band": string,"p_team_id": string }; Returns: Json
                           },
"propose_visit_responsible":
{ Args: { "p_idempotency_key": string,"p_visit_id": string }; Returns: Json
                           },
"propose_week":
{ Args: { "p_idempotency_key": string,"p_team_id": string }; Returns: Json
                           },
"push_dispatch_claim":
{ Args: { "p_limit"?: number }; Returns: {
              "auth_secret": string,"endpoint": string,"kind": string,"p256dh": string,"ref_id": string,"subscription_id": string
            }[]
                           },
"push_dispatch_report":
{ Args: { "p_kind": string,"p_ref_id": string,"p_results": Json }; Returns: string
                           },
"read_audit_record":
{ Args: { "p_entity_id": string,"p_entity_type": string,"p_purpose": string }; Returns: {
              "actor_id": string,"actor_role": string,"changed": Json,"command": string,"occurred_at": string,"text_withheld": boolean,"withheld_keys": (string)[]
            }[]
                           },
"record_absence":
{ Args: { "p_from": string,"p_from_time": string,"p_idempotency_key": string,"p_team_id": string,"p_until": string,"p_until_time": string,"p_user_id": string }; Returns: Json
                           },
"record_assessment":
{ Args: { "p_assessment_date": string,"p_assessor_id": string,"p_case_id": string,"p_document_ref": string,"p_idempotency_key": string,"p_instrument_id": string,"p_minutes_a": number,"p_minutes_b": number,"p_minutes_c": number,"p_period_a": string,"p_period_b": string,"p_period_c": string,"p_reason": string,"p_supersedes_id": string }; Returns: Json
                           },
"record_aux_list_failure":
{ Args: { "p_list": string }; Returns: number
                           },
"record_delegation":
{ Args: { "p_activity_code": string,"p_case_id": string,"p_conditions": string,"p_delegate_id": string,"p_idempotency_key": string,"p_instructed_on": string,"p_supervisor_id": string,"p_team_id": string,"p_valid_from": string,"p_valid_until": string }; Returns: Json
                           },
"record_gp_informed":
{ Args: { "p_case_id": string,"p_channel": string,"p_idempotency_key": string,"p_informed_on": string }; Returns: Json
                           },
"record_interruption_followup":
{ Args: { "p_decision": string,"p_idempotency_key": string,"p_note": string,"p_visit_id": string }; Returns: string
                           },
"record_look_back_opened":
{ Args: { "p_entries_seen": (string)[],"p_visit_id": string }; Returns: string
                           },
"record_lookback_lines":
{ Args: { "p_entity_id": string,"p_entity_type": string }; Returns: {
              "agent_name": string,"field": string,"record_open": boolean,"stop_id": string,"suggestion_id": string
            }[]
                           },
"record_member_contract":
{ Args: { "p_email": string,"p_end_date": string,"p_idempotency_key": string,"p_proposal_id": string,"p_start_date": string }; Returns: Json
                           },
"record_no_show":
{ Args: { "p_at_door"?: boolean,"p_idempotency_key": string,"p_reason": string,"p_visit_id": string }; Returns: string
                           },
"record_no_show_outcome":
{ Args: { "p_basis"?: string,"p_idempotency_key": string,"p_outcome": string,"p_reason": string,"p_visit_id": string }; Returns: string
                           },
"record_observation":
{ Args: { "p_content": string,"p_for_handover": boolean,"p_idempotency_key": string,"p_supersedes_id": string,"p_visit_id": string }; Returns: string
                           },
"record_partner_request":
{ Args: { "p_city": string,"p_idempotency_key": string,"p_need_summary": string,"p_organization_id": string,"p_partner_name": string,"p_partner_type": string,"p_region": string,"p_request_title": string,"p_requested_services": (string)[],"p_requested_start"?: string,"p_time_info": string,"p_urgency": string,"p_urgency_source"?: string }; Returns: string
                           },
"record_push_tap":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"record_quality_event":
{ Args: { "p_idempotency_key": string,"p_note": string,"p_occurred_at": string,"p_severity": string,"p_type_code": string,"p_visit_id": string }; Returns: Json
                           },
"record_report_draft_proposal":
{ Args: { "p_idempotency_key": string,"p_lines": Json,"p_model": string,"p_report_id": string,"p_reservation_id": string }; Returns: Json
                           },
"record_report_input":
{ Args: { "p_idempotency_key": string,"p_lines": Json,"p_origin": string,"p_report_id": string,"p_segments": Json }; Returns: Json
                           },
"record_safety_alert_value":
{ Args: { "p_case_id": string,"p_category": string,"p_idempotency_key": string,"p_note": string,"p_source": string,"p_value": string }; Returns: string
                           },
"refresh_team_plans":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"register_push_subscription":
{ Args: { "p_auth": string,"p_endpoint": string,"p_idempotency_key": string,"p_p256dh": string }; Returns: Json
                           },
"release_named_take":
{ Args: { "p_idempotency_key": string,"p_order_id": string }; Returns: Json
                           },
"remove_planned_visit":
{ Args: { "p_idempotency_key": string,"p_reason": string,"p_visit_id": string }; Returns: Json
                           },
"remove_team_member":
{ Args: { "p_idempotency_key": string,"p_reason": string,"p_team_id": string,"p_user_id": string }; Returns: Json
                           },
"reopen_case":
{ Args: { "p_case_id": string,"p_idempotency_key": string,"p_reason": string }; Returns: string
                           },
"report_draft_model_gate":
{ Args: { "p_report_id": string }; Returns: Json
                           },
"report_returns":
{ Args: { "p_visit_id": string }; Returns: {
              "reason": string,"report_id": string,"report_version": number,"return_id": string,"returned_at": string,"returned_by_name": string,"snapshot": Json,"snapshot_hash": string,"summary": string
            }[]
                           },
"request_care_at_home":
{ Args: { "p_client_account_id": string,"p_for_self": boolean,"p_idempotency_key": string,"p_kind": string,"p_postcode": string,"p_urgency": string,"p_wished_start": string }; Returns: Json
                           },
"reschedule_visit":
{ Args: { "p_idempotency_key": string,"p_member_overlap_shown"?: boolean,"p_overlap_shown"?: boolean,"p_reason": string,"p_time_end": string,"p_time_start": string,"p_visit_date": string,"p_visit_id": string }; Returns: Json
                           },
"reserve_report_draft_call":
{ Args: { "p_idempotency_key": string,"p_prompt_digest": string,"p_report_id": string }; Returns: Json
                           },
"reset_exception_rule":
{ Args: { "p_exception_type": string,"p_idempotency_key": string,"p_organization_id": string }; Returns: string
                           },
"restore_member_access":
{ Args: { "p_idempotency_key": string,"p_reason_code": string,"p_user_id": string }; Returns: Json
                           },
"resume_case":
{ Args: { "p_case_id": string,"p_idempotency_key": string }; Returns: string
                           },
"resume_visit":
{ Args: { "p_idempotency_key": string,"p_visit_id": string }; Returns: string
                           },
"retire_care_plan_item":
{ Args: { "p_idempotency_key": string,"p_item_id": string,"p_reason": string }; Returns: string
                           },
"return_report":
{ Args: { "p_idempotency_key": string,"p_reason": string,"p_report_id": string }; Returns: Json
                           },
"review_care_plan_against_assessment":
{ Args: { "p_case_id": string,"p_idempotency_key": string,"p_record_id": string }; Returns: Json
                           },
"revoke_delegation":
{ Args: { "p_delegation_id": string,"p_idempotency_key": string }; Returns: Json
                           },
"revoke_invitation":
{ Args: { "p_idempotency_key": string,"p_invitation_id": string }; Returns: string
                           },
"send_team_invoice_draft":
{ Args: { "p_draft_id": string,"p_idempotency_key": string }; Returns: Json
                           },
"set_agent_state":
{ Args: { "p_agent_key": string,"p_idempotency_key": string,"p_on": boolean,"p_organization_id": string,"p_stop_min_proposals": number,"p_stop_share": number,"p_stop_window_days": number }; Returns: Json
                           },
"set_auto_planning":
{ Args: { "p_case_id": string,"p_enabled": boolean,"p_idempotency_key": string,"p_reason": string }; Returns: string
                           },
"set_care_plan_schedule":
{ Args: { "p_idempotency_key": string,"p_item_id": string,"p_period": string,"p_times": number,"p_weekdays": (number)[],"p_window_end": string,"p_window_start": string }; Returns: Json
                           },
"set_display_name":
{ Args: { "p_display_name": string,"p_idempotency_key": string,"p_organization_id": string,"p_user_id": string }; Returns: string
                           },
"set_exception_rule":
{ Args: { "p_amount": number,"p_escalate_to_p1_after_hours": number,"p_exception_type": string,"p_idempotency_key": string,"p_organization_id": string,"p_priority": string }; Returns: string
                           },
"set_member_contract_end":
{ Args: { "p_confirmed_takes"?: (string)[],"p_end_date": string,"p_idempotency_key": string,"p_user_id": string }; Returns: Json
                           },
"set_member_qualification":
{ Args: { "p_idempotency_key": string,"p_qualification": string,"p_reason": string,"p_team_id": string,"p_user_id": string }; Returns: string
                           },
"set_member_role":
{ Args: { "p_idempotency_key": string,"p_organization_id": string,"p_reason": string,"p_role": string,"p_user_id": string }; Returns: string
                           },
"set_outside_push":
{ Args: { "p_enabled": boolean,"p_idempotency_key": string,"p_organization_id": string }; Returns: string
                           },
"set_primary_nurse":
{ Args: { "p_case_id": string,"p_deputy": string,"p_idempotency_key": string,"p_primary": string,"p_reason": string }; Returns: string
                           },
"set_quality_event_status":
{ Args: { "p_event_id": string,"p_idempotency_key": string,"p_note": string,"p_status": string }; Returns: string
                           },
"set_quality_hold":
{ Args: { "p_idempotency_key": string,"p_reason": string,"p_visit_id": string }; Returns: string
                           },
"set_response_deadline":
{ Args: { "p_amount": number,"p_idempotency_key": string,"p_organization_id": string,"p_referral_type": string,"p_unit": string }; Returns: string
                           },
"set_team_admission":
{ Args: { "p_enabled": boolean,"p_idempotency_key": string,"p_organization_id": string }; Returns: string
                           },
"set_team_day_proposal":
{ Args: { "p_idempotency_key": string,"p_on": boolean,"p_team_id": string }; Returns: string
                           },
"set_team_price":
{ Args: { "p_idempotency_key": string,"p_price_per_hour": number,"p_team_id": string }; Returns: Json
                           },
"set_team_priority":
{ Args: { "p_idempotency_key": string,"p_priority": boolean,"p_team_id": string }; Returns: string
                           },
"set_team_reach":
{ Args: { "p_idempotency_key": string,"p_max_distance_km": number,"p_postcodes": (string)[],"p_team_id": string }; Returns: Json
                           },
"set_watched_hours":
{ Args: { "p_hours": Json,"p_idempotency_key": string,"p_organization_id": string }; Returns: string
                           },
"settle_report_draft_call":
{ Args: { "p_input_tokens": number,"p_latency_ms": number,"p_outcome": string,"p_output_tokens": number,"p_reservation_id": string }; Returns: Json
                           },
"sign_report":
{ Args: { "p_idempotency_key": string,"p_report_id": string,"p_snapshot_hash": string }; Returns: Json
                           },
"signal_evaluator_health":
{ Args: Record<PropertyKey, never>; Returns: {
              "last_run_at": string,"organization_id": string,"running": boolean
            }[]
                           },
"signal_run_delay":
{ Args: Record<PropertyKey, never>; Returns: {
              "delays_today": number,"last_evaluated_at": string,"last_late_from": string,"last_late_to": string,"late_live": boolean,"late_today": boolean,"organization_id": string
            }[]
                           },
"start_visit":
{ Args: { "p_entries_seen"?: (string)[],"p_idempotency_key": string,"p_look_back"?: string,"p_visit_id": string }; Returns: string
                           },
"sync_cover_offers":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"sync_exceptions":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"take_open_visit":
{ Args: { "p_idempotency_key": string,"p_member_overlap_shown"?: boolean,"p_visit_id": string }; Returns: Json
                           },
"take_order":
{ Args: { "p_idempotency_key": string,"p_member_id": string,"p_order_id": string,"p_team_id": string }; Returns: Json
                           },
"take_signal":
{ Args: { "p_idempotency_key": string,"p_signal_id": string }; Returns: Json
                           },
"team_absences":
{ Args: Record<PropertyKey, never>; Returns: {
              "absence_id": string,"ends_at": string,"is_me": boolean,"may_change": boolean,"member": string,"recorded_by_me": boolean,"starts_at": string,"team_id": string
            }[]
                           },
"team_admissions":
{ Args: { "p_team_id": string }; Returns: Json
                           },
"team_case_assessments":
{ Args: Record<PropertyKey, never>; Returns: {
              "basis_fact": string,"case_id": string,"corrected_basis_date": string,"corrected_on": string,"current_id": string,"newer_assessment_date": string,"newer_events": Json,"plan_basis_date": string,"plan_review": Json,"plan_without_basis": boolean,"records": Json,"voided_records": Json
            }[]
                           },
"team_case_lifecycle":
{ Args: Record<PropertyKey, never>; Returns: {
              "case_id": string,"changed_at": string,"client_name": string,"expected_end": string,"last_kind": string,"last_reason": string,"lifecycle": string,"suspended_visits": number,"team_name": string
            }[]
                           },
"team_cases":
{ Args: Record<PropertyKey, never>; Returns: {
              "care_needs": (string)[],"care_plan": Json,"case_id": string,"client_name": string,"deputy_nurse_id": string,"medical_order_status": string,"medical_order_valid_until": string,"members": Json,"needs_assessment_done": boolean,"open_tasks": (string)[],"primary_nurse_id": string,"proposed_primary_nurse_id": string,"region": string,"return_referrer_requested_start": string,"return_urgency_source": string,"review_after_pause_reason": string,"team_id": string,"team_name": string,"upcoming": Json,"urgency": string
            }[]
                           },
"team_client_overlaps":
{ Args: { "p_from": string,"p_team_id": string,"p_to": string }; Returns: {
              "time_end": string,"time_start": string,"visit_date": string,"visit_id": string
            }[]
                           },
"team_day_proposal_state":
{ Args: { "p_team_id": string }; Returns: {
              "agent_state": string,"enabled_since": string,"team_enabled": boolean
            }[]
                           },
"team_lookback_stops":
{ Args: Record<PropertyKey, never>; Returns: {
              "agent_name": string,"not_open_count": number,"open_count": number,"stop_id": string,"stopped_at": string,"team_id": string,"team_name": string
            }[]
                           },
"team_offers":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"expected_hours_per_week": number,"first_refusal_until": string,"matching_request_id": string,"my_team_declined": boolean,"referrer_requested_start": string,"region": string,"request_title": string,"requested_start": string,"required_qualification": string,"required_services": (string)[],"required_services_changed_at": string,"required_services_source": string,"response_due_at": string,"returning_client": boolean,"team_id": string,"team_name": string,"urgency": string,"urgency_source": string
            }[]
                           },
"team_open_reports":
{ Args: Record<PropertyKey, never>; Returns: {
              "access_ended_on": string,"correction_draft": number,"member_name": string,"returned": number,"team_name": string,"unsigned": number,"user_id": string
            }[]
                           },
"team_open_visits":
{ Args: { "p_from": string }; Returns: {
              "case_id": string,"client_name": string,"is_needs_assessment": boolean,"known_by": string,"known_by_me": boolean,"may_take": boolean,"overlaps_my_visit": string,"planned_minutes_a": number,"planned_minutes_b": number,"planned_minutes_c": number,"services_provided": (string)[],"team_id": string,"team_name": string,"time_end": string,"time_start": string,"visit_date": string,"visit_id": string
            }[]
                           },
"team_order_offers":
{ Args: Record<PropertyKey, never>; Returns: {
              "acknowledged_at": string,"activity_tags": (string)[],"caller_free": boolean,"distance_km": number,"duration_minutes": number,"ends_at": string,"grade": string,"latest_cover_at": string,"limit_km": number,"offer_state": string,"order_id": string,"place_name": string,"postcode": string,"reasons": (string)[],"release_kind": string,"released_member_id": string,"required_tags": (string)[],"sentence": string,"starts_at": string,"taken_at": string,"taken_by": string,"taken_member_id": string,"team_id": string
            }[]
                           },
"team_plan_night_state":
{ Args: { "p_team_id": string }; Returns: {
              "days": number,"failed_step": string,"finished_at": string,"first_day": string,"lines_closed": number,"lines_kept": number,"lines_written": number,"not_found": number,"status": string,"trigger": string
            }[]
                           },
"team_plan_status":
{ Args: Record<PropertyKey, never>; Returns: {
              "auto_planning": boolean,"b_until": string,"blocked_reason": string,"case_id": string,"generated_ahead": number,"generated_on": string,"order_flagged": number,"unscheduled": Json
            }[]
                           },
"team_push_status":
{ Args: Record<PropertyKey, never>; Returns: {
              "active": boolean,"member_name": string,"team_id": string,"team_name": string,"user_id": string
            }[]
                           },
"team_successor_items":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"team_take_candidates":
{ Args: Record<PropertyKey, never>; Returns: {
              "is_caller": boolean,"order_id": string,"team_id": string,"user_id": string
            }[]
                           },
"team_visit_alerts":
{ Args: Record<PropertyKey, never>; Returns: {
              "case_id": string,"client_name": string,"detail": string,"exception_key": string,"exception_type": string,"flags": (string)[],"label": string,"priority": string,"since": string,"taken": boolean,"team_id": string,"team_name": string,"visit_id": string
            }[]
                           },
"team_visit_overlaps":
{ Args: { "p_from": string,"p_team_id": string,"p_to": string }; Returns: {
              "member_id": string,"member_name": string,"time_end": string,"time_start": string,"visit_date": string,"visit_id": string
            }[]
                           },
"team_week_plan":
{ Args: { "p_team_id": string }; Returns: {
              "decided": number,"not_found": number,"open_lines": number,"plan_date": string
            }[]
                           },
"uncovered_visits":
{ Args: Record<PropertyKey, never>; Returns: {
              "team_id": string,"team_name": string,"time_start": string,"visit_date": string,"visit_id": string
            }[]
                           },
"unmapped_regions":
{ Args: { "p_organization_id": string }; Returns: {
              "cases": number,"legacy_value": string,"mapped_region_id": string,"mapped_region_name": string,"open_searches": number,"referrals": number,"teams": number
            }[]
                           },
"unregister_push_subscription":
{ Args: { "p_endpoint": string,"p_idempotency_key": string }; Returns: string
                           },
"update_case_intake":
{ Args: { "p_case_id": string,"p_facts": Json,"p_idempotency_key": string,"p_reason"?: string }; Returns: Json
                           },
"update_report_draft":
{ Args: { "p_idempotency_key": string,"p_report_id": string,"p_summary": string }; Returns: Json
                           },
"update_team":
{ Args: { "p_idempotency_key": string,"p_name": string,"p_region": string,"p_team_id": string }; Returns: string
                           },
"value_provenance":
{ Args: { "p_entity_id": string,"p_entity_type": string,"p_field": string }; Returns: {
              "agent_name": string,"agent_version": string,"confirmed_at": string,"confirmer_name": string,"not_found": boolean,"proposed_at": string,"status": string
            }[]
                           },
"visit_correction_history":
{ Args: { "p_visit_id": string }; Returns: {
              "corrected_by_me": boolean,"corrected_on": string,"correction_id": number,"corrector_name": string,"event_id": number,"event_type": string,"fact_countersigned_by_name": string,"fact_report_version": number,"full_trail": boolean,"in_billed_version": boolean,"new_at": string,"old_at": string,"reason": string,"recorded_at": string
            }[]
                           },
"visit_move_leaves_other_visit":
{ Args: { "p_visit_id": string }; Returns: boolean
                           },
"visit_qualification_check":
{ Args: { "p_user_id": string,"p_visit_id": string }; Returns: {
              "activity_code": string,"delegation_until": string,"label": string,"matrix_version": string,"reason": string,"result": string,"rule_status": string
            }[]
                           },
"visits_outside_watched_hours":
{ Args: { "p_own_teams"?: boolean }; Returns: {
              "organization_id": string,"team_id": string,"team_name": string,"time_end": string,"time_start": string,"visit_date": string,"visit_id": string
            }[]
                           },
"void_assessment":
{ Args: { "p_idempotency_key": string,"p_reason": string,"p_reason_kind": string,"p_record_id": string }; Returns: Json
                           },
"withdraw_care_request":
{ Args: { "p_idempotency_key": string,"p_request_id": string }; Returns: Json
                           },
"withdraw_cover":
{ Args: { "p_idempotency_key": string,"p_reason": string,"p_visit_id": string }; Returns: string
                           },
"withdraw_report_correction":
{ Args: { "p_idempotency_key": string,"p_report_id": string }; Returns: Json
                           }
          }
          Enums: {
            "team_admission_event_kind": "consent"|"objection"|"objection_withdrawn"|"admitted"|"withdrawn"|"lapsed"|"contract_recorded","team_admission_objection": "team_full"|"availability_mismatch"|"qualification_mix"|"wants_to_meet_first"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "team_admission_event_kind": ["consent", "objection", "objection_withdrawn", "admitted", "withdrawn", "lapsed", "contract_recorded"],"team_admission_objection": ["team_full", "availability_mismatch", "qualification_mix", "wants_to_meet_first"]
          }
        }
} as const
