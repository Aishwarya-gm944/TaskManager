
const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: '',
      trim: true,
    },

    priority: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: 'Medium',
    },

    category: {
      type: String,
      enum: ['Work', 'Personal', 'Study', 'Other'],
      default: 'Other',
    },

    dueDate: {
      type: String,
      default: '',
    },

    completed: {
      type: Boolean,
      default: false,
    },

    codeSnippet: {
      type: String,
      default: '',
    },

    codeLanguage: {
      type: String,
      default: 'JavaScript',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Task', taskSchema);
