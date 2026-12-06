import React, { useEffect, useMemo, useReducer, useState } from 'react'

/**
 * Utilities
 */
const cls = (...c) => c.filter(Boolean).join(' ')
const uid = () => Math.random().toString(36).slice(2, 9)
const todayISO = () => new Date().toISOString()
const formatDate = (dateString) => new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
})

/**
 * Sample people (replace with your users API)
 */
const USERS = [
    { id: 'u_lr', name: 'Jhon Doe', initials: 'JD', color: 'tw-bg-blue-500' },
    { id: 'u_pj', name: 'Pushpendu Jana', initials: 'PJ', color: 'tw-bg-yellow-500' },
    { id: 'u_sw', name: 'Sarah Wilson', initials: 'SW', color: 'tw-bg-purple-500' },
]

/**
 * Status helpers
 */
const STATUSES = [
    { value: 'todo', label: 'Todo', icon: '○', color: 'tw-bg-gray-100 tw-text-gray-700', bgColor: 'tw-bg-gray-50' },
    { value: 'in-progress', label: 'In Progress', icon: '◔', color: 'tw-bg-blue-100 tw-text-blue-700', bgColor: 'tw-bg-blue-50' },
    { value: 'completed', label: 'Completed', icon: '✓', color: 'tw-bg-green-100 tw-text-green-700', bgColor: 'tw-bg-green-50' }
]

const STATUS_FLOW = ['todo', 'in-progress', 'completed']
const getStatusConfig = (s) => STATUSES.find(status => status.value === s) || STATUSES[0]

/**
 * Reducer for robust state transitions
 */
const ACTIONS = {
    BOOTSTRAP: 'BOOTSTRAP',
    CREATE: 'CREATE',
    UPDATE: 'UPDATE',
    DELETE: 'DELETE',
    BULK_STATUS: 'BULK_STATUS',
    REORDER: 'REORDER',
    SELECT: 'SELECT',
    SELECT_ALL: 'SELECT_ALL',
    CLEAR_SELECTION: 'CLEAR_SELECTION',
    TOGGLE_SELECT: 'TOGGLE_SELECT',
    ADD_COMMENT: 'ADD_COMMENT',
}

