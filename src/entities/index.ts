export type Role = 'ADMIN' | 'NATIONAL_ADMIN' | 'LOCAL_EXECUTIVE' | 'LGU_ADMIN' | 'VENDOR' | 'AUDITOR' | 'PUBLIC';
export type Jurisdiction = 'NATIONAL' | 'LOCAL';
export type BudgetStatus = 'PROPOSED' | 'APPROVED' | 'MODIFIED';
export type ProcurementStatus = 'PLANNING' | 'POSTED' | 'PRE_BID_CONFERENCE' | 'BIDDING_OPEN' | 'BIDDING_CLOSED' | 'EVALUATION' | 'POST_QUALIFICATION' | 'AWARDED' | 'NTP_ISSUED' | 'COMPLETED';
export type FundReleaseStatus = 'REQUESTED' | 'APPROVED' | 'DISBURSED' | 'CONFIRMED';
export type PurchaseRequestStatus = 'PENDING_BUDGET' | 'BUDGET_CERTIFIED' | 'BAC_APPROVED' | 'APP_INCLUDED' | 'REJECTED';
export type CredentialType = 'SEC_DTI' | 'TAX_CLEARANCE' | 'BUSINESS_PERMIT' | 'OMNIBUS_SWORN_STATEMENT';
export type VoteType = 'APPROVE' | 'REJECT';

export interface User {
  id: string;
  name: string;
  role: Role;
  email: string | null;
  mobile: string | null;
  requires_password_change?: number;
  created_at: string;
}

export interface Lgu {
  id: string;
  name: string;
  region: string;
  created_at: string;
}

export interface Position {
  id: string;
  title: string;
  description: string | null;
  sort_order: number;
  created_at: string;
}

export interface Block {
  id: number;
  timestamp: string;
  action_type: string;
  actor_id: string;
  payload: string;
  document_hash: string | null;
  digital_signature: string | null;
  previous_hash: string;
  hash: string;
}

export interface Executive {
  id: string;
  lgu_id: string;
  position_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  committee_id: string | null;
  pin?: string;
  public_key?: string;
  is_active: number;
  created_at: string;
}

export interface Committee {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Department {
  id: string;
  name: string;
  jurisdiction: Jurisdiction;
  lgu_id: string | null;
  created_at: string;
}

export interface Budget {
  id: string;
  department_id: string;
  fiscal_year: number;
  total_amount: number;
  utilized_amount: number;
  status: BudgetStatus;
  votes_required: number;
  created_at: string;
}

export interface BudgetAttachment {
  id: string;
  budget_id: string;
  file_name: string;
  file_hash: string;
  file_path: string | null;
  file_size: number;
  mime_type: string;
  created_at: string;
}

export interface BudgetVote {
  id: string;
  budget_id: string;
  actor_id: string;
  vote: VoteType;
  created_at: string;
}

export interface Procurement {
  id: string;
  department_id: string;
  title: string;
  description: string | null;
  abc: number;
  funding_source: string;
  status: ProcurementStatus;
  app_document_hash: string | null;
  tor_document_hash: string | null;
  timeline_start: string | null;
  timeline_end: string | null;
  created_at: string;
}

export interface Vendor {
  id: string;
  user_id: string;
  company_name: string;
  registration_number: string;
  vendor_type: 'Supplier' | 'Contractor' | 'Consultant';
  did: string | null;
  public_key: string | null;
  is_approved: boolean; // boolean typically represented as 0/1 in SQLite
  created_at: string;
}

export interface VendorCredential {
  id: string;
  vendor_id: string;
  credential_type: CredentialType;
  document_hash: string;
  issued_by: string | null;
  expires_at: string | null;
  is_verified: boolean;
  created_at: string;
}

export interface ProcurementQA {
  id: string;
  procurement_id: string;
  vendor_id: string;
  question_payload: string;
  question_hash: string;
  answer_payload: string | null;
  answer_hash: string | null;
  answered_by: string | null;
  answered_at: string | null;
  created_at: string;
}

export interface PurchaseRequest {
  id: string;
  department_id: string;
  title: string;
  purpose: string;
  amount: number;
  status: PurchaseRequestStatus;
  budget_certified_by: string | null;
  bac_approved_by: string | null;
  app_inclusion_signed_by: string | null;
  document_hash: string | null;
  file_path: string | null;
  file_name: string | null;
  procurement_id: string | null;
  created_at: string;
}

export interface Bid {
  id: string;
  procurement_id: string;
  vendor_id: string;
  amount: number;
  encrypted_payload: string;
  technical_proposal_hash: string | null;
  financial_proposal_hash: string | null;
  technical_score: number | null;
  financial_score: number | null;
  is_winning_bid: boolean;
  is_deleted: boolean;
  created_at: string;
}

export interface FundRelease {
  id: string;
  procurement_id: string;
  requested_amount: number;
  status: FundReleaseStatus;
  tranche_number: number;
  tranche_type: 'MOBILIZATION' | 'MILESTONE' | 'COMPLETION' | 'RETENTION_RELEASE';
  created_at: string;
}
