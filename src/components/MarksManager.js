import React, { useState, useEffect, useCallback } from 'react';
import * as api from '../api';
import MarksForm from './MarksForm';
import { getMaximumMarks, isPassingScore } from '../marks';
import { getEnrolmentNumber } from '../students';

const MarksManager = ({ canEdit = false }) => {
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [marks, setMarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [stu, sub, mark] = await Promise.all([api.getStudents(), api.getSubjects(), api.getMarks()]);
      setStudents(stu.data);
      setSubjects(sub.data);
      setMarks(mark.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const studentMarks = (studentId) => marks.filter((m) => m.student?._id === studentId);
  const studentHasMarks = (studentId) => studentMarks(studentId).length > 0;

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
  };

  const query = search.toLowerCase();
  const filtered = students.filter((student) =>
    student.name.toLowerCase().includes(query) ||
    getEnrolmentNumber(student).toLowerCase().includes(query)
  );

  const openForm = (student) => {
    setSelectedStudent(student);
    setShowForm(true);
  };

  const handleSubmit = async (values) => {
    try {
      const student = selectedStudent;
      const existing = studentMarks(student._id);

      // For each subject, create or update the mark
      const ops = subjects.map(async (sub) => {
        const value = values[sub._id];
        if (value === '' || value === undefined) {
          return; // empty = leave as-is
        }
        const existingMark = existing.find((m) => m.subject?._id === sub._id);
        const payload = {
          student: student._id,
          subject: sub._id,
          marksObtained: Number(value),
          term: 'Term 1',
          date: new Date(),
        };
        if (existingMark) {
          await api.updateMark(existingMark._id, { marksObtained: Number(value) });
        } else {
          await api.createMark(payload);
        }
      });
      await Promise.all(ops);

      setShowForm(false);
      setSelectedStudent(null);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save marks');
    }
  };

  const handleClearMarks = async (student) => {
    if (window.confirm(`Delete all marks for ${student.name}?`)) {
      try {
        await api.deleteStudentMarks(student._id);
        loadData();
      } catch (err) {
        alert(err.response?.data?.message || 'Failed to clear marks');
      }
    }
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>📝 Marks Management {!canEdit && <span className="badge badge-neutral">View Only</span>}</h2>
        <div className="search-bar">
          <input
            placeholder="🔍 Search by name or enrolment number..."
            value={search}
            onChange={handleSearchChange}
          />
        </div>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {loading ? (
        <div className="loading">Loading...</div>
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Student</th>
                {subjects.map((sub) => (
                  <th key={sub._id}>{sub.name} <span className="th-sub">({sub.code})</span></th>
                ))}
                {canEdit && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={subjects.length + (canEdit ? 2 : 1)} className="empty-cell">No students found</td></tr>
              )}
              {filtered.map((student) => (
                <tr key={student._id}>
                  <td>
                    <strong>{student.name}</strong>
                    <span className="student-email">{getEnrolmentNumber(student) || '—'}</span>
                  </td>
                  {subjects.map((sub) => {
                    const existing = studentMarks(student._id).find((m) => m.subject?._id === sub._id);
                    const passed = existing && isPassingScore(existing.marksObtained, getMaximumMarks(existing, sub));
                    return (
                      <td key={sub._id}>
                        {existing ? (
                          <div className="mark-cell">
                            <span className={`mark-score ${passed ? 'mark-pass' : 'mark-fail'}`}>
                              {existing.marksObtained}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                    );
                  })}
                  {canEdit && (
                    <td className="actions-cell">
                      <button
                        className="btn-icon"
                        title="Edit Marks"
                        onClick={() => openForm(student)}
                      >
                        ✏️
                      </button>
                      {studentHasMarks(student._id) && (
                        <button
                          className="btn-icon btn-danger"
                          title="Clear all marks"
                          onClick={() => handleClearMarks(student)}
                        >
                          🗑️
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && selectedStudent && (
        <MarksForm
          student={selectedStudent}
          subjects={subjects}
          existingMarks={studentMarks(selectedStudent._id)}
          onSubmit={handleSubmit}
          onCancel={() => { setShowForm(false); setSelectedStudent(null); }}
          isEdit={studentHasMarks(selectedStudent._id)}
        />
      )}
    </div>
  );
};

export default MarksManager;