function reducer(state, action) {
    switch (action.type) {
        case ACTIONS.BOOTSTRAP: {
            const items = action.payload.items.sort((a, b) => a.order - b.order)
            return { ...state, items, activities: action.payload.activities }
        }
        case ACTIONS.CREATE: {
            const next = [action.payload.task, ...state.items].sort((a, b) => a.order - b.order)
            const newActivity = {
                id: uid(),
                type: 'activity',
                userId: 'system',
                userName: 'System',
                userInitials: 'S',
                userColor: 'tw-bg-gray-500',
                content: `created task "${action.payload.task.title}"`,
                createdAt: todayISO(),
            }
            return {
                ...state,
                items: next,
                activities: [newActivity, ...state.activities]
            }
        }
        case ACTIONS.UPDATE: {
            const { id, patch } = action.payload
            const oldTask = state.items.find(t => t.id === id)
            const next = state.items.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: todayISO() } : t))

            let activity = null
            if (patch.title && patch.title !== oldTask.title) {
                activity = {
                    id: uid(),
                    type: 'activity',
                    userId: 'system',
                    userName: 'System',
                    userInitials: 'S',
                    userColor: 'tw-bg-gray-500',
                    content: `renamed task from "${oldTask.title}" to "${patch.title}"`,
                    createdAt: todayISO(),
                }
            } else if (patch.status && patch.status !== oldTask.status) {
                activity = {
                    id: uid(),
                    type: 'activity',
                    userId: 'system',
                    userName: 'System',
                    userInitials: 'S',
                    userColor: 'tw-bg-gray-500',
                    content: `changed status from ${getStatusConfig(oldTask.status).label} to ${getStatusConfig(patch.status).label}`,
                    createdAt: todayISO(),
                }
            }

            return {
                ...state,
                items: next,
                activities: activity ? [activity, ...state.activities] : state.activities
            }
        }
        case ACTIONS.DELETE: {
            const ids = new Set(action.payload)
            const deletedTasks = state.items.filter(t => ids.has(t.id))
            const next = state.items.filter((t) => !ids.has(t.id))
            const nextSel = state.selected.filter((id) => !ids.has(id))

            const activities = deletedTasks.map(task => ({
                id: uid(),
                type: 'activity',
                userId: 'system',
                userName: 'System',
                userInitials: 'S',
                userColor: 'tw-bg-gray-500',
                content: `deleted task "${task.title}"`,
                createdAt: todayISO(),
            }))

            return {
                ...state,
                items: next,
                selected: nextSel,
                activities: [...activities, ...state.activities]
            }
        }
        case ACTIONS.BULK_STATUS: {
            const ids = new Set(action.payload.ids)
            const status = action.payload.status
            const next = state.items.map((t) => (ids.has(t.id) ? { ...t, status, updatedAt: todayISO() } : t))

            const activity = {
                id: uid(),
                type: 'activity',
                userId: 'system',
                userName: 'System',
                userInitials: 'S',
                userColor: 'tw-bg-gray-500',
                content: `changed status of ${ids.size} tasks to ${getStatusConfig(status).label}`,
                createdAt: todayISO(),
            }

            return {
                ...state,
                items: next,
                activities: [activity, ...state.activities]
            }
        }
        case ACTIONS.REORDER: {
            const orderMap = new Map(action.payload.map((id, idx) => [id, idx]))
            const next = state.items.map((t) => ({ ...t, order: orderMap.get(t.id) ?? t.order }))
            return { ...state, items: next.sort((a, b) => a.order - b.order) }
        }
        case ACTIONS.SELECT: {
            return { ...state, selected: action.payload }
        }
        case ACTIONS.SELECT_ALL: {
            return { ...state, selected: state.items.map((t) => t.id) }
        }
        case ACTIONS.CLEAR_SELECTION: {
            return { ...state, selected: [] }
        }
        case ACTIONS.TOGGLE_SELECT: {
            const id = action.payload
            const has = state.selected.includes(id)
            return { ...state, selected: has ? state.selected.filter((x) => x !== id) : [...state.selected, id] }
        }
        case ACTIONS.ADD_COMMENT: {
            const newComment = {
                id: uid(),
                type: 'comment',
                userId: action.payload.userId,
                userName: USERS.find(u => u.id === action.payload.userId)?.name || 'User',
                userInitials: USERS.find(u => u.id === action.payload.userId)?.initials || 'U',
                userColor: USERS.find(u => u.id === action.payload.userId)?.color || 'tw-bg-gray-500',
                content: action.payload.content,
                createdAt: todayISO(),
            }
            return {
                ...state,
                activities: [newComment, ...state.activities]
            }
        }
        default:
            return state
    }
}

const initialState = {
    items: /** @type {Subtask[]} */ ([]),
    selected: /** @type {string[]} */ ([]),
    activities: /** @type {Activity[]} */ ([]),
}

/**
 * Components
 */
const StatusBadge = ({ status, onChange, size = "md" }) => {
    const config = getStatusConfig(status)
    return (
        <select
            value={status}
            onChange={(e) => onChange(e.target.value)}
            className={cls(
                "tw-border-0 tw-rounded-lg tw-font-medium tw-cursor-pointer focus:tw-ring-2 focus:tw-ring-offset-1 tw-outline-none tw-appearance-none tw-bg-no-repeat tw-bg-right",
                config.color,
                size === "sm" ? "tw-text-xs tw-px-2 tw-py-1" : "tw-text-sm tw-px-3 tw-py-1.5",
                "tw-bg-[url('data:image/svg+xml;charset=US-ASCII,<svg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%204%205%22%3E%3Cpath%20fill%3D%22%23666%22%20d%3D%22M2%200L0%202h4zm0%205L0%203h4z%22%2F%3E%3C%2Fsvg%3E')] tw-bg-[length:8px_10px] tw-pr-6"
            )}
        >
            {STATUSES.map((s) => (
                <option key={s.value} value={s.value} className="tw-bg-white">
                    {s.label}
                </option>
            ))}
        </select>
    )
}

