import PDFDocument from "pdfkit";

export interface SeatingRoomSpec {
  roomId: string;
  roomCode: string;
  roomName: string;
  examCapacity: number;
  rowsCount: number;
  columnsCount: number;
  accessibleSeats: number;
}

export interface SeatingCandidateInput {
  candidateId: string;
  studentId: string;
  examRollNumber: string;
  studentName: string;
  className: string;
  accessibleSeat: boolean;
}

export interface AllocatedSeatRecord {
  roomId: string;
  roomName: string;
  candidateId: string;
  studentId: string;
  examRollNumber: string;
  studentName: string;
  className: string;
  rowIndex: number;
  colIndex: number;
  seatCode: string;
}

/** Allocates deterministic row/column seating across configured rooms while respecting strict capacity and class interleaving. */
export function allocateExaminationSeating(input: {
  rooms: readonly SeatingRoomSpec[];
  candidates: readonly SeatingCandidateInput[];
  interleaveClasses?: boolean;
}): {
  seats: AllocatedSeatRecord[];
  unassignedCandidates: SeatingCandidateInput[];
  warnings: string[];
  utilization: Array<{ roomId: string; roomName: string; assigned: number; capacity: number }>;
} {
  const warnings: string[] = [];
  const accessibleQueue = input.candidates.filter((c) => c.accessibleSeat);
  let regularQueue = input.candidates.filter((c) => !c.accessibleSeat);

  if (input.interleaveClasses) {
    const byClass = new Map<string, SeatingCandidateInput[]>();
    for (const c of regularQueue) {
      const list = byClass.get(c.className) ?? [];
      list.push(c);
      byClass.set(c.className, list);
    }
    const mixed: SeatingCandidateInput[] = [];
    const buckets = [...byClass.values()];
    let remaining = true;
    while (remaining) {
      remaining = false;
      for (const b of buckets) {
        const next = b.shift();
        if (next) {
          mixed.push(next);
          remaining = true;
        }
      }
    }
    regularQueue = mixed;
  }

  const orderedQueue = [...accessibleQueue, ...regularQueue];
  const seats: AllocatedSeatRecord[] = [];
  const utilization: Array<{ roomId: string; roomName: string; assigned: number; capacity: number }> = [];

  for (const room of input.rooms) {
    const usableCap = Math.min(room.examCapacity, room.rowsCount * room.columnsCount);
    if (usableCap < room.examCapacity) {
      warnings.push(`Room ${room.roomName} grid (${room.rowsCount}x${room.columnsCount}) caps seats below declared capacity`);
    }
    let assignedInRoom = 0;
    for (let r = 1; r <= room.rowsCount && assignedInRoom < usableCap; r += 1) {
      for (let col = 1; col <= room.columnsCount && assignedInRoom < usableCap; col += 1) {
        const cand = orderedQueue.shift();
        if (!cand) break;
        const rowLetter = String.fromCharCode(64 + ((r - 1) % 26) + 1);
        seats.push({
          roomId: room.roomId,
          roomName: room.roomName,
          candidateId: cand.candidateId,
          studentId: cand.studentId,
          examRollNumber: cand.examRollNumber,
          studentName: cand.studentName,
          className: cand.className,
          rowIndex: r,
          colIndex: col,
          seatCode: `${rowLetter}-${String(col).padStart(2, "0")}`,
        });
        assignedInRoom += 1;
      }
    }
    utilization.push({
      roomId: room.roomId,
      roomName: room.roomName,
      assigned: assignedInRoom,
      capacity: room.examCapacity,
    });
  }

  if (orderedQueue.length > 0) {
    warnings.push(`${orderedQueue.length} candidate(s) could not be seated due to total room capacity limit`);
  }

  return { seats, unassignedCandidates: orderedQueue, warnings, utilization };
}

/** Generates a print-ready Examination Hall Seating Chart PDF buffer. */
export async function renderSeatingPlanPdfBuffer(input: {
  schoolName: string;
  examName: string;
  seats: readonly AllocatedSeatRecord[];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 36 });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(15).text(input.schoolName, { align: "center" });
    doc.fontSize(11).text(`Examination Seating Plan — ${input.examName}`, { align: "center" });
    doc.moveDown(1);

    const byRoom = new Map<string, AllocatedSeatRecord[]>();
    for (const seat of input.seats) {
      const list = byRoom.get(seat.roomName) ?? [];
      list.push(seat);
      byRoom.set(seat.roomName, list);
    }

    for (const [roomName, roomSeats] of byRoom.entries()) {
      doc.fontSize(11).text(`Hall / Room: ${roomName} (${roomSeats.length} candidates)`);
      doc.moveDown(0.3);
      for (const s of roomSeats) {
        doc.fontSize(9).text(`${s.seatCode}  |  ${s.examRollNumber}  |  ${s.studentName}  |  ${s.className}`);
      }
      doc.moveDown(0.8);
    }

    doc.end();
  });
}
