export type UserStatus = 'unverified' | 'pending_verification' | 'verified' | 'rejected' | 'suspended'

export interface Profile {
  id: string
  phone_number: string
  status: UserStatus
  role: 'user' | 'admin'
  pin_set: boolean
  created_at: string
}

export interface Tokens {
  access_token: string
  refresh_token: string
  expires_in: number
}

export interface Balance {
  balance: number
  reserved_balance: number
  unit: string
}

export interface WalletTx {
  id: string
  type: 'purchase' | 'reserve' | 'release'
  amount: number
  reference_type: string
  created_at: string
}

export interface Order {
  id: string
  quantity: number
  unit_price: number
  service_fee: number
  total_amount: number
  status: OrderStatus
}
export type OrderStatus = 'created' | 'pending' | 'success' | 'failed' | 'expired'

export interface OrderStatusInfo {
  status: OrderStatus
  quantity: number
  total_amount: number
}

export type DocumentStatus =
  | 'uploaded' | 'validated' | 'rejected' | 'ready_for_stamping' | 'stamping_in_progress' | 'completed' | 'failed'

export interface DocumentItem {
  id: string
  file_name: string
  file_size: number
  page_count: number
  status: DocumentStatus
  is_stamped: boolean
  created_at: string
  updated_at: string
  public_code?: string | null
  stamped_sha256?: string | null
}

export interface StampResult {
  stamping_request_id: string
  status: 'submitted' | 'processing' | 'success' | 'failed'
  verification_code?: string | null
  public_code?: string | null
  verify_url?: string
  failure_reason?: string | null
}

export interface IdentityStatus {
  status: UserStatus
  verification_status: 'submitted' | 'in_review' | 'approved' | 'rejected' | null
  rejection_reason: string | null
}

export interface NotificationItem {
  id: string
  type: string
  title: string
  body: string
  read_at: string | null
  created_at: string
}

export interface ListMeta {
  total: number
  limit: number
  offset: number
}

export interface AdminStats {
  users: number
  verified_users: number
  pending_reviews: number
  suspended_users: number
  paid_orders: number
  revenue: number
  credits_sold: number
  documents: number
  stamps_succeeded: number
  stamps_failed: number
  stamps_last_7_days: number
  credits_outstanding: number
}

export interface AdminUser {
  id: string
  phone_number: string
  status: UserStatus
  role: 'user' | 'admin'
  pin_set: boolean
  balance: number
  documents: number
  created_at: string
}

export interface AdminVerification {
  id: string
  user_id: string
  phone_number: string
  status: 'submitted' | 'in_review' | 'approved' | 'rejected'
  rejection_reason: string | null
  reviewed_at: string | null
  created_at: string
}

export interface AdminOrder {
  id: string
  phone_number: string
  quantity: number
  total_amount: number
  status: OrderStatus
  payment_method: string | null
  created_at: string
  updated_at: string
}

export interface AdminStamp {
  id: string
  document_id: string
  file_name: string
  phone_number: string
  page_number: number
  status: 'submitted' | 'processing' | 'success' | 'failed'
  public_code: string | null
  failure_reason: string | null
  created_at: string
}
