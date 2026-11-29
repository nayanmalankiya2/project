import { computePerformance } from './PerformanceCard';

test('calculates performance from marks with existing subjects', () => {
  const marks = [
    { subject: { _id: 'math' }, marksObtained: 75, maxMarks: 100 },
    { subject: null, marksObtained: 100, maxMarks: 100 },
    { subject: { _id: 'science' }, marksObtained: 0, maxMarks: 50 },
  ];

  expect(computePerformance(marks)).toEqual({
    totalObtained: 75,
    totalMax: 150,
    percentage: '50.00',
    subjectsCovered: 2,
    index: '5.0',
    grade: 'C',
  });
});

test('shows no results when all marked subjects were deleted', () => {
  const marks = [{ subject: null, marksObtained: 100, maxMarks: 100 }];

  expect(computePerformance(marks)).toEqual({
    totalObtained: 0,
    totalMax: 0,
    percentage: 0,
    subjectsCovered: 0,
    index: 0,
    grade: 'N/A',
  });
});
