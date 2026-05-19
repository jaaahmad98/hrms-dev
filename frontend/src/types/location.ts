export interface Location {
  id: number;
  location_name: string;
  location_type: string;
  latitude: number;
  longitude: number;
  radius: number;
  address1: string;
  address2: string;
  address3: string;
  companyFK: number;
}

export interface CreateLocationRequest {
  location_name: string;
  location_type: string;
  latitude: number;
  longitude: number;
  radius: number;
  address1: string;
  address2: string;
  address3: string;
  companyFK: number;
}

export interface UpdateLocationRequest {
  location_name?: string;
  location_type?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
  address1?: string;
  address2?: string;
  address3?: string;
  companyFK?: number;
}

// Force TypeScript recompilation
export interface CreateLocationResponse {
  message: string;
  data: Location; // Updated to match actual API response structure
}

export interface UpdateLocationResponse {
  message: string;
  data: Location; // Updated to match actual API response structure
}

export interface DeleteLocationResponse {
  message: string;
}

export interface GetLocationResponse {
  success: boolean;
  message: string;
  data: {
    id: number;
    location_name: string;
    location_type: string;
    latitude: number;
    longitude: number;
    radius: number;
    address1: string;
    address2: string;
    address3: string;
    company_id: number;
    company_name: string;
  };
}

export interface LocationListResponse {
  success: boolean;
  message: string;
  company_id: number;
  company_name: string;
  count: number;
  locations: Location[];
}

export interface LocationApiError {
  detail?: string;
  error?: string;
  location_name?: string[];
  location_type?: string[];
  latitude?: string[];
  longitude?: string[];
  radius?: string[];
  address1?: string[];
  address2?: string[];
  address3?: string[];
  companyFK?: string[];
}
