const express = require('express');
const Mark = require('../models/Mark');
const Student = require('../models/Student');
const Subject = require('../models/Subject');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

const getSubjectMaximum = async (subjectId, requestedMaximum) => {
  const subject = await Subject.findById(subjectId).select('maxMarks');
  if (!subject) throw new Error('Subject not found');
  if (requestedMaximum !== undefined && Number(requestedMaximum) !== subject.maxMarks) {
    throw new Error('Maximum marks must match the subject maximum');
  }
  return subject.maxMarks;
};

const removeMarkIfSubjectWasDeleted = async (mark) => {
  if (await Subject.exists({ _id: mark.subject })) return false;

  // The subject's marks may have been cleared just before this write finished.
  await Mark.deleteOne({ _id: mark._id, subject: mark.subject });
  return true;
};

router.use(protect);

// Faculty can create/update/delete marks (admin is view-only)
// Admin can view all marks
// Student can view their own marks

// @route   GET /api/marks
// @desc    Get all marks (admin/faculty) or own marks (student)
router.get('/', async (req, res) => {
  try {
    const query = Mark.find();
    if (req.user.role === 'student') {
      const student = await Student.findOne({ user: req.user._id });
      if (!student) return res.json([]);
      query.where('student').equals(student._id);
    } else {
      query.populate('student', 'name enrolmentNumber rollNumber className');
    }

    const marks = await query.populate('subject', 'name code maxMarks');
    res.json(marks.filter((mark) => mark.subject));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   POST /api/marks
// @desc    Add marks (faculty only)
router.post('/', authorize('faculty'), async (req, res) => {
  try {
    const maxMarks = await getSubjectMaximum(req.body.subject, req.body.maxMarks);
    const mark = await Mark.create({ ...req.body, maxMarks });
    if (await removeMarkIfSubjectWasDeleted(mark)) {
      return res.status(409).json({ message: 'The subject was deleted while saving this mark.' });
    }
    res.status(201).json(mark);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// @route   PUT /api/marks/:id
// @desc    Update marks (faculty only)
router.put('/:id', authorize('faculty'), async (req, res) => {
  try {
    const mark = await Mark.findById(req.params.id);
    if (!mark) return res.status(404).json({ message: 'Mark not found' });

    for (const field of ['student', 'subject', 'marksObtained', 'term', 'date']) {
      if (req.body[field] !== undefined) mark.set(field, req.body[field]);
    }

    const requestedMaximum = req.body.maxMarks;
    const subjectChanged = mark.isModified('subject');
    if (subjectChanged || (requestedMaximum !== undefined && Number(requestedMaximum) !== mark.maxMarks)) {
      mark.maxMarks = await getSubjectMaximum(mark.subject, requestedMaximum);
    }

    await mark.save();
    if (subjectChanged && (await removeMarkIfSubjectWasDeleted(mark))) {
      return res.status(409).json({ message: 'The subject was deleted while saving this mark.' });
    }
    res.json(mark);
  } catch (err) {
    if (err.name === 'VersionError') {
      return res.status(409).json({ message: 'This mark changed while you were editing it. Reload and try again.' });
    }
    res.status(400).json({ message: err.message });
  }
});

// @route   DELETE /api/marks/student/:studentId
// @desc    Delete all marks for one student (faculty only)
router.delete('/student/:studentId', authorize('faculty'), async (req, res) => {
  try {
    const { deletedCount } = await Mark.deleteMany({ student: req.params.studentId });
    res.json({ deletedCount });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid student ID' });
    }
    res.status(500).json({ message: err.message });
  }
});

// @route   DELETE /api/marks/:id
// @desc    Delete marks (faculty only)
router.delete('/:id', authorize('faculty'), async (req, res) => {
  try {
    const mark = await Mark.findByIdAndDelete(req.params.id);
    if (!mark) return res.status(404).json({ message: 'Mark not found' });
    res.json({ message: 'Mark deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
