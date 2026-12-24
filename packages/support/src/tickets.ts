export const supportTicketStatuses = [
  "NEW","OPEN","IN_PROGRESS","WAITING_FOR_CUSTOMER","WAITING_FOR_INTERNAL_TEAM",
  "ESCALATED","RESOLVED","CLOSED","REOPENED","CANCELLED",
] as const;
export type SupportTicketStatus = (typeof supportTicketStatuses)[number];

const transitions: Record<SupportTicketStatus, readonly SupportTicketStatus[]> = {
  NEW: ["OPEN","IN_PROGRESS","ESCALATED","CANCELLED"],
  OPEN: ["IN_PROGRESS","WAITING_FOR_CUSTOMER","WAITING_FOR_INTERNAL_TEAM","ESCALATED","RESOLVED","CANCELLED"],
  IN_PROGRESS: ["WAITING_FOR_CUSTOMER","WAITING_FOR_INTERNAL_TEAM","ESCALATED","RESOLVED","CANCELLED"],
  WAITING_FOR_CUSTOMER: ["OPEN","IN_PROGRESS","ESCALATED","RESOLVED","CLOSED","CANCELLED"],
  WAITING_FOR_INTERNAL_TEAM: ["IN_PROGRESS","ESCALATED","RESOLVED","CANCELLED"],
  ESCALATED: ["IN_PROGRESS","WAITING_FOR_CUSTOMER","WAITING_FOR_INTERNAL_TEAM","RESOLVED","CANCELLED"],
  RESOLVED: ["CLOSED","REOPENED"],
  CLOSED: ["REOPENED"],
  REOPENED: ["OPEN","IN_PROGRESS","ESCALATED","RESOLVED","CANCELLED"],
  CANCELLED: [],
};

export function canTransitionTicket(current: SupportTicketStatus, next: SupportTicketStatus): boolean {
  return transitions[current]?.includes(next) ?? false;
}

export function assertTicketTransition(current: SupportTicketStatus, next: SupportTicketStatus): void {
  if (!canTransitionTicket(current, next)) throw new Error(`Ticket transition ${current} -> ${next} is not allowed`);
}
