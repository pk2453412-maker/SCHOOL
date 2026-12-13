export interface LmsRepositoryContract {
  listDigitalClassrooms(schoolId: string, academicSessionId?: string): Promise<unknown[]>;
  listPublishedCourses(schoolId: string, classroomId?: string): Promise<unknown[]>;
}
