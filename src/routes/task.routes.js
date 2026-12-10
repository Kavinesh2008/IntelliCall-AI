import { Router } from 'express';
import * as taskController from '../controllers/task.controller.js';
import {
  authenticate,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  addTaskCommentValidator,
  createTaskValidator,
  listTasksValidator,
  taskIdParamValidator,
  updateTaskValidator,
} from '../validators/task.validator.js';

const router = Router();

router.use(authenticate, enforceOrganizationScope({ requireAssigned: true }));

router.post('/', validate(createTaskValidator), taskController.createTask);

router.get('/', validate(listTasksValidator), taskController.listTasks);

router.get('/:taskId', validate(taskIdParamValidator), taskController.getTaskById);

router.patch('/:taskId', validate(updateTaskValidator), taskController.updateTask);

router.post(
  '/:taskId/comments',
  validate(addTaskCommentValidator),
  taskController.addTaskComment
);

export default router;
