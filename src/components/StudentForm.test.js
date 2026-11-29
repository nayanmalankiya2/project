import { fireEvent, render, screen } from '@testing-library/react';
import StudentForm from './StudentForm';

const student = {
  name: 'Sample Student',
  enrolmentNumber: '12345',
  className: 'DIVISION-A',
  email: 'student@example.com',
  phone: '1234567890',
};

test.each(['DIVISION-A', '10-A'])('saves a phone edit with the existing %s division', (className) => {
  const onSubmit = jest.fn();
  render(<StudentForm initialData={{ ...student, className }} onSubmit={onSubmit} />);

  expect(screen.getByRole('combobox')).toHaveValue(className);
  fireEvent.change(screen.getByPlaceholderText('10-digit phone number'), {
    target: { value: '9876543210' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Update' }));

  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
    className,
    phone: '9876543210',
  }));
});

test('saves a newly selected division', () => {
  const onSubmit = jest.fn();
  render(<StudentForm initialData={student} onSubmit={onSubmit} />);

  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'DIVISION-B' } });
  fireEvent.click(screen.getByRole('button', { name: 'Update' }));

  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ className: 'DIVISION-B' }));
});
