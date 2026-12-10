import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as taskService from '../services/task.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(HTTP_STATUS.CREATED, 'Task created successfully', { task })
    );
});

export const listTasks = asyncHandler(async (req, res) => {
  const { tasks, meta } = await taskService.listTasks({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Tasks retrieved successfully',
        { tasks },
        meta
      )
    );
});

export const getTaskById = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById({
    actor: req.user,
    taskId: req.params.taskId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Task retrieved successfully', { task }));
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask({
    actor: req.user,
    taskId: req.params.taskId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Task updated successfully', { task }));
});

export const addTaskComment = asyncHandler(async (req, res) => {
  const task = await taskService.addTaskComment({
    actor: req.user,
    taskId: req.params.taskId,
    content: req.body.content,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(HTTP_STATUS.CREATED, 'Task comment added successfully', {
        task,
      })
    );
});
