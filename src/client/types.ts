export type UserRole = "admin" | "member";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface DirectoryUser {
  id: string;
  name: string;
  role: UserRole;
}

export interface ChoreItem {
  id: string;
  title: string;
  weight: "Low" | "High" | null;
  description: string;
}

export interface DailyAssignmentsPayload {
  dayOfMonth: number;
  dateIndex: number;
  timeZone: string;
  assignments: Record<string, ChoreItem[]>;
}

export type TrackerAction = "complete" | "skip" | "swap";

export interface TrackerSummary {
  id: string;
  label: string;
  queueOrder: string[];
  currentIndex: number;
  overrideUserId: string | null;
  currentUser: { id: string; name: string };
  nextUser: { id: string; name: string };
  isSwapped: boolean;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: number;
  tracker_id: string;
  action: TrackerAction;
  assigned_user_id: string;
  acted_by_user_id: string;
  note: string | null;
  created_at: string;
}

export interface DashboardPayload {
  today: DailyAssignmentsPayload;
  trackers: TrackerSummary[];
  auditLog: AuditLogEntry[];
  users: DirectoryUser[];
}
