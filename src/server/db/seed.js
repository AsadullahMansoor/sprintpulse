import { hashPassword } from '../auth/crypto.js';
import { createEmptyState } from './store.js';

/**
 * Populate a store with a realistic multi-sprint team workspace for demos.
 * @param {import('./store.js').JsonStore} store
 */
export async function seedDemoWorkspace(store) {
  const state = createEmptyState();
  const demoPass = hashPassword('demo1234');

  const users = [
    {
      id: 'usr_asad',
      name: 'Asadullah Mansoor',
      email: 'asad@sprintpulse.dev',
      title: 'Lead Full-Stack Engineer',
      avatarColor: '#2563eb',
      passwordHash: demoPass,
      createdAt: '2025-06-05T09:00:00.000Z'
    },
    {
      id: 'usr_sara',
      name: 'Sara Khalid',
      email: 'sara@sprintpulse.dev',
      title: 'Product Designer',
      avatarColor: '#0d9488',
      passwordHash: demoPass,
      createdAt: '2025-06-06T10:30:00.000Z'
    },
    {
      id: 'usr_bilal',
      name: 'Bilal Ahmed',
      email: 'bilal@sprintpulse.dev',
      title: 'Backend Engineer',
      avatarColor: '#7c3aed',
      passwordHash: demoPass,
      createdAt: '2025-06-07T11:15:00.000Z'
    }
  ];

  const projects = [
    {
      id: 'prj_core',
      key: 'PULSE',
      name: 'SprintPulse Platform',
      description: 'Core collaboration platform: real-time Kanban board, sprint analytics, and time tracking.',
      nextIssueNumber: 11,
      members: [
        { userId: 'usr_asad', role: 'admin', joinedAt: '2025-06-05T09:10:00.000Z' },
        { userId: 'usr_sara', role: 'member', joinedAt: '2025-06-06T10:35:00.000Z' },
        { userId: 'usr_bilal', role: 'member', joinedAt: '2025-06-07T11:20:00.000Z' }
      ],
      createdAt: '2025-06-05T09:10:00.000Z',
      updatedAt: '2025-09-20T14:00:00.000Z'
    }
  ];

  const sprints = [
    {
      id: 'spr_1',
      projectId: 'prj_core',
      name: 'Sprint 1 — Core API & Auth',
      goal: 'Ship session authentication, project RBAC, and persistent task storage.',
      status: 'completed',
      startDate: '2025-07-01',
      endDate: '2025-07-14',
      startedAt: '2025-07-01T09:00:00.000Z',
      completedAt: '2025-07-14T18:00:00.000Z',
      createdAt: '2025-06-29T12:00:00.000Z'
    },
    {
      id: 'spr_2',
      projectId: 'prj_core',
      name: 'Sprint 2 — Kanban & Real-Time Sync',
      goal: 'Deliver drag-and-drop board, live SSE updates, and time logging.',
      status: 'active',
      startDate: '2025-09-15',
      endDate: '2025-09-29',
      startedAt: '2025-09-15T09:00:00.000Z',
      completedAt: null,
      createdAt: '2025-09-12T10:00:00.000Z'
    },
    {
      id: 'spr_3',
      projectId: 'prj_core',
      name: 'Sprint 3 — Reporting & Export',
      goal: 'Executive burndown charts, CSV exports, and audit filters.',
      status: 'planned',
      startDate: '2025-10-01',
      endDate: '2025-10-14',
      startedAt: null,
      completedAt: null,
      createdAt: '2025-09-18T14:00:00.000Z'
    }
  ];

  const tasks = [
    {
      id: 'tsk_1',
      projectId: 'prj_core',
      sprintId: 'spr_1',
      code: 'PULSE-1',
      title: 'Implement scrypt password hashing and HMAC session cookies',
      description: 'Use Node crypto scrypt with timing-safe verification and HttpOnly cookies.',
      status: 'done',
      priority: 'high',
      storyPoints: 5,
      labels: ['security', 'backend'],
      assigneeId: 'usr_asad',
      reporterId: 'usr_asad',
      dueDate: '2025-07-05',
      subtasks: [
        { id: 'sub_1', title: 'Add salt + scrypt helper', done: true, createdAt: '2025-07-01T10:00:00.000Z' },
        { id: 'sub_2', title: 'Add session verification tests', done: true, createdAt: '2025-07-02T10:00:00.000Z' }
      ],
      order: 0,
      createdAt: '2025-07-01T09:30:00.000Z',
      updatedAt: '2025-07-04T16:00:00.000Z',
      completedAt: '2025-07-04T16:00:00.000Z'
    },
    {
      id: 'tsk_2',
      projectId: 'prj_core',
      sprintId: 'spr_1',
      code: 'PULSE-2',
      title: 'Atomic JSON persistence with serialized transaction queue',
      description: 'Avoid race conditions on concurrent PATCH requests using temp-file rename.',
      status: 'done',
      priority: 'urgent',
      storyPoints: 8,
      labels: ['database', 'backend'],
      assigneeId: 'usr_bilal',
      reporterId: 'usr_asad',
      dueDate: '2025-07-09',
      subtasks: [],
      order: 1,
      createdAt: '2025-07-02T09:30:00.000Z',
      updatedAt: '2025-07-09T15:00:00.000Z',
      completedAt: '2025-07-09T15:00:00.000Z'
    },
    {
      id: 'tsk_3',
      projectId: 'prj_core',
      sprintId: 'spr_2',
      code: 'PULSE-3',
      title: 'Build responsive Kanban column drag-and-drop',
      description: 'Support HTML5 drag-and-drop between workflow columns with optimistic UI rollback on error.',
      status: 'done',
      priority: 'high',
      storyPoints: 5,
      labels: ['frontend', 'ux'],
      assigneeId: 'usr_sara',
      reporterId: 'usr_asad',
      dueDate: '2025-09-20',
      subtasks: [
        { id: 'sub_3', title: 'Design card density and priority pills', done: true, createdAt: '2025-09-15T10:00:00.000Z' },
        { id: 'sub_4', title: 'Wire drop zone hover highlights', done: true, createdAt: '2025-09-16T10:00:00.000Z' }
      ],
      order: 0,
      createdAt: '2025-09-15T09:30:00.000Z',
      updatedAt: '2025-09-19T17:00:00.000Z',
      completedAt: '2025-09-19T17:00:00.000Z'
    },
    {
      id: 'tsk_4',
      projectId: 'prj_core',
      sprintId: 'spr_2',
      code: 'PULSE-4',
      title: 'Stream live board updates via Server-Sent Events',
      description: 'Broadcast task transitions and comment events to connected project members.',
      status: 'review',
      priority: 'high',
      storyPoints: 5,
      labels: ['realtime', 'backend'],
      assigneeId: 'usr_bilal',
      reporterId: 'usr_asad',
      dueDate: '2025-09-24',
      subtasks: [
        { id: 'sub_5', title: 'Add SSE heartbeat keepalive', done: true, createdAt: '2025-09-17T11:00:00.000Z' },
        { id: 'sub_6', title: 'Reconnect EventSource on network drop', done: false, createdAt: '2025-09-18T11:00:00.000Z' }
      ],
      order: 0,
      createdAt: '2025-09-15T11:00:00.000Z',
      updatedAt: '2025-09-21T12:00:00.000Z',
      completedAt: null
    },
    {
      id: 'tsk_5',
      projectId: 'prj_core',
      sprintId: 'spr_2',
      code: 'PULSE-5',
      title: 'Implement live stopwatch and manual time entry modal',
      description: 'Allow engineers to start a task timer or log completed work blocks.',
      status: 'in_progress',
      priority: 'medium',
      storyPoints: 3,
      labels: ['frontend', 'productivity'],
      assigneeId: 'usr_asad',
      reporterId: 'usr_sara',
      dueDate: '2025-09-26',
      subtasks: [],
      order: 0,
      createdAt: '2025-09-16T09:00:00.000Z',
      updatedAt: '2025-09-22T10:30:00.000Z',
      completedAt: null
    },
    {
      id: 'tsk_6',
      projectId: 'prj_core',
      sprintId: 'spr_2',
      code: 'PULSE-6',
      title: 'Add keyboard shortcuts for rapid triage',
      description: 'Press n for new task, / for search, and Esc to dismiss modals.',
      status: 'todo',
      priority: 'low',
      storyPoints: 2,
      labels: ['ux', 'accessibility'],
      assigneeId: 'usr_sara',
      reporterId: 'usr_asad',
      dueDate: '2025-09-28',
      subtasks: [],
      order: 0,
      createdAt: '2025-09-16T14:00:00.000Z',
      updatedAt: '2025-09-16T14:00:00.000Z',
      completedAt: null
    },
    {
      id: 'tsk_7',
      projectId: 'prj_core',
      sprintId: 'spr_3',
      code: 'PULSE-7',
      title: 'SVG Sprint Burndown & Team Workload Charts',
      description: 'Render crisp interactive SVG charts with zero external chart libraries.',
      status: 'backlog',
      priority: 'high',
      storyPoints: 5,
      labels: ['analytics', 'frontend'],
      assigneeId: 'usr_asad',
      reporterId: 'usr_asad',
      dueDate: '2025-10-08',
      subtasks: [],
      order: 0,
      createdAt: '2025-09-18T15:00:00.000Z',
      updatedAt: '2025-09-18T15:00:00.000Z',
      completedAt: null
    },
    {
      id: 'tsk_8',
      projectId: 'prj_core',
      sprintId: null,
      code: 'PULSE-8',
      title: 'Sliding-window API rate limiter per IP',
      description: 'Protect auth and mutation routes against burst traffic.',
      status: 'backlog',
      priority: 'medium',
      storyPoints: 3,
      labels: ['security', 'backend'],
      assigneeId: null,
      reporterId: 'usr_bilal',
      dueDate: null,
      subtasks: [],
      order: 1,
      createdAt: '2025-09-19T09:00:00.000Z',
      updatedAt: '2025-09-19T09:00:00.000Z',
      completedAt: null
    }
  ];

  const comments = [
    {
      id: 'cmt_1',
      taskId: 'tsk_4',
      projectId: 'prj_core',
      authorId: 'usr_asad',
      body: 'Make sure the SSE handler cleans up disconnected client streams on socket close.',
      createdAt: '2025-09-18T09:15:00.000Z'
    },
    {
      id: 'cmt_2',
      taskId: 'tsk_4',
      projectId: 'prj_core',
      authorId: 'usr_bilal',
      body: 'Done — heartbeat runs every 25s and prunes closed responses immediately.',
      createdAt: '2025-09-18T11:40:00.000Z'
    }
  ];

  const timeLogs = [
    {
      id: 'log_1',
      taskId: 'tsk_1',
      projectId: 'prj_core',
      userId: 'usr_asad',
      userName: 'Asadullah Mansoor',
      durationSeconds: 5400,
      note: 'Implemented scrypt hashing and token verification',
      startedAt: '2025-07-02T10:00:00.000Z',
      createdAt: '2025-07-02T11:30:00.000Z'
    },
    {
      id: 'log_2',
      taskId: 'tsk_3',
      projectId: 'prj_core',
      userId: 'usr_sara',
      userName: 'Sara Khalid',
      durationSeconds: 7200,
      note: 'Built Kanban column layout and drag handlers',
      startedAt: '2025-09-17T14:00:00.000Z',
      createdAt: '2025-09-17T16:00:00.000Z'
    },
    {
      id: 'log_3',
      taskId: 'tsk_5',
      projectId: 'prj_core',
      userId: 'usr_asad',
      userName: 'Asadullah Mansoor',
      durationSeconds: 3600,
      note: 'Timer widget state persistence',
      startedAt: '2025-09-21T09:30:00.000Z',
      createdAt: '2025-09-21T10:30:00.000Z'
    }
  ];

  const activities = [
    {
      id: 'act_1',
      projectId: 'prj_core',
      taskId: 'tsk_3',
      actorId: 'usr_sara',
      action: 'task.status_changed',
      summary: 'Sara Khalid moved PULSE-3 from review to done',
      meta: {},
      createdAt: '2025-09-19T17:00:00.000Z'
    },
    {
      id: 'act_2',
      projectId: 'prj_core',
      taskId: 'tsk_4',
      actorId: 'usr_bilal',
      action: 'task.status_changed',
      summary: 'Bilal Ahmed moved PULSE-4 from in_progress to review',
      meta: {},
      createdAt: '2025-09-21T12:00:00.000Z'
    }
  ];

  Object.assign(state, {
    users,
    projects,
    sprints,
    tasks,
    comments,
    timeLogs,
    activities
  });

  await store.reset(state);
  return state;
}
