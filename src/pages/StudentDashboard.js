import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import PerformanceCard from '../components/PerformanceCard';
import * as api from '../api';
import { useAuth } from '../auth/AuthContext';
import { getMaximumMarks, isPassingScore } from '../marks';
import { getEnrolmentNumber } from '../students';
// REMOVED: import StudentProfileForm from '../components/StudentProfileForm'; - students cannot edit profile

const StudentDashboard = () => {
  const { user } = useAuth();
  const [marks, setMarks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);

useEffect(() => {
    const load = async () => {
      try {
        const [markRes, subRes, profileRes] = await Promise.all([
          api.getMarks(),
          api.getSubjects(),
          api.getMyStudentProfile(),
        ]);
        setMarks(markRes.data);
        setSubjects(subRes.data);
        const profile = profileRes.data;
        setStudent({
          name: profile.name || user.name,
          enrolmentNumber: getEnrolmentNumber(profile),
          className: profile.className || '—',
          email: profile.email || '',
          phone: profile.phone || '',
          address: profile.address || '',
        });
      } catch (err) {
        // fallback to basic info if profile fetch fails
        setStudent({ name: user.name, className: '—' });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  return (
    <div className="dashboard">
      <Navbar title="Student Dashboard - View Only" />
      {loading ? (
        <div className="loading">Loading...</div>
      ) : (
        <>
          <div className="student-hero">
            <div className="student-hero-info">
              <h2>Welcome, {user.name} 👋</h2>
              <p>Your academic performance index and marks</p>
            </div>
            <PerformanceCard student={student} marks={marks} />
          </div>

          <div className="panel">
            <div className="panel-header"><h2>📋 Subject-wise Marks</h2></div>
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Code</th>
                    <th>Marks Obtained</th>
                    <th>Max Marks</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((sub) => {
                    const mark = marks.find((x) => x.subject?._id === sub._id);
                    const maxMarks = getMaximumMarks(mark, sub);
                    const passed = mark && isPassingScore(mark.marksObtained, maxMarks);
                    return (
                      <tr key={sub._id}>
                        <td><strong>{sub.name}</strong></td>
                        <td><span className="badge badge-neutral">{sub.code}</span></td>
                        <td className={mark && !passed ? 'mark-fail' : ''}>{mark ? mark.marksObtained : '—'}</td>
                        <td>{maxMarks}</td>
                        <td>
                          {mark ? (
                            <span className={`badge ${passed ? 'badge-pass' : 'badge-fail'}`}>
                              {passed ? 'Passed' : 'Failed'}
                            </span>
                          ) : (
                            <span className="badge badge-neutral">Not available</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default StudentDashboard;
