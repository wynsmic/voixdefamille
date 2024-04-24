export interface I_Project {
    id: string;
  name: string;
  total_record_time: number;
  hasBeenReviewed: boolean; 
  hasBeenIssued: boolean;
  hasBeenSent: boolean;
  created_at: number;
  updated_at: number;
  deleted_at?: number;
  }