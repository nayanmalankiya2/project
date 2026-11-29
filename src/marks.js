export const getMaximumMarks = (mark, subject) => mark?.maxMarks ?? subject.maxMarks;

export const getPassingMarks = (maxMarks) => maxMarks === 50 ? 19 : maxMarks * 0.4;

export const isPassingScore = (marksObtained, maxMarks, passingMarks = getPassingMarks(maxMarks)) =>
  maxMarks > 0 && marksObtained / maxMarks >= passingMarks / maxMarks - Number.EPSILON;
