export interface Position {
  id: number;
  position_id: number;  // Explicit ID field
  position_name: string;
  description?: string;  // NEW
  annual_leave: number;
  medical_leave: number;
  compassionate_leave: number;
  companyFK: number;
  created_at?: string;  // NEW
}

export interface CreatePositionRequest {
  position_name: string;
  description?: string;
  annual_leave: number;
  medical_leave: number;
  compassionate_leave: number;
  companyFK: number;
}

export interface UpdatePositionRequest {
  position_name?: string;
  description?: string;
  annual_leave?: number;
  medical_leave?: number;
  compassionate_leave?: number;
  companyFK?: number;
}

export interface CreatePositionResponse {
  message: string;
  position: Position;
}

export interface UpdatePositionResponse {
  message: string;
  position: Position;
}

export interface DeletePositionResponse {
  message: string;
}

export interface GetPositionResponse {
  success: boolean;
  message: string;
  position: Position;
}

export interface PositionListResponse {
  success: boolean;
  message: string;
  data: {
    company: {
      id: number;
      company_name: string;
    };
    total_positions: number;
    positions: Position[];
  };
}

export interface PositionApiError {
  detail?: string;
  error?: string;
  position_name?: string[];
  description?: string[];
  annual_leave?: string[];
  medical_leave?: string[];
  compassionate_leave?: string[];
  companyFK?: string[];
}

export interface StaffLeaveEntitlement {
  leave_type_id: number;
  leave_name: string;
  position_default: number;
  staff_entitled_days: number;
  is_overridden: boolean;
}

export interface StaffLeaveEntitlementsResponse {
  position: {
    position_id: number;
    position_name: string;
    description?: string;
  } | null;
  year: number;
  entitlements: StaffLeaveEntitlement[];
}

