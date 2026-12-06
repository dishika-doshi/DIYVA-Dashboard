import React, { useState, useRef, useEffect } from 'react';
import { Search, X, User } from 'lucide-react';
import { toast } from 'react-toastify';
import { backendUrl } from '../../Utils/constant';
import useBodyScrollLock from '../../hooks/useBodyScrollLock';

const useClickOutside = (ref, handler) => {
    useEffect(() => {
        const listener = (event) => {
            if (!ref.current || ref.current.contains(event.target)) {
                return;
            }
            handler(event);
        };
        document.addEventListener('mousedown', listener);
        document.addEventListener('touchstart', listener);
        return () => {
            document.removeEventListener('mousedown', listener);
            document.removeEventListener('touchstart', listener);
        };
    }, [ref, handler]);
};

const MemberSelectionPopover = ({
    isOpen,
    onClose,
    allMembers = [],
    selectedMembers = [],
    projectId,
    stageId,
    token,
    onUpdate,
    position,
    department_id
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(null); // To track loading state for each checkbox
    const popoverRef = useRef(null);
    useClickOutside(popoverRef, onClose);
    useBodyScrollLock(isOpen);

    const handleToggleSelection = async (userId, isSelected) => {
        setLoading(userId);
        try {
            const url = isSelected
                ? `${backendUrl}/project/unassign-project-member`
                : `${backendUrl}/project/add-project-member`;

            // const method = isSelected ? 'DELETE' : 'POST';
            const method = 'POST'
            const headers = {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            };

            const body = isSelected ? JSON.stringify({
                "project_id": projectId,
                "department_id": department_id,
                "stage_id": stageId,
                "user_id": userId,
                "delete_level": "stage"

            }) : JSON.stringify({
                project_id: projectId,
                stage_id: stageId,
                user_id: userId,
                department_id
            });

            const response = await fetch(url, { method, headers, body });

            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err.message || 'Failed to update member');
            }

            toast.success(`Member ${isSelected ? 'removed' : 'added'} successfully.`);
            onUpdate(userId, !isSelected); // Pass userId and new selection state
        } catch (error) {
            toast.error(error.message);
            console.error('Failed to update member:', error);
        } finally {
            setLoading(null);
        }
    };

    const filteredMembers = allMembers.filter(member =>
        member.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (!isOpen) return null;

    return (
        <div
            ref={popoverRef}
            className="tw-fixed tw-z-50 tw-w-72 tw-bg-white tw-rounded-xl tw-shadow-lg tw-border tw-flex tw-flex-col"
            style={{ top: position.top, left: position.left }}
        >
            <header className="tw-px-4 tw-py-2 tw-border-b tw-flex tw-justify-between tw-items-center">
                <h3 className="tw-text-sm tw-font-semibold">Manage Members</h3>
                <button onClick={onClose} className="tw-text-gray-400 hover:tw-text-gray-600">
                    <X size={16} />
                </button>
            </header>
            <div className="tw-p-2 tw-border-b">
                <div className="tw-relative">
                    <Search className="tw-absolute tw-left-3 tw-top-1/2 tw-translate-y-[-50%] tw-text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search members..."
                        className="tw-w-full tw-pl-10 tw-py-2 tw-border tw-rounded-md"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="tw-flex-1 tw-overflow-y-auto" style={{ maxHeight: '300px' }}>
                <ul className="tw-divide-y tw-divide-gray-100">
                    {filteredMembers?.map(member => {
                        const isSelected = selectedMembers.includes(member.id);
                        return (
                            <li key={member.id} className="tw-px-3 tw-py-2 tw-flex tw-items-center tw-justify-between hover:tw-bg-gray-50">
                                <div className="tw-flex tw-items-center tw-gap-2">
                                    <div className="tw-w-8 tw-h-8 tw-bg-blue-100 tw-rounded-full tw-flex tw-items-center tw-justify-center">
                                        <span className="tw-text-sm tw-font-semibold tw-text-blue-600">
                                            {member.name ? member.name[0].toUpperCase() : '?'}
                                        </span>
                                    </div>
                                    <div>
                                        <div className="tw-font-medium tw-text-sm">{member.name}</div>
                                        <div className="tw-text-xs tw-text-gray-500">{member.email}</div>
                                    </div>
                                </div>
                                <div className="tw-relative">
                                    {loading === member.id && (
                                        <div className="tw-absolute tw-inset-0 tw-flex tw-items-center tw-justify-center bg-white bg-opacity-50">
                                            <div className="tw-animate-spin tw-h-4 tw-w-4 tw-border-b-2 tw-border-blue-600 tw-rounded-full" />
                                        </div>
                                    )}
                                    <input
                                        type="checkbox"
                                        className="tw-h-4 tw-w-4 tw-rounded tw-border-gray-300 tw-text-blue-600 focus:tw-ring-blue-500"
                                        checked={isSelected}
                                        onChange={() => handleToggleSelection(member.id, isSelected)}
                                        disabled={loading === member.id}
                                    />
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </div>
    );
};

export default MemberSelectionPopover;
