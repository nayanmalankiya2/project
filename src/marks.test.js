import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as api from './api';
import MarksManager from './components/MarksManager';
import { isPassingScore } from './marks';
import StudentDashboard from './pages/StudentDashboard';

jest.mock('./api');
jest.mock('./auth/AuthContext', () => {
  const user = { name: 'Sample Student', role: 'student' };
  return { useAuth: () => ({ user }) };
});

const student = { _id: 'student', name: 'Sample Student', enrolmentNumber: '12345' };
const subjects = [
  { _id: 'math', name: 'Mathematics', code: 'MAT', maxMarks: 100 },
  { _id: 'science', name: 'Science', code: 'SCI', maxMarks: 50 },
  { _id: 'history', name: 'History', code: 'HIS', maxMarks: 50 },
];
const marks = [19, 20, 18].map((marksObtained, index) => ({
  student,
  subject: subjects[index],
  marksObtained,
  maxMarks: 50,
}));

beforeEach(() => {
  api.getStudents.mockResolvedValue({ data: [student] });
  api.getMyStudentProfile.mockResolvedValue({ data: student });
  api.getSubjects.mockResolvedValue({ data: subjects });
  api.getMarks.mockResolvedValue({ data: marks });
});

test('a student passes with 19 out of a saved maximum of 50', async () => {
  render(<StudentDashboard />);

  const mathematics = await screen.findByRole('row', { name: /Mathematics/ });
  expect(within(mathematics).getByRole('cell', { name: '50' })).toBeInTheDocument();
  expect(within(mathematics).getByText('Passed')).toBeInTheDocument();
  expect(screen.getByText('Grade: D')).toBeInTheDocument();

  const science = screen.getByRole('row', { name: /Science/ });
  const history = screen.getByRole('row', { name: /History/ });
  expect(within(science).getByText('Passed')).toBeInTheDocument();
  expect(within(history).getByText('Failed')).toBeInTheDocument();
});

test('the student dashboard displays the enrolment number from the profile', async () => {
  render(<StudentDashboard />);

  expect(await screen.findByText(/Enrolment No\. 12345/)).toBeInTheDocument();
});

test('marks management displays and searches student enrolment numbers', async () => {
  const legacyStudent = { _id: 'legacy', name: 'Former Student', rollNumber: 'S10112' };
  api.getStudents.mockResolvedValueOnce({ data: [student, legacyStudent] });
  render(<MarksManager canEdit />);

  const studentRow = await screen.findByRole('row', { name: /Sample Student/ });
  expect(within(studentRow).getByText('12345')).toBeInTheDocument();
  const search = screen.getByPlaceholderText(/Search by name or enrolment number/);
  fireEvent.change(search, { target: { value: '12345' } });
  expect(screen.getByRole('row', { name: /Sample Student/ })).toBeInTheDocument();
  expect(screen.queryByRole('row', { name: /Former Student/ })).not.toBeInTheDocument();

  fireEvent.click(screen.getByTitle('Edit Marks'));
  expect(screen.getAllByText('12345')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  fireEvent.change(search, { target: { value: 's10112' } });
  const legacyRow = screen.getByRole('row', { name: /Former Student/ });
  expect(within(legacyRow).getByText('S10112')).toBeInTheDocument();
});

test('mark management uses the saved maximum for pass colors and edit limits', async () => {
  render(<MarksManager canEdit />);

  expect(await screen.findByText('19')).toHaveClass('mark-pass');
  expect(screen.getByText('20')).toHaveClass('mark-pass');
  expect(screen.getByText('18')).toHaveClass('mark-fail');

  fireEvent.click(screen.getByTitle('Edit Marks'));
  expect(screen.getByDisplayValue('19')).toHaveAttribute('max', '50');
});

test('clearing a student’s marks asks once and sends one deletion for the student', async () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  api.deleteStudentMarks.mockImplementationOnce(async () => {
    api.getMarks.mockResolvedValueOnce({ data: [] });
  });

  try {
    render(<MarksManager canEdit />);
    const clearButton = await screen.findByTitle('Clear all marks');

    fireEvent.click(clearButton);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(api.deleteStudentMarks).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.click(clearButton);
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(confirm).toHaveBeenLastCalledWith('Delete all marks for Sample Student?');
    expect(api.deleteStudentMarks).toHaveBeenCalledTimes(1);
    expect(api.deleteStudentMarks).toHaveBeenCalledWith(student._id);
    await waitFor(() => expect(screen.getByRole('row', { name: /Sample Student/ })).not.toHaveTextContent('19'));
    expect(screen.queryByTitle('Clear all marks')).not.toBeInTheDocument();
  } finally {
    confirm.mockRestore();
  }
});

test('other maximums still require 40 percent to pass', () => {
  expect(isPassingScore(40, 100)).toBe(true);
  expect(isPassingScore(39, 100)).toBe(false);
  expect(isPassingScore(1.2, 3)).toBe(true);
  expect(isPassingScore(1.19, 3)).toBe(false);
});
