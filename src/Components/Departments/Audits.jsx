import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import clsx from 'clsx';
import {
    Activity,
    Clock,
    User,
    Plus,
    Edit3,
    Trash2,
    RefreshCw,
    Archive,
    RotateCcw,
    ArrowRight,
    ChevronRight,
} from 'lucide-react';
import { backendUrl } from '../../Utils/constant';
import { useRecoilValue } from 'recoil';
import { AuthenticateState } from '../../State/Auth';
import { formatUTCByCountryCode } from '../../Utils/Functions/utils';

const iconMap = {
    create: Plus,
    update: Edit3,
    delete: Trash2,
    reorder: RefreshCw,
    archive: Archive,
    restore: RotateCcw,
};

const colorMap = {
    create: 'tw-bg-emerald-50 tw-text-emerald-700 tw-border-emerald-200',
    update: 'tw-bg-blue-50 tw-text-blue-700 tw-border-blue-200',
    delete: 'tw-bg-red-50 tw-text-red-700 tw-border-red-200',
    reorder: 'tw-bg-purple-50 tw-text-purple-700 tw-border-purple-200',
    archive: 'tw-bg-amber-50 tw-text-amber-700 tw-border-amber-200',
    restore: 'tw-bg-teal-50 tw-text-teal-700 tw-border-teal-200',
};

const fieldNameMap = {
    dept_name: 'Name',
    dept_description: 'Description',
    tags: 'Tags',
    order: 'Order',
    status: 'Status',
    is_global: 'Global',
    department_name: 'Department',
};

const Audits = ({ search }) => {
    const authData = useRecoilValue(AuthenticateState);
    const [audits, setAudits] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        axios
            .get(`${backendUrl}/dept/dept-audits/recent`, {
                headers: { Authorization: `Bearer ${authData.token}` },
            })
            .then(({ data }) => setAudits(data.data))
            .catch(console.error)
            .finally(() => setLoading(false));
    }, [authData.token]);

    const filtered = useMemo(() => {
        if (!search?.trim()) return audits;
        const term = search.toLowerCase();
        return audits.filter(({ department_name, action, changed_by_name }) =>
            department_name.toLowerCase().includes(term) ||
            action.toLowerCase().includes(term) ||
            changed_by_name.toLowerCase().includes(term)
        );
    }, [search, audits]);

    const formatValue = v =>
        Array.isArray(v) ? `[${v.join(', ')}]`
            : v == null ? 'None'
                : typeof v === 'object' ? JSON.stringify(v)
                    : String(v);

    const summarize = ({ action, changes }) => {
        if (action !== 'update') {
            const verb = { create: 'Created', archive: 'Archived', delete: 'Deleted', restore: 'Restored' }[action];
            return `${verb} department`;
        }
        const diffs = Object.entries(changes.after)
            .filter(([k, a]) => changes.before[k] !== a)
            .map(([k]) => fieldNameMap[k] || k);
        return diffs.length ? `Updated ${diffs.join(', ')}` : 'No changes';
    };

    if (loading) {
        return (
            <div className="tw-bg-white tw-rounded-2xl tw-shadow-sm tw-border tw-border-gray-100 tw-p-8 tw-h-64 tw-flex tw-items-center tw-justify-center">
                <Activity className="tw-h-12 tw-w-12 tw-text-gray-300 tw-animate-pulse" />
            </div>
        );
    }

    if (!filtered.length) {
        return (
            <div className="tw-bg-white tw-rounded-2xl tw-shadow-sm tw-border tw-border-gray-100 tw-p-8 tw-h-64 tw-flex tw-items-center tw-justify-center">
                <Activity className="tw-h-12 tw-w-12 tw-text-gray-400" />
                <p className="tw-ml-4 tw-text-gray-500">No matching records found.</p>
            </div>
        );
    }

    return (
        <div className="tw-flex-1 tw-bg-white tw-rounded-2xl tw-shadow-sm tw-border tw-border-gray-100 tw-p-6">
            <h2 className="tw-text-2xl tw-font-semibold tw-text-gray-800 tw-mb-4">Department Audit History</h2>
            <ul className="tw-flex-1 tw-space-y-4">
                {filtered.map((entry) => {
                    const Icon = iconMap[entry.action] || ArrowRight;
                    const color = colorMap[entry.action] || 'tw-bg-gray-50 tw-text-gray-700 tw-border-gray-200';
                    const summary = summarize(entry);
                    const details = entry.action === 'update'
                        ? Object.entries(entry.changes.after)
                            .filter(([k, a]) => entry.changes.before[k] !== a)
                            .map(([k, a]) => ({
                                field: fieldNameMap[k] || k,
                                before: formatValue(entry.changes.before[k]),
                                after: formatValue(a),
                            }))
                        : [];

                    return (
                        <li
                            key={`${entry.timestamp}-${entry.department_id}-${entry.action}`}
                            className="tw-flex tw-items-start tw-justify-between tw-p-4 tw-bg-gray-50 tw-rounded-lg hover:tw-bg-gray-100 tw-transition"
                        >
                            <div className="tw-flex-1">
                                <div className="tw-flex tw-items-center tw-mb-1">
                                    <Icon className={clsx('tw-h-5 tw-w-5 tw-p-1 tw-rounded-full tw-border', color)} />
                                    <h3 className="tw-ml-3 tw-text-lg tw-font-medium tw-text-gray-900">
                                        {entry.department_name || '—'}
                                    </h3>
                                    <span className={clsx(
                                        'tw-ml-2 tw-inline-block tw-px-2 tw-py-0.5 tw-rounded-full tw-text-xs tw-font-medium',
                                        color
                                    )}>
                                        {entry.action.toUpperCase()}
                                    </span>
                                </div>
                                <p className="tw-text-sm tw-font-medium tw-text-gray-700">{summary}</p>

                                {details.length > 0 && (
                                    <div className="tw-mt-2 tw-space-y-1">
                                        {details.map((d, i) => (
                                            <div key={i} className="tw-text-xs tw-text-gray-600">
                                                <span className="tw-font-medium">{d.field}:</span>{' '}
                                                <span className="tw-line-through tw-text-gray-500">{d.before}</span>{' '}
                                                → <span className="tw-text-gray-800">{d.after}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <p className="tw-text-xs tw-text-gray-400 tw-mt-2">
                                    {formatUTCByCountryCode(entry.timestamp)} by {entry.changed_by_name}
                                </p>
                            </div>
                            <ChevronRight className="tw-self-center tw-text-gray-300" />
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

export default Audits;

