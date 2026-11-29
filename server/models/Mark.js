const mongoose = require('mongoose');

const markSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    marksObtained: { type: Number, required: true, min: 0 },
    maxMarks: {
      type: Number,
      default: 100,
      required: true,
      validate: {
        validator: (value) => Number.isFinite(value) && value > 0,
        message: 'Maximum marks must be greater than zero and finite',
      },
    },
    term: { type: String, default: 'Term 1' },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true, optimisticConcurrency: true }
);

markSchema.pre('validate', function () {
  if (this.marksObtained > this.maxMarks) {
    this.invalidate('marksObtained', 'Marks obtained cannot exceed maximum marks');
  }
});

module.exports = mongoose.model('Mark', markSchema);
