export interface Room {
  id: number;
  room_number: string;
  capacity: number;
}

export interface Payment {
  id: number;
  tenant_id: number;
  amount: number;
  date: string;
  method: string;
  notes: string;
  rent_month?: string;
}

export interface Tenant {
  id: number;
  name: string;
  phone: string;
  emergency_contact?: string;
  blood_group?: string;
  joining_date: string;
  address: string;
  id_proof: string;
  room_number: string;
  bed_number: number;
  monthly_rent: number;
  total_rent: number;
  paid_rent: number;
  status: 'active' | 'inactive';
  notes?: string;
}

export interface Stats {
  occupancy: number;
  totalBeds: number;
  totalRent: number;
  paidRent: number;
  pendingRent: number;
  currentMonthCollection: number;
}
