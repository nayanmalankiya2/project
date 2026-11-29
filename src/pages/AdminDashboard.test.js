import { fireEvent, render, screen, within } from '@testing-library/react';
import * as api from '../api';
import AdminDashboard from './AdminDashboard';

jest.mock('../api');
jest.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { name: 'Admin', role: 'admin' } }),
}));

afterEach(() => jest.restoreAllMocks());

test('deleting a subject refreshes the admin marks count without switching tabs', async () => {
  const science = { _id: 'science', name: 'Science', code: 'SCI', maxMarks: 50 };
  const mathematics = { _id: 'math', name: 'Mathematics', code: 'MAT', maxMarks: 50 };
  let subjects = [science, mathematics];
  let marks = [{ subject: science }, { subject: mathematics }];
  api.getUsers.mockResolvedValue({ data: [] });
  api.getStudents.mockResolvedValue({ data: [] });
  api.getSubjects.mockImplementation(async () => ({ data: subjects }));
  api.getMarks.mockImplementation(async () => ({ data: marks }));
  api.deleteSubject.mockImplementation(async (id) => {
    subjects = subjects.filter((subject) => subject._id !== id);
    marks = marks.filter((mark) => mark.subject._id !== id);
  });
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);

  render(<AdminDashboard />);

  const marksCard = within(screen.getByRole('group', { name: 'Marks Entries' }));
  expect(await marksCard.findByRole('heading', { name: '2' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Subjects/ }));
  const scienceRow = await screen.findByRole('row', { name: /Science/ });
  fireEvent.click(within(scienceRow).getByTitle('Delete'));

  expect(confirm).toHaveBeenCalledWith('Delete this subject and all of its marks?');
  expect(api.deleteSubject).toHaveBeenCalledWith('science');
  expect(await marksCard.findByRole('heading', { name: '1' })).toBeInTheDocument();
  expect(screen.queryByRole('row', { name: /Science/ })).not.toBeInTheDocument();
  expect(screen.getByRole('row', { name: /Mathematics/ })).toBeInTheDocument();
});
