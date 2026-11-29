import React from 'react';
import { getMaximumMarks, getPassingMarks, isPassingScore } from '../marks';
import { getEnrolmentNumber } from '../students';

// Compute performance index from a student's marks
export const computePerformance = (marks) => {
  // A deleted subject is returned as null when the API populates its marks.
  const marksWithSubjects = (marks ?? []).filter((mark) => mark.subject);
  if (marksWithSubjects.length === 0) {
    return {
      totalObtained: 0,
      totalMax: 0,
      percentage: 0,
      subjectsCovered: 0,
      index: 0,
      grade: 'N/A',
    };
  }

  let totalObtained = 0;
  let totalMax = 0;
  let totalPassingMarks = 0;

  marksWithSubjects.forEach((mark) => {
    const maxMarks = getMaximumMarks(mark, mark.subject) || 100;
    totalObtained += mark.marksObtained;
    totalMax += maxMarks;
    totalPassingMarks += getPassingMarks(maxMarks);
  });

  const percentage = (totalObtained / totalMax) * 100;
  const subjectsCovered = marksWithSubjects.length;

  // Performance Index: normalized 0-10 scale based on percentage
  const index = Number(((percentage / 10) * 1).toFixed(2));

  let grade;
  if (percentage >= 90) grade = 'A+';
  else if (percentage >= 80) grade = 'A';
  else if (percentage >= 70) grade = 'B+';
  else if (percentage >= 60) grade = 'B';
  else if (percentage >= 50) grade = 'C';
  else if (isPassingScore(totalObtained, totalMax, totalPassingMarks)) grade = 'D';
  else grade = 'F';

  return {
    totalObtained,
    totalMax,
    percentage: percentage.toFixed(2),
    subjectsCovered,
    index: index.toFixed(1),
    grade,
  };
};

const PerformanceCard = ({ student, marks, compact }) => {
  const perf = computePerformance(marks);

  const indexValue = parseFloat(perf.index) || 0;
  const ringColor = indexValue >= 8 ? '#22c55e' : indexValue >= 6 ? '#f59e0b' : '#ef4444';

  return (
    <div className="performance-card">
      <div className="perf-header">
        <div className="perf-ring" style={{ background: `conic-gradient(${ringColor} ${indexValue * 36}deg, #e5e7eb 0deg)` }}>
          <div className="perf-ring-inner">
            <span className="perf-index">{perf.index}</span>
            <span className="perf-index-label">/ 10</span>
          </div>
        </div>
        <div className="perf-details">
          <h3>{student?.name || 'Student'}</h3>
          {!compact && (
            <>
              <span className="perf-roll">
                Enrolment No. {getEnrolmentNumber(student) || '—'} | {student?.className}
              </span>
              <span className={`badge ${perf.grade === 'N/A' ? 'badge-neutral' : 'badge-grade'}`}>Grade: {perf.grade}</span>
            </>
          )}
          {compact && <span className={`badge ${perf.grade === 'N/A' ? 'badge-neutral' : 'badge-grade'}`}>{perf.grade}</span>}
        </div>
      </div>
      {!compact && (
        <div className="perf-stats">
          <div className="perf-stat">
            <span className="perf-stat-value">{perf.percentage}%</span>
            <span className="perf-stat-label">Percentage</span>
          </div>
          <div className="perf-stat">
            <span className="perf-stat-value">{perf.subjectsCovered}</span>
            <span className="perf-stat-label">Subjects</span>
          </div>
          <div className="perf-stat">
            <span className="perf-stat-value">{perf.totalObtained}/{perf.totalMax}</span>
            <span className="perf-stat-label">Total Marks</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default PerformanceCard;