const ActivityItem = ({ activity }) => (
    <div className="tw-flex tw-gap-3 tw-py-3">
        <div className={cls(
            "tw-flex-shrink-0 tw-w-6 tw-h-6 tw-rounded-full tw-flex tw-items-center tw-justify-center tw-text-xs tw-font-medium tw-text-white tw-shadow-sm",
            activity.userColor
        )}>
            {activity.userInitials}
        </div>
        <div className="tw-flex-1 tw-min-w-0">
            <div className="tw-flex tw-items-start tw-justify-between">
                <div className="tw-flex tw-items-center tw-gap-2">
                    <span className="tw-text-sm tw-font-medium tw-text-gray-900">
                        {activity.userName}
                    </span>
                    {activity.type === 'comment' && (
                        <span className="tw-text-xs tw-text-blue-600 tw-font-medium">commented</span>
                    )}
                </div>
                <span className="tw-text-xs tw-text-gray-500 tw-flex-shrink-0">
                    {formatDate(activity.createdAt)}
                </span>
            </div>
            <p className={cls(
                "tw-text-sm tw-mt-1",
                activity.type === 'comment' ? "tw-text-gray-900 tw-bg-gray-50 tw-rounded-lg tw-px-3 tw-py-2" : "tw-text-gray-600"
            )}>
                {activity.content}
            </p>
        </div>
    </div>
)

