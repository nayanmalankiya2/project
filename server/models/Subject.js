const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    maxMarks: {
      type: Number,
      default: 100,
      required: true,
      validate: {
        validator: (value) => Number.isFinite(value) && value > 0,
        message: 'Maximum marks must be greater than zero and finite',
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Subject', subjectSchema);
