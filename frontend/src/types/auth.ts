export type UserType = 'admin' | 'hr' | 'employee';

export interface AppUser {
  type: UserType;
  email: string;
  name: string;
  staff_id: number;
  profile: {
    full_name: string;
    departmentFK: number;
    companyFK: number;
  };
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface User {
  staff_id: number;
  username: string;
  role: string;
  profile: {
    full_name: string;
    departmentFK: number;
    companyFK: number;
  };
}

export interface LoginResponse {
  staff_id: number;
  username: string;
  role: string;
  profile: User['profile'];
  access: string;
  refresh: string;
}
