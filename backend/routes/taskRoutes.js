
const express = require('express');
const mongoose = require('mongoose');
const Task = require('../models/Task');

const router = express.Router();

// Validate date in YYYY-MM-DD format
const isValidDate = (date) => {
  if (date === '') return true;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const [year, month, day] = date.split('-').map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));

  return (
    parsedDate.getUTCFullYear() === year &&
    parsedDate.getUTCMonth() === month - 1 &&
    parsedDate.getUTCDate() === day
  );
};

// CREATE TASK
router.post('/', async (req, res) => {
  try {
    const {
      title,
      description,
      priority,
      category,
      dueDate,
      completed,
      codeSnippet,
      codeLanguage,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        message: 'Task title is required',
      });
    }

    const taskDate = dueDate || '';

    if (!isValidDate(taskDate)) {
      return res.status(400).json({
        message: 'Due date must be a valid YYYY-MM-DD date',
      });
    }

    const task = await Task.create({
      title: title.trim(),
      description,
      priority,
      category,
      dueDate: taskDate,
      completed,
      codeSnippet,
      codeLanguage,
    });

    res.status(201).json({
      message: 'Task created successfully',
      task,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Error creating task',
      error: error.message,
    });
  }
});

// GET ALL TASKS
router.get('/', async (req, res) => {
  try {
    const tasks = await Task.find().sort({ createdAt: -1 });

    res.status(200).json({
      message: 'Tasks retrieved successfully',
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Error retrieving tasks',
      error: error.message,
    });
  }
});

// GET SINGLE TASK
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
      });
    }

    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
      });
    }

    res.status(200).json({
      message: 'Task retrieved successfully',
      task,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Error retrieving task',
      error: error.message,
    });
  }
});

// UPDATE TASK
router.put('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
      });
    }

    const allowedFields = [
      'title',
      'description',
      'priority',
      'category',
      'dueDate',
      'completed',
      'codeSnippet',
      'codeLanguage',
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (
      updates.title !== undefined &&
      (!updates.title || !updates.title.trim())
    ) {
      return res.status(400).json({
        message: 'Task title cannot be empty',
      });
    }

    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    if (
      updates.dueDate !== undefined &&
      !isValidDate(updates.dueDate)
    ) {
      return res.status(400).json({
        message: 'Due date must be a valid YYYY-MM-DD date',
      });
    }

    const task = await Task.findByIdAndUpdate(
      req.params.id,
      updates,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
      });
    }

    res.status(200).json({
      message: 'Task updated successfully',
      task,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Error updating task',
      error: error.message,
    });
  }
});

// DELETE TASK
router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
      });
    }

    const task = await Task.findByIdAndDelete(req.params.id);

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
      });
    }

    res.status(200).json({
      message: 'Task deleted successfully',
      task,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Error deleting task',
      error: error.message,
    });
  }
});

module.exports = router;