const TaskItem = ({
    task,
    isSelected,
    onToggleSelect,
    onUpdate,
    onDelete,
    onReorder,
    isExpanded,
    onToggleExpand
}) => {
    return (
        <div
            className={cls(
                "tw-border-b tw-border-gray-100 last:tw-border-b-0 tw-transition-all tw-duration-200",
                isExpanded ? "tw-bg-gray-50" : "hover:tw-bg-gray-50"
            )}
        >
            <div
                className={cls(
                    "tw-flex tw-items-center tw-gap-3 tw-py-3 tw-px-4 tw-rounded-lg tw-transition-all tw-duration-200 tw-group",
                    isExpanded && "tw-bg-white tw-shadow-sm tw-mx-1 tw-mb-1"
                )}
                draggable
                onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', task.id)
                    e.currentTarget.classList.add('tw-opacity-50')
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                    const fromId = e.dataTransfer.getData('text/plain')
                    if (fromId && fromId !== task.id) onReorder(fromId, task.id)
                }}
                onDragEnd={(e) => e.currentTarget.classList.remove('tw-opacity-50')}
            >
                {/* Selection */}
                <input
                    type='checkbox'
                    className='tw-w-4 tw-h-4 tw-rounded tw-border-gray-300 focus:tw-ring-blue-500 tw-text-blue-600'
                    checked={isSelected}
                    onChange={onToggleSelect}
                />

                {/* Expand/Collapse button */}
                <button
                    onClick={onToggleExpand}
                    className='tw-flex tw-items-center tw-justify-center tw-w-5 tw-h-5 tw-text-gray-400 hover:tw-text-gray-600 tw-transition-colors'
                    title={isExpanded ? 'Collapse' : 'Expand'}
                >
                    <svg
                        className={cls(
                            'tw-w-4 tw-h-4 tw-transition-transform tw-duration-200',
                            isExpanded ? 'tw-rotate-90' : ''
                        )}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </button>

                {/* Status */}
                <div className="tw-w-32">
                    <StatusBadge
                        status={task.status}
                        onChange={(newStatus) => onUpdate(task.id, { status: newStatus })}
                        size="sm"
                    />
                </div>

                {/* Content */}
                <div className='tw-flex-1 tw-min-w-0'>
                    <div className='tw-flex tw-items-start tw-gap-2'>
                        <input
                            value={task.title}
                            onChange={(e) => onUpdate(task.id, { title: e.target.value })}
                            className={cls(
                                'tw-text-sm tw-font-medium tw-bg-transparent tw-border-none tw-outline-none tw-min-w-0 tw-w-full tw-py-1 tw-px-2 tw-rounded focus:tw-bg-white focus:tw-ring-1 focus:tw-ring-blue-500 focus:tw-border-blue-500',
                                task.status === 'completed' ? 'tw-line-through tw-text-gray-500' : 'tw-text-gray-900'
                            )}
                        />
                    </div>
                </div>

                {/* Assignee */}
                <div className='tw-flex tw-items-center tw-gap-2'>
                    <select
                        value={task.assignee?.id || ''}
                        onChange={(e) => {
                            const user = USERS.find((u) => u.id === e.target.value) ?? null
                            onUpdate(task.id, { assignee: user })
                        }}
                        className='tw-text-xs tw-border tw-border-gray-200 tw-rounded-lg tw-px-2 tw-py-1.5 focus:tw-ring-1 focus:tw-ring-blue-500 focus:tw-border-blue-500 tw-outline-none'
                    >
                        <option value=''>Unassigned</option>
                        {USERS.map((u) => (
                            <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                    </select>
                </div>

                {/* Row actions */}
                <div className='tw-flex tw-items-center tw-gap-1 tw-opacity-0 group-hover:tw-opacity-100 tw-transition-opacity'>
                    <button
                        onClick={() => onDelete([task.id])}
                        className='tw-p-1 tw-text-gray-400 hover:tw-text-red-600 hover:tw-bg-red-50 tw-rounded tw-transition-colors'
                        title='Delete'
                    >
                        <svg className='tw-w-4 tw-h-4' viewBox='0 0 24 24' fill='none' stroke='currentColor'>
                            <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7h6m-1-2H10a1 1 0 00-1 1v1h8V6a1 1 0 00-1-1z' />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="tw-px-4 tw-pb-4 tw-animate-in tw-fade-in tw-duration-200">
                    <div className="tw-pl-11 tw-pr-4">
                        {/* Description */}
                        <div className="tw-mb-4">
                            <label className="tw-block tw-text-xs tw-font-medium tw-text-gray-700 tw-mb-2">
                                Description
                            </label>
                            <textarea
                                value={task.description}
                                onChange={(e) => onUpdate(task.id, { description: e.target.value })}
                                rows={3}
                                className="tw-w-full tw-bg-white tw-text-sm tw-text-gray-900 tw-border tw-border-gray-200 tw-rounded-lg tw-px-3 tw-py-2 tw-outline-none focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500 tw-resize-none"
                                placeholder="Add description..."
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

const SubTaskList = () => {
    const [state, dispatch] = useReducer(reducer, initialState)
    const [isCreating, setIsCreating] = useState(false)
    const [form, setForm] = useState({ title: '', description: '', assigneeId: '' })
    const [filter, setFilter] = useState({ q: '', status: 'all' })
    const [sort, setSort] = useState('order')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [expandedTasks, setExpandedTasks] = useState(new Set())
    const [isTaskListExpanded, setIsTaskListExpanded] = useState(true)
    const [commentText, setCommentText] = useState('')
    const [showAllActivities, setShowAllActivities] = useState(false)

    // Simulated bootstrap
    useEffect(() => {
        const seedTasks = [
            {
                id: uid(),
                title: 'Dashboard Design',
                description: 'Create the main dashboard with analytics widgets and real-time data visualization using Chart.js and D3.js for better user insights.',
                status: 'todo',
                assignee: USERS[0],
                createdAt: todayISO(),
                updatedAt: todayISO(),
                order: 0,
            },
            {
                id: uid(),
                title: 'Notification System',
                description: 'Implement push notifications with realtime updates and email integration for user engagement and alerts.',
                status: 'in-progress',
                assignee: USERS[1],
                createdAt: todayISO(),
                updatedAt: todayISO(),
                order: 1,
            },
            {
                id: uid(),
                title: 'Project Management',
                description: 'Project management interface with task tracking, team collaboration features, and progress monitoring.',
                status: 'todo',
                assignee: USERS[2],
                createdAt: todayISO(),
                updatedAt: todayISO(),
                order: 2,
            },
        ]

        const seedActivities = [
            {
                id: uid(),
                type: 'activity',
                userId: 'system',
                userName: 'System',
                userInitials: 'S',
                userColor: 'tw-bg-gray-500',
                content: 'created task "Dashboard Design"',
                createdAt: todayISO(),
            },
            {
                id: uid(),
                type: 'comment',
                userId: 'u_lr',
                userName: 'Jhon Doe',
                userInitials: 'JD',
                userColor: 'tw-bg-blue-500',
                content: 'We should consider using Chart.js for the analytics widgets. It has better mobile support.',
                createdAt: todayISO(),
            },
            {
                id: uid(),
                type: 'activity',
                userId: 'system',
                userName: 'System',
                userInitials: 'S',
                userColor: 'tw-bg-gray-500',
                content: 'created task "Notification System"',
                createdAt: todayISO(),
            },
            {
                id: uid(),
                type: 'comment',
                userId: 'u_pj',
                userName: 'Pushpendu Jana',
                userInitials: 'PJ',
                userColor: 'tw-bg-yellow-500',
                content: 'The real-time updates should use WebSockets for better performance.',
                createdAt: todayISO(),
            },
        ]

        dispatch({
            type: ACTIONS.BOOTSTRAP,
            payload: {
                items: seedTasks,
                activities: seedActivities
            }
        })
    }, [])

    // Derived
    const progress = useMemo(() => {
        const total = state.items.length
        const done = state.items.filter((t) => t.status === 'completed').length
        return { done, total }
    }, [state.items])

    const filtered = useMemo(() => {
        let arr = [...state.items]
        if (filter.q) {
            const q = filter.q.toLowerCase()
            arr = arr.filter((t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q))
        }
        if (filter.status !== 'all') arr = arr.filter((t) => t.status === filter.status)
        switch (sort) {
            case 'status':
                arr.sort((a, b) => STATUS_FLOW.indexOf(a.status) - STATUS_FLOW.indexOf(b.status) || a.order - b.order)
                break
            case 'updatedAt':
                arr.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
                break
            default:
                arr.sort((a, b) => a.order - b.order)
        }
        return arr
    }, [state.items, filter, sort])

    const displayedActivities = useMemo(() =>
        showAllActivities ? state.activities : state.activities.slice(0, 10)
        , [state.activities, showAllActivities])

    // Handlers
    const handleCreate = async () => {
        if (!form.title.trim()) return
        setLoading(true)
        setError('')
        try {
            const assignee = USERS.find((u) => u.id === form.assigneeId) ?? null
            const newItem = {
                id: uid(),
                title: form.title.trim(),
                description: form.description.trim(),
                status: 'todo',
                assignee,
                createdAt: todayISO(),
                updatedAt: todayISO(),
                order: (state.items.at(-1)?.order ?? -1) + 1,
            }
            dispatch({ type: ACTIONS.CREATE, payload: { task: newItem } })
            setForm({ title: '', description: '', assigneeId: '' })
            setIsCreating(false)
        } catch {
            setError('Failed to create subtask.')
        } finally {
            setLoading(false)
        }
    }

    const handleUpdate = async (id, patch) => {
        dispatch({ type: ACTIONS.UPDATE, payload: { id, patch } })
    }

    const handleDelete = async (ids) => {
        if (!ids.length) return
        dispatch({ type: ACTIONS.DELETE, payload: ids })
    }

    const handleReorder = (fromId, toId) => {
        const ids = state.items.map((t) => t.id)
        const from = ids.indexOf(fromId)
        const to = ids.indexOf(toId)
        if (from === -1 || to === -1) return
        const newIds = [...ids]
        const [moved] = newIds.splice(from, 1)
        newIds.splice(to, 0, moved)
        dispatch({ type: ACTIONS.REORDER, payload: newIds })
    }

    const handleAddComment = () => {
        if (!commentText.trim()) return
        dispatch({
            type: ACTIONS.ADD_COMMENT,
            payload: {
                userId: USERS[0].id, // In real app, use current user
                content: commentText
            }
        })
        setCommentText('')
    }

    const toggleTaskExpansion = (taskId) => {
        const newExpanded = new Set(expandedTasks)
        if (newExpanded.has(taskId)) {
            newExpanded.delete(taskId)
        } else {
            newExpanded.add(taskId)
        }
        setExpandedTasks(newExpanded)
    }

    const toggleExpandAllTasks = () => {
        if (expandedTasks.size === filtered.length) {
            setExpandedTasks(new Set())
        } else {
            const allTaskIds = new Set(filtered.map(t => t.id))
            setExpandedTasks(allTaskIds)
        }
    }

    const allSelected = state.selected.length && state.selected.length === filtered.length

    return (
        <div className='tw-h-full tw-flex tw-flex-col tw-bg-gray-50'>
            {/* Merged Header with Controls */}
            <div className='tw-bg-white tw-border-b tw-border-gray-200 tw-px-6 tw-py-3'>
                <div className='tw-flex tw-items-center tw-justify-between'>
                    {/* Left side: Title and actions */}
                    <div className='tw-flex tw-items-center tw-gap-4'>
                        <h1 className='tw-text-lg tw-font-semibold tw-text-gray-900'>Project Tasks</h1>
                        <button
                            onClick={() => setIsCreating(true)}
                            className='tw-bg-blue-600 tw-text-white tw-text-xs tw-px-3 tw-py-1.5 tw-rounded-md hover:tw-bg-blue-700 tw-font-medium tw-shadow-sm tw-flex tw-items-center tw-gap-1.5'
                        >
                            <svg className="tw-w-3.5 tw-h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            New Task
                        </button>
                    </div>

                    {/* Right side: Filters, progress, and view controls */}
                    <div className='tw-flex tw-items-center tw-gap-3'>
                        {/* Search */}
                        <div className='tw-relative'>
                            <svg className="tw-absolute tw-left-2.5 tw-top-1/2 tw-transform -tw-translate-y-1/2 tw-text-gray-400 tw-w-3.5 tw-h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                value={filter.q}
                                onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))}
                                placeholder='Search...'
                                className='tw-w-48 tw-pl-8 tw-pr-3 tw-py-1.5 tw-text-xs tw-border tw-border-gray-200 tw-rounded-md tw-outline-none focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500'
                            />
                        </div>

                        {/* Filters */}
                        <select
                            value={filter.status}
                            onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}
                            className='tw-text-xs tw-border tw-border-gray-200 tw-rounded-md tw-px-2 tw-py-1.5 tw-outline-none focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500'
                        >
                            <option value='all'>Status</option>
                            <option value='todo'>Todo</option>
                            <option value='in-progress'>In Progress</option>
                            <option value='completed'>Completed</option>
                        </select>
                        <select
                            value={sort}
                            onChange={(e) => setSort(e.target.value)}
                            className='tw-text-xs tw-border tw-border-gray-200 tw-rounded-md tw-px-2 tw-py-1.5 tw-outline-none focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500'
                        >
                            <option value='order'>Sort by</option>
                            <option value='status'>Status</option>
                            <option value='updatedAt'>Updated</option>
                        </select>

                        {/* Progress */}
                        <div className='tw-flex tw-items-center tw-gap-2'>
                            <div className='tw-text-xs tw-text-gray-500'>{progress.done}/{progress.total}</div>
                            <div className='tw-w-20 tw-bg-gray-200 tw-rounded-full tw-h-1.5'>
                                <div
                                    className='tw-bg-green-500 tw-h-1.5 tw-rounded-full tw-transition-all'
                                    style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
                                />
                            </div>
                        </div>

                        {/* Bulk Actions */}
                        {state.selected.length > 0 && (
                            <div className="tw-flex tw-items-center tw-gap-2">
                                <select
                                    onChange={(e) => {
                                        if (!e.target.value) return
                                        dispatch({
                                            type: ACTIONS.BULK_STATUS,
                                            payload: { ids: state.selected, status: e.target.value },
                                        })
                                        e.target.value = ''
                                    }}
                                    defaultValue=''
                                    className='tw-text-xs tw-border tw-border-gray-200 tw-rounded-md tw-px-2 tw-py-1.5 tw-outline-none focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500'
                                >
                                    <option value=''>Set Status</option>
                                    <option value='todo'>Todo</option>
                                    <option value='in-progress'>In Progress</option>
                                    <option value='completed'>Completed</option>
                                </select>
                                <button
                                    onClick={() => handleDelete(state.selected)}
                                    className='tw-p-1.5 tw-text-gray-500 hover:tw-text-red-600 hover:tw-bg-red-50 tw-rounded-md tw-transition-colors'
                                    title='Delete Selected'
                                >
                                    <svg className='tw-w-4 tw-h-4' viewBox='0 0 24 24' fill='none' stroke='currentColor'>
                                        <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7h6m-1-2H10a1 1 0 00-1 1v1h8V6a1 1 0 00-1-1z' />
                                    </svg>
                                </button>
                            </div>
                        )}

                        {/* View controls */}
                        <div className="tw-flex tw-items-center tw-gap-1 tw-border-l tw-border-gray-200 tw-pl-3">
                            <button
                                onClick={toggleExpandAllTasks}
                                className='tw-p-1.5 tw-text-gray-500 hover:tw-text-gray-800 hover:tw-bg-gray-100 tw-rounded-md tw-transition-colors'
                                title={expandedTasks.size === filtered.length ? 'Collapse All' : 'Expand All'}
                            >
                                <svg className='tw-w-4 tw-h-4' fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 14l-7 7m0 0l-7-7m7 7V3"></path></svg>
                            </button>
                            <button
                                onClick={() => setIsTaskListExpanded(!isTaskListExpanded)}
                                className='tw-p-1.5 tw-text-gray-500 hover:tw-text-gray-800 hover:tw-bg-gray-100 tw-rounded-md tw-transition-colors'
                                title={isTaskListExpanded ? 'Hide Task List' : 'Show Task List'}
                            >
                                <svg
                                    className={cls(
                                        'tw-w-4 tw-h-4 tw-transition-transform',
                                        isTaskListExpanded ? '' : 'tw-rotate-180'
                                    )}
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content Area - Single Global Scroll */}
            <div className='tw-flex-1 tw-overflow-auto'>
                {/* Inline Create */}
                {isCreating && (
                    <div className='tw-mx-6 tw-mt-4 tw-p-6 tw-bg-white tw-rounded-xl tw-border tw-border-gray-200 tw-shadow-sm'>
                        <h3 className='tw-text-lg tw-font-medium tw-text-gray-900 tw-mb-4'>Create New Task</h3>
                        {error && <div className='tw-text-red-600 tw-text-sm tw-mb-4 tw-p-3 tw-bg-red-50 tw-rounded-lg'>{error}</div>}
                        <div className='tw-grid md:tw-grid-cols-2 tw-gap-4'>
                            <div>
                                <label className='tw-block tw-text-sm tw-font-medium tw-text-gray-700 tw-mb-2'>Task Title</label>
                                <input
                                    value={form.title}
                                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                                    placeholder='Enter task title'
                                    className='tw-w-full tw-px-3 tw-py-2.5 tw-text-sm tw-border tw-border-gray-200 tw-rounded-lg tw-outline-none focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500'
                                />
                            </div>
                            <div>
                                <label className='tw-block tw-text-sm tw-font-medium tw-text-gray-700 tw-mb-2'>Assignee</label>
                                <select
                                    value={form.assigneeId}
                                    onChange={(e) => setForm((f) => ({ ...f, assigneeId: e.target.value }))}
                                    className='tw-w-full tw-px-3 tw-py-2.5 tw-text-sm tw-border tw-border-gray-200 tw-rounded-lg tw-outline-none focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500'
                                >
                                    <option value=''>Unassigned</option>
                                    {USERS.map((u) => (
                                        <option key={u.id} value={u.id}>{u.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className='md:tw-col-span-2'>
                                <label className='tw-block tw-text-sm tw-font-medium tw-text-gray-700 tw-mb-2'>Description</label>
                                <textarea
                                    value={form.description}
                                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                                    placeholder='Add task description...'
                                    rows={3}
                                    className='tw-w-full tw-px-3 tw-py-2.5 tw-text-sm tw-border tw-border-gray-200 tw-rounded-lg tw-outline-none focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500 tw-resize-none'
                                />
                            </div>
                        </div>
                        <div className='tw-flex tw-gap-3 tw-mt-6'>
                            <button
                                onClick={handleCreate}
                                disabled={!form.title.trim() || loading}
                                className='tw-bg-blue-600 tw-text-white tw-text-sm tw-px-4 tw-py-2.5 tw-rounded-lg hover:tw-bg-blue-700 disabled:tw-bg-gray-300 tw-font-medium'
                            >
                                {loading ? 'Creating...' : 'Create Task'}
                            </button>
                            <button
                                onClick={() => {
                                    setIsCreating(false)
                                    setForm({ title: '', description: '', assigneeId: '' })
                                }}
                                className='tw-text-sm tw-text-gray-700 tw-bg-gray-100 tw-rounded-lg tw-px-4 tw-py-2.5 hover:tw-bg-gray-200 tw-font-medium'
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                )}

                {/* Task List */}
                {isTaskListExpanded && (
                    <div className='tw-px-6 tw-py-6'>
                        {filtered.length === 0 ? (
                            <div className='tw-text-center tw-py-16 tw-bg-white tw-rounded-xl tw-border tw-border-gray-200'>
                                <div className='tw-text-gray-400 tw-mb-4'>
                                    <svg className="tw-w-16 tw-h-16 tw-mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                    </svg>
                                </div>
                                <h3 className='tw-text-lg tw-font-medium tw-text-gray-900 tw-mb-2'>No tasks found</h3>
                                <p className='tw-text-gray-500 tw-mb-4'>Get started by creating your first task</p>
                                <button
                                    onClick={() => setIsCreating(true)}
                                    className='tw-bg-blue-600 tw-text-white tw-px-4 tw-py-2 tw-rounded-lg hover:tw-bg-blue-700 tw-font-medium'
                                >
                                    Create Task
                                </button>
                            </div>
                        ) : (
                            <div className='tw-bg-white tw-rounded-xl tw-border tw-border-gray-200 tw-shadow-sm tw-overflow-hidden'>
                                {filtered.map((task, idx) => (
                                    <TaskItem
                                        key={task.id || idx}
                                        task={task}
                                        isSelected={state.selected.includes(task.id)}
                                        onToggleSelect={() => dispatch({ type: ACTIONS.TOGGLE_SELECT, payload: task.id })}
                                        onUpdate={handleUpdate}
                                        onDelete={handleDelete}
                                        onReorder={handleReorder}
                                        isExpanded={expandedTasks.has(task.id)}
                                        onToggleExpand={() => toggleTaskExpansion(task.id)}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Activity Section */}
                <div className='tw-px-6 tw-py-6 tw-bg-gray-50'>
                    <div className='tw-bg-white tw-rounded-xl tw-border tw-border-gray-200 tw-shadow-sm'>
                        <div className='tw-px-6 tw-py-4 tw-border-b tw-border-gray-200'>
                            <h3 className='tw-text-lg tw-font-medium tw-text-gray-900'>Activity & Comments</h3>
                            <p className='tw-text-sm tw-text-gray-600 tw-mt-1'>All project activities and discussions</p>
                        </div>
                        <div className='tw-p-6'>
                            <div className='tw-space-y-1'>
                                {displayedActivities.map((activity) => (
                                    <ActivityItem key={activity.id} activity={activity} />
                                ))}
                            </div>

                            {state.activities.length > 10 && (
                                <button
                                    onClick={() => setShowAllActivities(!showAllActivities)}
                                    className='tw-text-sm tw-text-gray-600 tw-mt-6 hover:tw-text-gray-800 tw-w-full tw-text-center tw-py-3 tw-border tw-border-gray-200 tw-rounded-lg hover:tw-bg-gray-50'
                                >
                                    {showAllActivities ? 'Show less' : `Show all ${state.activities.length} activities`}
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer selection controls */}
                {filtered.length > 0 && isTaskListExpanded && (
                    <div className='tw-px-6 tw-pb-6'>
                        <div className='tw-bg-white tw-rounded-lg tw-border tw-border-gray-200 tw-px-4 tw-py-3'>
                            <div className='tw-flex tw-items-center tw-justify-between'>
                                <div className='tw-flex tw-items-center tw-gap-3'>
                                    <button
                                        onClick={() => (allSelected ? dispatch({ type: ACTIONS.CLEAR_SELECTION }) : dispatch({ type: ACTIONS.SELECT, payload: filtered.map((t) => t.id) }))}
                                        className='tw-text-sm tw-text-gray-600 tw-bg-gray-100 tw-rounded-lg tw-px-3 tw-py-2 hover:tw-bg-gray-200 tw-font-medium'
                                    >
                                        {allSelected ? 'Unselect all' : 'Select all'}
                                    </button>
                                    <div className='tw-text-sm tw-text-gray-500'>{state.selected.length} of {filtered.length} selected</div>
                                </div>
                                {state.selected.length > 0 && (
                                    <div className='tw-text-sm tw-text-gray-500'>
                                        <span className='tw-font-medium'>{state.selected.length}</span> tasks selected
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Sticky Comment Input - Fixed at Bottom */}
            <div className='tw-sticky tw-bottom-0 tw-left-0 tw-right-0 tw-bg-white tw-border-t tw-border-gray-200 tw-px-6 tw-py-4 tw-shadow-lg'>
                <div className='tw-flex tw-items-center tw-gap-3'>
                    <div className={cls(
                        "tw-flex-shrink-0 tw-w-8 tw-h-8 tw-rounded-full tw-flex tw-items-center tw-justify-center tw-text-sm tw-font-medium tw-text-white tw-shadow-sm",
                        USERS[0].color
                    )}>
                        {USERS[0].initials}
                    </div>
                    <div className='tw-flex tw-w-full tw-gap-2'>
                        <textarea
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder='Add a comment...'
                            rows={2}
                            className=' tw-w-full tw-px-3 tw-py-2 tw-text-sm tw-border tw-border-gray-200 tw-rounded-lg tw-resize-none tw-outline-none focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500'
                        />
                        <div className='tw-flex tw-justify-between tw-items-center tw-mt-2'>
                            <button
                                onClick={handleAddComment}
                                disabled={!commentText.trim()}
                                className='tw-bg-blue-600 tw-text-white tw-text-sm tw-px-4 tw-py-2 tw-rounded-lg hover:tw-bg-blue-700 disabled:tw-opacity-50 disabled:tw-cursor-not-allowed tw-font-medium tw-shadow-sm'
                            >
                                Comment
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default SubTaskList
