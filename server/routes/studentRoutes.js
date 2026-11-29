const express = require('express');
const bcrypt = require('bcryptjs');
const Student = require('../models/Student');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
const studentProfileFields = ['name', 'enrolmentNumber', 'className', 'email', 'phone', 'address'];

const saveStudentLogin = async (student, user, undoProfileLink) => {
  const link = { _id: student._id, user: user._id };
  try {
    await user.save();
  } catch (err) {
    // The login write may have reached the database before failing.
    await User.findByIdAndDelete(user._id);
    await undoProfileLink(link);
    throw err;
  }

  if (await Student.exists(link)) return true;

  await User.findByIdAndDelete(user._id);
  return false;
};

// @route   GET /api/students/me
// @desc    Get the logged-in student's own profile (accessible by any authenticated user)
router.get('/me', protect, async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.user._id }).populate('user', 'name username email');
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }
    res.json(student);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   PUT /api/students/me
// @desc    Update own profile (students only): name, email, phone, address — NOT username or password
router.put('/me', protect, authorize('student'), async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.user._id });
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    // Whitelist — students can only update these fields
    const { name, email } = req.body;
    let changed = false;

    ['name', 'email', 'phone', 'address'].forEach((key) => {
      if (req.body[key] !== undefined) {
        student[key] = req.body[key];
        changed = true;
      }
    });

    if (!changed) {
      return res.status(400).json({ message: 'Nothing to update' });
    }

    await student.save();

    // Sync the linked login account (name/email only — username & password are never touched)
    if (student.user) {
      const updates = {};
      if (name !== undefined) updates.name = name;
      if (email !== undefined) updates.email = email;
      if (Object.keys(updates).length > 0) {
        await User.findByIdAndUpdate(student.user, updates);
      }
    }

    res.json(student);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Admin and Faculty can manage students (faculty = student control only)
router.use(protect, authorize('admin', 'faculty'));

// @route   GET /api/students
router.get('/', async (req, res) => {
  try {
    const students = await Student.find().populate('user', 'name username email');
    res.json(students);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   GET /api/students/:id
router.get('/:id', async (req, res) => {
  try {
    const student = await Student.findById(req.params.id).populate('user', 'name username email');
    if (!student) return res.status(404).json({ message: 'Student not found' });
    res.json(student);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   POST /api/students
// @desc    Create a student. If username & password provided, also creates a linked student login account
router.post('/', async (req, res) => {
  try {
    const { username, password, ...studentData } = req.body;

    let user = null;
    if (username && password) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      user = new User({
        name: studentData.name,
        username,
        email: studentData.email || null,
        password: hashedPassword,
        role: 'student',
      });
    }

    const student = await Student.create({ ...studentData, user: user?._id ?? null });
    if (user && !(await saveStudentLogin(student, user, (link) => Student.findOneAndDelete(link)))) {
      return res.status(409).json({ message: 'The student profile changed while creating the login.' });
    }

    res.status(201).json(student);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// @route   PUT /api/students/:id
// @desc    Update a student. If username/password provided, creates or updates the linked student login account
router.put('/:id', async (req, res) => {
  try {
    if (Object.hasOwn(req.body, 'user')) {
      return res.status(400).json({ message: 'This form cannot change the linked login account.' });
    }
    const { username, password } = req.body;

    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });

    for (const field of studentProfileFields) {
      if (Object.hasOwn(req.body, field)) student.set(field, req.body[field]);
    }

    const previousUserId = student.user ?? null;
    let newUser = null;
    // Create or update linked user account
    if (username) {
      const user = previousUserId ? await User.findById(previousUserId).select('name role') : null;
      if (user) {
        if (user.role !== 'student') {
          return res.status(409).json({ message: 'Only student login accounts can be edited here.' });
        }
        await student.validate();
        const updates = { name: Object.hasOwn(req.body, 'name') ? student.name : user.name, username };
        if (password) {
          const salt = await bcrypt.genSalt(10);
          updates.password = await bcrypt.hash(password, salt);
        }
        const result = await User.updateOne({ _id: user._id, role: 'student' }, updates, { runValidators: true });
        if (result.matchedCount === 0) {
          return res.status(409).json({ message: 'The linked student login changed while it was being edited.' });
        }
      } else {
        const salt = await bcrypt.genSalt(10);
        newUser = new User({
          name: student.name,
          username,
          email: student.email || null,
          password: await bcrypt.hash(password || 'student123', salt),
          role: 'student',
        });
        // Only attach the new login if the original link is still current.
        student.$where = { user: previousUserId };
        student.user = newUser._id;
      }
    }

    await student.save();
    if (newUser) {
      const loginSaved = await saveStudentLogin(student, newUser, (link) =>
        Student.updateOne(link, { $set: { user: previousUserId } })
      );
      if (!loginSaved) {
        return res.status(409).json({ message: 'The student profile changed while creating the login.' });
      }
    }

    res.json(student);
  } catch (err) {
    if (err.name === 'DocumentNotFoundError') {
      return res.status(409).json({ message: 'The student profile changed while it was being edited.' });
    }
    res.status(400).json({ message: err.message });
  }
});

// @route   DELETE /api/students/:id
router.delete('/:id', async (req, res) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    // Also delete related marks
    const Mark = require('../models/Mark');
    await Mark.deleteMany({ student: req.params.id });
    // Delete linked user account if exists
    if (student.user) {
      await User.findByIdAndDelete(student.user);
    }
    res.json({ message: 'Student deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
