import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CheckSquare, LayoutGrid, List, MessageSquare, Plus, Search } from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DataTable } from '../../components/common/DataTable';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { Select } from '../../components/common/Select';
import { ROLES, TASK_PRIORITY, TASK_STATUS } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { employeeService } from '../../services/employees/employeeService';
import { taskService } from '../../services/tasks/taskService';
import type { AuthUser, PaginationMeta, TaskRecord } from '../../types/api';
import { formatDateTime, getId } from '../../utils/format';

export const TasksPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canAssignOthers = [ROLES.SUPER_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER].includes(
    user?.role as typeof ROLES.SUPER_ADMIN
  );

  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [employees, setEmployees] = useState<AuthUser[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({
    title: '',
    description: '',
    priority: TASK_PRIORITY.MEDIUM as string,
    dueDate: '',
    assignedTo: '',
  });

  const [detailTask, setDetailTask] = useState<TaskRecord | null>(null);
  const [commentText, setCommentText] = useState('');

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await taskService.list({
        page,
        limit: viewMode === 'board' ? 50 : 10,
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setTasks(res.tasks);
      setMeta(res.meta);

      if (canAssignOthers) {
        const empRes = await employeeService.list({ limit: 100 });
        setEmployees(empRes.employees);
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, viewMode, search, statusFilter, canAssignOthers]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await taskService.create({
        title: formState.title,
        priority: formState.priority,
        dueDate: new Date(formState.dueDate).toISOString(),
        ...(formState.description ? { description: formState.description } : {}),
        ...(formState.assignedTo ? { assignedTo: formState.assignedTo } : {}),
      });
      showToast({ title: 'Task created', variant: 'success' });
      setCreateOpen(false);
      setFormState({ title: '', description: '', priority: TASK_PRIORITY.MEDIUM, dueDate: '', assignedTo: '' });
      await loadTasks();
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (task: TaskRecord, status: string) => {
    try {
      const updated = await taskService.update(task._id, { status });
      showToast({ title: `Task moved to ${status}`, variant: 'success' });
      if (detailTask?._id === task._id) setDetailTask(updated);
      await loadTasks();
    } catch (err) {
      showToast({ title: 'Update failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTask || !commentText.trim()) return;
    try {
      const updated = await taskService.addComment(detailTask._id, commentText.trim());
      setDetailTask(updated);
      setCommentText('');
      showToast({ title: 'Comment posted', variant: 'success' });
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const boardCols = [TASK_STATUS.TODO, TASK_STATUS.IN_PROGRESS, TASK_STATUS.COMPLETED, TASK_STATUS.OVERDUE];

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadTasks} />}

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#A5B4C8]" />
              <input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search tasks..."
                className="h-10 w-full rounded-xl border border-slate-700/60/20 neu-inset pl-9 pr-3 text-sm text-[#F8FAFC] focus:border-[#3B6FF5] focus:outline-none"
              />
            </div>
            <div className="w-40">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
                placeholder="All Statuses"
                options={Object.values(TASK_STATUS).map((s) => ({ label: s, value: s }))}
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-xl border border-slate-700/60/20 neu-inset p-1">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs ${
                  viewMode === 'table' ? 'bg-[#3B6FF5] text-white text-[#38BDF8]' : 'text-[#A5B4C8]'
                }`}
              >
                <List className="h-3.5 w-3.5" /> Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('board')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs ${
                  viewMode === 'board' ? 'bg-[#3B6FF5] text-white text-[#38BDF8]' : 'text-[#A5B4C8]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Board
              </button>
            </div>
            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              New Task
            </Button>
          </div>
        </div>

        {viewMode === 'table' ? (
          <>
            <DataTable
              data={tasks}
              loading={loading}
              rowKey={(t) => t._id}
              onRowClick={setDetailTask}
              emptyState={
                <EmptyState
                  icon={<CheckSquare className="h-5 w-5" />}
                  title="No tasks yet"
                  description="Create operational tasks to coordinate follow-ups, quotes, and reviews."
                  action={<Button onClick={() => setCreateOpen(true)}>Create Task</Button>}
                />
              }
              columns={[
                {
                  key: 'title',
                  header: 'Task',
                  render: (t) => (
                    <div>
                      <p className="font-semibold text-[#F8FAFC]">{t.title}</p>
                      <p className="line-clamp-1 text-xs text-[#A5B4C8]">{t.description || '—'}</p>
                    </div>
                  ),
                },
                {
                  key: 'assignee',
                  header: 'Assigned To',
                  render: (t) => (
                    <span className="text-xs text-[#A5B4C8]">
                      {typeof t.assignedTo === 'object' && t.assignedTo
                        ? t.assignedTo.fullName
                        : 'Personal'}
                    </span>
                  ),
                },
                {
                  key: 'priority',
                  header: 'Priority',
                  render: (t) => <Badge variant={getStatusVariant(t.priority)}>{t.priority}</Badge>,
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (t) => <Badge variant={getStatusVariant(t.status)}>{t.status}</Badge>,
                },
                {
                  key: 'due',
                  header: 'Due Date',
                  render: (t) => <span className="text-xs text-[#A5B4C8]">{formatDateTime(t.dueDate)}</span>,
                },
                {
                  key: 'actions',
                  header: 'Quick Complete',
                  className: 'text-right',
                  render: (t) =>
                    t.status !== TASK_STATUS.COMPLETED ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleStatusChange(t, TASK_STATUS.COMPLETED);
                        }}
                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-[#38BDF8]" />}
                      >
                        Complete
                      </Button>
                    ) : (
                      <span className="text-xs text-[#38BDF8]">Completed</span>
                    ),
                },
              ]}
            />
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {boardCols.map((col) => {
              const items = tasks.filter((t) => t.status === col);
              return (
                <div key={col} className="rounded-xl border border-slate-700/60/20 neu-inset p-3">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F8FAFC]">{col}</span>
                    <Badge variant="neutral">{items.length}</Badge>
                  </div>
                  <div className="space-y-2.5">
                    {items.map((t) => (
                      <div
                        key={t._id}
                        onClick={() => setDetailTask(t)}
                        className="cursor-pointer rounded-xl border border-slate-700/60/20 bg-[#101714] p-3 hover:border-[#00C878]/40"
                      >
                        <p className="text-xs font-semibold text-[#F8FAFC]">{t.title}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <Badge variant={getStatusVariant(t.priority)}>{t.priority}</Badge>
                          <span className="text-xs text-[#A5B4C8]">{formatDateTime(t.dueDate)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Task">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Task Title"
            required
            value={formState.title}
            onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
          />
          <Input
            label="Description (Optional)"
            value={formState.description}
            onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Priority"
              value={formState.priority}
              onChange={(e) => setFormState((s) => ({ ...s, priority: e.target.value }))}
              options={Object.values(TASK_PRIORITY).map((p) => ({ label: p, value: p }))}
            />
            <Input
              label="Due Date & Time"
              type="datetime-local"
              required
              value={formState.dueDate}
              onChange={(e) => setFormState((s) => ({ ...s, dueDate: e.target.value }))}
            />
          </div>
          {canAssignOthers && (
            <Select
              label="Assign To (Defaults to you)"
              value={formState.assignedTo}
              onChange={(e) => setFormState((s) => ({ ...s, assignedTo: e.target.value }))}
              placeholder="Assign to myself"
              options={employees.map((e) => ({
                label: `${e.fullName} (${e.role})`,
                value: getId(e),
              }))}
            />
          )}
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Task
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailTask)}
        onClose={() => setDetailTask(null)}
        title={detailTask?.title || 'Task Details'}
      >
        {detailTask && (
          <div className="space-y-4 text-xs">
            <p className="text-[#A5B4C8]">{detailTask.description || 'No description provided.'}</p>
            <div className="flex flex-wrap gap-2">
              {Object.values(TASK_STATUS).map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={detailTask.status === st ? 'primary' : 'secondary'}
                  onClick={() => handleStatusChange(detailTask, st)}
                >
                  {st}
                </Button>
              ))}
            </div>

            <div className="border-t border-slate-700/60/20 pt-4">
              <p className="mb-2 flex items-center gap-1.5 font-semibold text-[#F8FAFC]">
                <MessageSquare className="h-3.5 w-3.5 text-[#38BDF8]" /> Comments
              </p>
              <form onSubmit={handleAddComment} className="mb-3 flex gap-2">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write an update..."
                  className="h-9 flex-1 rounded-xl border border-slate-700/60/20 neu-inset px-3 text-xs text-[#F8FAFC] focus:border-[#3B6FF5] focus:outline-none"
                />
                <Button size="sm" type="submit">Post</Button>
              </form>
              <div className="max-h-44 space-y-2 overflow-y-auto">
                {(detailTask.comments || []).length === 0 ? (
                  <p className="text-[#A5B4C8]">No comments yet.</p>
                ) : (
                  (detailTask.comments || []).map((c, idx) => (
                    <div key={idx} className="rounded-xl neu-inset p-3">
                      <p className="text-[#F8FAFC]">{c.content}</p>
                      <p className="mt-1 text-xs text-[#A5B4C8]">{formatDateTime(c.createdAt)}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
