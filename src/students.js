export const getEnrolmentNumber = (student) =>
  String(student?.enrolmentNumber || student?.rollNumber || '');
