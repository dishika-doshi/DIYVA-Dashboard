import { ChevronDown, File, Lock, Send, Upload, X, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRecoilState, useSetRecoilState, useRecoilValue } from "recoil";
import { toast } from "react-toastify";
import { chatMessagesState } from "../../../State/chatMessages";
import { getDepartmentChats, sendMessage as sendMessageApi } from "../../../Services/chatApi";
import { getProjectPartners } from "../../../Services/projectApi";
import { getUserInitialsFromName } from "../../../Utils/Functions/utils";
import { setSocketChatContext } from "../../../Services/SocketService";
import AutoLinkText from "../../../Components/Shared/AutoLinkText";
import { useParams } from "react-router-dom";
import { userDetailsState, userIdState } from "../../../State/User";
import { extractBasicEmployeeListAtom } from "../../../State/employee";
import { backendUrl } from "../../../Utils/constant";


export const ChatInterface = () => {
    const { projectId, departmentId, stepId } = useParams();
    const token = localStorage.getItem("token");
    const userDetails = useRecoilValue(userDetailsState);
    const userId = useRecoilValue(userIdState);
    const companyUsers = useRecoilValue(extractBasicEmployeeListAtom);
    const setChatMessages = useSetRecoilState(chatMessagesState);

    const [projectData, setProjectData] = useState(null);
    const [department, setDepartment] = useState(null);
    const [currentUser, setCurrentUser] = useState(null);
    const [userRole, setUserRole] = useState(null);
    const [allMembers, setAllMembers] = useState([]);

    // Dummy departments and employees data
    const departments = [
        { id: "dept1", name: "Project Initialization" },
        { id: "dept2", name: "Design Engineering" },
        { id: "dept3", name: "Quality & Production" },
        { id: "dept4", name: "Architecture" },
    ];

    const [partners, setPartners] = useState([]);

    const [messages, setMessages] = useRecoilState(chatMessagesState);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [loading, setLoading] = useState(false);
    const chatContainerRef = useRef(null);

    const fetchMoreMessages = async () => {
        if (loading || !hasMore) return;
        setLoading(true);
        try {
            const newMessages = await getDepartmentChats(projectId, departmentId, token, page);
            if (newMessages && newMessages.length > 0) {
                newMessages?.reverse()
                const chatContainer = chatContainerRef.current;
                const oldScrollHeight = chatContainer.scrollHeight;

                setMessages((prev) => [...newMessages, ...prev]);
                setPage((prevPage) => prevPage + 1);

                requestAnimationFrame(() => {
                    if (chatContainer) {
                        chatContainer.scrollTop = chatContainer.scrollHeight - oldScrollHeight;
                    }
                });
            } else {
                setHasMore(false);
            }
        } catch {
            toast.error("Failed to load older messages.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const handleScroll = () => {
            if (chatContainerRef.current?.scrollTop === 0 && !loading && hasMore) {
                fetchMoreMessages();
            }
        };
        const chatContainer = chatContainerRef.current;
        if (chatContainer) {
            chatContainer.addEventListener('scroll', handleScroll);
            return () => chatContainer.removeEventListener('scroll', handleScroll);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading, hasMore, page, projectId, departmentId, token]);

    useEffect(() => {
        const fetchProjectDetails = async () => {
            try {
                const res = await fetch(`${backendUrl}/project/get-projects/${projectId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok) throw new Error("Failed to load project details");
                const { data } = await res.json();
                setProjectData(data);

                const currentDept = data.departments.find(d => d.department_id === departmentId);
                setDepartment(currentDept);

                const role = currentDept?.userRoles?.[userId] || "guest";
                setUserRole(role);

                const user = {
                    id: userDetails?.user_id,
                    name: `${userDetails?.first_name || ""} ${userDetails?.last_name || ""}`.trim(),
                    initials: getUserInitialsFromName(`${userDetails?.first_name || ""} ${userDetails?.last_name || ""}`.trim()),
                    role: role,
                };
                setCurrentUser(user);

                const projectMembers = companyUsers.filter(u => data.all_members.some(pm => pm.user_id === u.id));
                setAllMembers(projectMembers);

                setLoading(true);
                const chats = await getDepartmentChats(projectId, departmentId, token, 1);
                chats?.reverse()
                setMessages(chats || []);
                setPage(2);
                if (!chats || chats.length === 0) {
                    setHasMore(false);
                }

                const fetchedPartners = await getProjectPartners(projectId, token);
                setPartners(fetchedPartners.map(p => ({ id: p.company_id, name: p.company_name })));

            } catch (err) {
                toast.error(err.message);
            } finally {
                setLoading(false);
            }
        };

        if (projectId && departmentId && token) {
            setMessages([]);
            setPage(1);
            setHasMore(true);
            fetchProjectDetails();
        }
    }, [projectId, departmentId, token, userDetails, companyUsers, setMessages, userId]);


    useEffect(() => {
        setSocketChatContext({
            page: 'project_chat',
            projectId: projectId,
            departmentId: departmentId,
        });

        return () => {
            setSocketChatContext({
                page: null,
                projectId: null,
                departmentId: null,
            });
            setChatMessages([]);
        };
    }, [projectId, departmentId, setChatMessages]);

    const [newMessage, setNewMessage] = useState('');
    const [replyingTo, setReplyingTo] = useState(null);
    const [highlightedMessage, setHighlightedMessage] = useState(null);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);
    const messageRefs = useRef({});
    const fileInputRef = useRef(null);

    // Tagging states
    const [suggestions, setSuggestions] = useState([]);
    const [suggestionIndex, setSuggestionIndex] = useState(0);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [taggingType, setTaggingType] = useState('');
    const [taggedPartner, setTaggedPartner] = useState(null);
    const [taggedUsers, setTaggedUsers] = useState([]);

    // File attachment states
    const [commentAttachment, setCommentAttachment] = useState(null);
    const [visibility, setVisibility] = useState('department');
    const [selectedDepartments, setSelectedDepartments] = useState([departmentId]);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef(null);

    // Check if user can send messages based on role
    const canSendMessages = userRole !== 'admin';


    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, replyingTo]);

    const cancelReply = () => {
        setReplyingTo(null);
        setNewMessage('');
    };

    useEffect(() => {
        if (replyingTo) {
            inputRef.current?.focus();
        }
    }, [replyingTo]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsDropdownOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [dropdownRef]);

    if (!projectData || !department || !currentUser) {
        return (
            <div className="tw-flex tw-items-center tw-justify-center tw-h-full">
                <div className="tw-animate-spin tw-h-10 tw-w-10 tw-border-b-2 tw-border-blue-500" />
                <p className="tw-ml-4">Loading Chat...</p>
            </div>
        );
    }

    // const currentUser = {
    //     id: userDetails?.user_id,
    //     name: userDetails?.first_name + " " + userDetails?.last_name,
    // }

    // console.log(currentUser)

    // Format time only
    const formatTime = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const findMessageById = (messageId) => {
        return messages.find(msg => msg.message_id === messageId);
    };

    // Scroll to and highlight a message
    const scrollToMessage = (messageId) => {
        const messageElement = messageRefs.current[messageId];
        if (messageElement) {
            setHighlightedMessage(messageId);
            messageElement.scrollIntoView({
                behavior: 'smooth',
                block: 'center'
            });

            setTimeout(() => {
                setHighlightedMessage(null);
            }, 2000);
        }
    };

    // Handle file attachment
    const handleCommentFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setCommentAttachment(file);
            setVisibility('department');
            setSelectedDepartments([departmentId]);
        }
    };

    // Handle tagging in comments
    const handleCommentChange = (e) => {
        const value = e.target.value;
        setNewMessage(value);

        // Update taggedUsers if a mention is removed
        const newTaggedUsers = taggedUsers.filter(user => value.includes(`@${user.name}`));
        if (newTaggedUsers.length !== taggedUsers.length) {
            setTaggedUsers(newTaggedUsers);
        }

        if (!value.includes('@@')) {
            setTaggedPartner(null);
        }

        const cursorPosition = e.target.selectionStart;
        const textBeforeCursor = value.substring(0, cursorPosition);
        const lastTwoChars = textBeforeCursor.slice(-2);
        const lastChar = textBeforeCursor.slice(-1);

        if (lastTwoChars === '@@') {
            setShowSuggestions(true);
            setTaggingType("partner");
            setSuggestions(partners);
            setSuggestionIndex(0);
        } else if (lastChar === '@') {
            setShowSuggestions(true);
            setTaggingType("employee");
            setSuggestions(allMembers);
            setSuggestionIndex(0);
        } else if (lastChar === '#') {
            setShowSuggestions(true);
            setTaggingType("department");
            setSuggestions(departments);
            setSuggestionIndex(0);
        } else {
            setShowSuggestions(false);
        }
    };

    // Select a suggestion
    const selectSuggestion = (index) => {
        const selected = suggestions[index];
        let tag;
        let tagLength = 1;
        switch (taggingType) {
            case "department":
                tag = `#${selected.name} `;
                break;
            case "employee":
                tag = `@${selected.name} `;
                if (!taggedUsers.some(user => user.id === selected.id)) {
                    setTaggedUsers([...taggedUsers, selected]);
                }
                break;
            case "partner":
                tag = `@@${selected.name} `;
                tagLength = 2;
                setTaggedPartner(selected);
                break;
            default:
                return;
        }

        const textarea = inputRef.current;
        const startPos = textarea.selectionStart;
        const endPos = textarea.selectionEnd;

        const newText = newMessage.substring(0, startPos - tagLength) + tag + newMessage.substring(endPos);
        setNewMessage(newText);
        setShowSuggestions(false);

        setTimeout(() => {
            textarea.selectionStart = startPos - tagLength + tag.length;
            textarea.selectionEnd = startPos - tagLength + tag.length;
            textarea.focus();
        }, 0);
    };

    // Handle keyboard navigation
    const handleKeyDown = (e) => {
        if (showSuggestions) {
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setSuggestionIndex((prev) => prev < suggestions.length - 1 ? prev + 1 : 0);
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSuggestionIndex((prev) => prev > 0 ? prev - 1 : suggestions.length - 1);
            } else if (e.key === "Enter") {
                e.preventDefault();
                selectSuggestion(suggestionIndex);
            } else if (e.key === "Escape") {
                setShowSuggestions(false);
            }
        } else if (e.key === 'Enter' && !e.shiftKey && canSendMessages) {
            e.preventDefault();
            if (replyingTo) {
                addReply(replyingTo, newMessage);
            } else {
                sendMessage();
            }
        }
    };

    const handleSendMessage = async (content, replyToId = null) => {
        if (!content.trim() && !commentAttachment) return;

        const token = localStorage.getItem("token");
        if (!token) {
            toast.error("Authentication token not found. Please log in again.");
            return;
        }

        const uniqueTaggedUserIds = [...new Set(taggedUsers.map(user => user.id))];

        const isPartnerMessage = content.includes("@@");
        const originalMessage = replyToId ? findMessageById(replyToId) : null;
        const isPartnerReply = originalMessage?.is_partner_message || isPartnerMessage;

        // Basic message structure
        const messagePayload = {
            project_id: projectId,
            sender_id: currentUser.id,
            content: content,
            content_type: commentAttachment ? "file" : "text",
            message_type: replyToId ? "reply" : "message",
            sender_dept_id: departmentId,
            recipient_dept_id: departmentId, // Assuming sending to the same dept for now
            stage_id: stepId,
            is_partner_message: isPartnerReply,
            reply_to_message_id: replyToId,
            tags: uniqueTaggedUserIds,
        };

        // Add partner-specific fields
        if (isPartnerReply) {
            if (replyToId && originalMessage) {
                // For replies, get the partner_id from the original message
                messagePayload.partner_id = originalMessage.partner_id;
            } else {
                // For new messages, find the partner from the @@mention
                messagePayload.partner_id = taggedPartner?.id || null;
            }
        }

        try {
            const savedMessage = await sendMessageApi(messagePayload, token, commentAttachment);
            setMessages((prev) => [...prev, { ...savedMessage, sender_name: currentUser.name }]);
            setNewMessage('');
            setReplyingTo(null);
            setCommentAttachment(null);
            setTaggedPartner(null);
            setTaggedUsers([]);
        } catch (error) {
            console.error("Failed to send message:", error);
            toast.error("Failed to send message.");
        }
    };

    const sendMessage = () => {
        handleSendMessage(newMessage, null);
    };

    const addReply = (messageId, replyContent) => {
        handleSendMessage(replyContent, messageId);
    };

    // useEffect(() => {
    //     messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    // }, [messages, replyingTo]);

    // const cancelReply = () => {
    //     setReplyingTo(null);
    //     setNewMessage('');
    // };

    // useEffect(() => {
    //     if (replyingTo) {
    //         inputRef.current?.focus();
    //     }
    // }, [replyingTo]);

    const getUserForReply = () => {
        if (!replyingTo) return null;
        const message = findMessageById(replyingTo);
        return message ? message.userName : null;
    };

    const handleRemoveFile = () => {
        setCommentAttachment(null);
        setVisibility('department');
        setSelectedDepartments([departmentId]);
    };

    const toggleDepartment = (deptId) => {
        setSelectedDepartments((prev) =>
            prev.includes(deptId)
                ? prev.filter((id) => id !== deptId)
                : [...prev, deptId]
        );
    };

    const toggleDropdown = () => {
        setIsDropdownOpen(!isDropdownOpen);
    };

    const renderMessageContent = (content) => {
        if (!content) return '';
        const allEntities = [
            ...departments.map(d => ({ name: `#${d.name}` })),
            ...allMembers.map(e => ({ name: `@${e.name}` })),
            ...partners.map(p => ({ name: `@@${p.name}` }))
        ];

        allEntities.sort((a, b) => b.name.length - a.name.length);

        const regex = new RegExp(`(${allEntities.map(e => e.name.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')).join('|')})`, 'g');
        const parts = content.split(regex);

        return parts.map((part, i) => {
            if (allEntities.some(e => e.name === part)) {
                return <span key={i} className="tw-font-bold tw-text-blue-600">{part}</span>;
            }
            return <AutoLinkText key={i} text={part} />;
        });
    };

    // Render quoted message component
    const QuotedMessage = ({ messageId, onClick }) => {
        const quotedMessage = findMessageById(messageId);
        if (!quotedMessage) return null;

        return (
            <div
                onClick={onClick}
                className="tw-bg-gray-100 tw-border-l-4 tw-border-blue-500 tw-rounded tw-p-2 tw-mb-2 tw-cursor-pointer hover:tw-bg-gray-200 tw-transition-colors"
            >
                <div className="tw-text-xs tw-font-medium tw-text-blue-600 tw-mb-1">
                    {quotedMessage.user_type}
                </div>
                <div className="tw-text-sm tw-text-gray-700 tw-line-clamp-2">
                    {quotedMessage.content.length > 50
                        ? `${quotedMessage.content.substring(0, 50)}...`
                        : quotedMessage.content}
                </div>
            </div>
        );
    };

    // File icon component
    const FileIcon = ({ type }) => {
        const getColor = () => {
            switch (type) {
                case 'pdf': return 'tw-text-red-500';
                case 'doc': case 'docx': return 'tw-text-blue-500';
                case 'xls': case 'xlsx': return 'tw-text-green-500';
                case 'jpg': case 'jpeg': case 'png': case 'gif': return 'tw-text-purple-500';
                default: return 'tw-text-gray-500';
            }
        };

        return (
            <div className={`tw-inline-flex tw-items-center ${getColor()}`}>
                <File className="tw-h-5 tw-w-5" />
                <span className="tw-ml-1 tw-text-xs tw-capitalize">{type}</span>
            </div>
        );
    };

    return (
        <div className="tw-flex tw-flex-col tw-h-full tw-bg-white">
            {/* Chat Header */}
            <div className="tw-flex tw-items-center tw-justify-between tw-p-2 tw-border-b tw-border-gray-200">
                <h3 className="tw-text-lg tw-font-semibold tw-text-gray-900">Discussion Board</h3>
                <div className="tw-flex tw-items-center">
                    <div className="tw-text-sm tw-text-gray-500 tw-mr-4">
                        {messages.length} message{messages.length !== 1 ? 's' : ''}
                    </div>
                    {!canSendMessages && (
                        <div className="tw-flex tw-items-center tw-text-sm tw-text-gray-500">
                            <Lock className="tw-h-4 tw-w-4 tw-mr-1" />
                            Read-only access
                        </div>
                    )}
                </div>
            </div>

            {/* Chat Messages Area */}
            <div ref={chatContainerRef} className="tw-h-full tw-overflow-y-auto tw-p-4">
                {loading && (
                    <div className="tw-flex tw-justify-center tw-my-4">
                        <div className="tw-h-8 tw-w-8 tw-border-2 tw-border-blue-500 tw-border-t-transparent tw-rounded-full tw-animate-spin"></div>
                    </div>
                )}
                <div className="tw-space-y-4">
                    {messages.map((message) => (
                        <div
                            key={message.message_id}
                            ref={el => messageRefs.current[message.message_id] = el}
                            className={`tw-flex tw-transition-all tw-duration-500 ${highlightedMessage === message.message_id ? 'tw-bg-yellow-100 tw-rounded-lg tw-p-2 tw--m-2' : ''
                                } ${message.sender_id === currentUser.id ? 'tw-justify-end' : 'tw-justify-start'}`}
                        >
                            {message.sender_id !== currentUser.id && (
                                <div className="tw-flex-shrink-0 tw-mr-3">
                                    <div className={`tw-rounded-full tw-bg-gradient-to-r tw-from-blue-500 tw-to-purple-600 tw-flex tw-items-center tw-justify-center ${message.reply_to_message_id ? 'tw-w-8 tw-h-8' : 'tw-w-10 tw-h-10'
                                        }`}>
                                        <span className={`tw-text-white tw-font-bold ${message.reply_to_message_id ? 'tw-text-xs' : 'tw-text-sm'
                                            }`}>
                                            {getUserInitialsFromName(message?.sender_name)}
                                        </span>
                                    </div>
                                </div>
                            )}

                            <div className={`tw-max-w-[80%] ${message.sender_id === currentUser.id ? 'tw-ml-3' : 'tw-mr-3'}`}>
                                <div className={`tw-rounded-lg ${message.reply_to_message_id ? 'tw-p-3' : 'tw-p-4'} ${message.sender_id === currentUser.id
                                    ? 'tw-bg-blue-50 tw-border tw-border-blue-100'
                                    : 'tw-bg-gray-50'
                                    }`}>
                                    {/* Show quoted message for replies */}
                                    {message.reply_to_message_id && (
                                        <QuotedMessage
                                            messageId={message.reply_to_message_id}
                                            onClick={() => scrollToMessage(message.reply_to_message_id)}
                                        />
                                    )}

                                    <div className="tw-flex tw-justify-between tw-items-start tw-mb-2">
                                        <div>
                                            <span className={`tw-font-medium ${message.reply_to_message_id ? 'tw-text-xs' : 'tw-text-sm'}`}>
                                                {message.sender_id === currentUser.id ? 'You' : message?.sender_name}
                                            </span>
                                            <span className={`tw-text-gray-500 tw-ml-2 ${message.reply_to_message_id ? 'tw-text-xs' : 'tw-text-xs'}`}>
                                                {message.user_type}
                                            </span>
                                        </div>
                                        <span className="tw-text-xs tw-text-gray-400">
                                            {formatTime(message.timestamp)}
                                        </span>
                                    </div>

                                    <p className={`${message.reply_to_message_id ? 'tw-text-sm' : 'tw-text-base'} tw-text-gray-800`}>
                                        {renderMessageContent(message.content)}
                                    </p>

                                    {/* File attachments */}
                                    {message.file_metadata && (
                                        <div className="tw-mt-3 tw-flex tw-flex-col tw-gap-2">
                                            <div className="tw-flex tw-items-center tw-p-2 tw-bg-white tw-border tw-border-gray-200 tw-rounded tw-text-sm">
                                                <FileIcon type={message.file_metadata.mime_type.split('/')[1]} />
                                                <span className="tw-ml-2 tw-text-gray-700 tw-truncate tw-max-w-xs">
                                                    {message.file_metadata.filename}
                                                </span>
                                                <span className="tw-ml-2 tw-text-gray-500 tw-text-xs">
                                                    ({(message.file_metadata.size / 1024).toFixed(1)} KB)
                                                </span>
                                                <a href={message.media_url} download target="_blank" rel="noopener noreferrer" className="tw-ml-auto tw-text-blue-600 hover:tw-text-blue-800">
                                                    <Download className="tw-w-4 tw-h-4" />
                                                </a>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {canSendMessages && (
                                    <div className="tw-mt-1 tw-flex tw-justify-end">
                                        <button
                                            onClick={() => setReplyingTo(message.message_id)}
                                            className="tw-text-xs tw-text-blue-600 hover:tw-text-blue-800 tw-flex tw-items-center tw-transition-colors"
                                        >
                                            <svg className={`tw-mr-1 ${message.reply_to_message_id ? 'tw-w-3 tw-h-3' : 'tw-w-4 tw-h-4'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"></path>
                                            </svg>
                                            Reply
                                        </button>
                                    </div>
                                )}
                            </div>

                            {message.sender_id === currentUser.id && (
                                <div className="tw-flex-shrink-0 tw-ml-3">
                                    <div className={`tw-rounded-full tw-bg-gradient-to-r tw-from-green-500 tw-to-blue-600 tw-flex tw-items-center tw-justify-center ${message.reply_to_message_id ? 'tw-w-8 tw-h-8' : 'tw-w-10 tw-h-10'
                                        }`}>
                                        <span className={`tw-text-white tw-font-bold ${message.reply_to_message_id ? 'tw-text-xs' : 'tw-text-sm'
                                            }`}>
                                            {getUserInitialsFromName(message?.sender_name)}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                    <div ref={messagesEndRef} />
                </div>
            </div>

            {/* Message Input Area */}
            {canSendMessages ? (
                <div className="tw-bg-white tw-border-t tw-border-gray-200 tw-p-4">
                    {replyingTo && (
                        <div className="tw-flex tw-justify-between tw-items-center tw-bg-blue-50 tw-rounded-lg tw-px-4 tw-py-2 tw-mb-3">
                            <div className="tw-flex tw-items-center tw-flex-1">
                                <svg className="tw-w-4 tw-h-4 tw-mr-2 tw-text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"></path>
                                </svg>
                                <div className="tw-text-xs tw-text-blue-700 tw-font-medium tw-flex-1">
                                    <div>Replying to <span className="tw-font-semibold">{getUserForReply()}</span></div>
                                    <div className="tw-text-gray-600 tw-truncate tw-max-w-xs">
                                        "{findMessageById(replyingTo)?.content || ''}"
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={cancelReply}
                                className="tw-text-gray-500 hover:tw-text-gray-700 tw-text-sm tw-ml-2 tw-transition-colors"
                            >
                                <X className="tw-w-4 tw-h-4" />
                            </button>
                        </div>
                    )}

                    {/* File attachment preview */}
                    {commentAttachment && (
                        <div className="tw-flex tw-flex-col tw-gap-3 tw-mb-3 tw-p-3 tw-bg-gray-50 tw-rounded-lg">
                            <div className="tw-flex tw-items-center">
                                <File className="tw-h-5 tw-w-5 tw-text-gray-500" />
                                <span className="tw-ml-2 tw-text-sm tw-text-gray-700 tw-truncate tw-max-w-xs">
                                    {commentAttachment.name}
                                </span>
                                <button
                                    onClick={handleRemoveFile}
                                    className="tw-ml-auto tw-text-gray-500 hover:tw-text-gray-700 tw-transition-colors"
                                >
                                    <X className="tw-h-4 tw-w-4" />
                                </button>
                            </div>

                            {/* Visibility Selector */}
                            <div>
                                <label className="tw-text-sm tw-font-medium tw-text-gray-700">
                                    Who can see this file?
                                </label>
                                <select
                                    value={visibility}
                                    onChange={(e) => setVisibility(e.target.value)}
                                    className="tw-mt-1 tw-w-full tw-px-2 tw-py-1 tw-text-sm tw-border tw-border-gray-300 tw-rounded focus:tw-ring-2 focus:tw-ring-blue-500 focus:tw-border-transparent tw-outline-none"
                                >
                                    <option value="department">
                                        Visible only for this department
                                    </option>
                                    {/* <option value="custom">
                                        Visible for selected departments
                                    </option> */}
                                </select>
                            </div>

                            {/* Multi-department Selector */}
                            {visibility === "custom" && (
                                <div className="tw-relative" ref={dropdownRef}>
                                    <label className="tw-text-sm tw-font-medium tw-text-gray-700">
                                        Select Departments
                                    </label>

                                    <div
                                        onClick={toggleDropdown}
                                        className="tw-mt-1 tw-w-full tw-px-2 tw-py-1 tw-text-sm tw-border tw-border-gray-300 tw-rounded tw-cursor-pointer tw-flex tw-items-center tw-bg-white hover:tw-border-gray-400 tw-transition-colors"
                                    >
                                        <div className="tw-flex-grow">
                                            {selectedDepartments.length > 0 ? (
                                                <div className="tw-flex tw-flex-wrap tw-gap-1">
                                                    {departments.filter(d => selectedDepartments.includes(d.id)).map((dept) => (
                                                        <span
                                                            key={dept.id}
                                                            className="tw-px-2 tw-py-0.5 tw-bg-blue-100 tw-text-blue-800 tw-text-xs tw-rounded"
                                                        >
                                                            {dept.name}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="tw-text-gray-400">
                                                    Select departments...
                                                </span>
                                            )}
                                        </div>
                                        <ChevronDown className={`tw-h-5 tw-w-5 tw-text-gray-400 tw-transform tw-transition-transform ${isDropdownOpen ? "tw-rotate-180" : ""}`} />
                                    </div>

                                    {/* Department Dropdown */}
                                    {isDropdownOpen && (
                                        <div className="tw-absolute tw-z-10 tw-bottom-full tw-w-full tw-max-h-60 tw-overflow-auto tw-bg-white tw-border tw-border-gray-300 tw-rounded-md tw-shadow-lg">
                                            <div className="tw-p-2 tw-space-y-1">
                                                {departments.map((dept) => (
                                                    <div
                                                        key={dept.id}
                                                        className="tw-flex tw-items-center tw-px-3 tw-py-2 hover:tw-bg-gray-100 tw-rounded tw-cursor-pointer tw-transition-colors"
                                                        onClick={() => toggleDepartment(dept.id)}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedDepartments.includes(dept.id)}
                                                            readOnly
                                                            className="tw-h-4 tw-w-4 tw-text-blue-600 tw-border-gray-300 tw-rounded focus:tw-ring-blue-500"
                                                        />
                                                        <span className="tw-ml-2 tw-text-sm tw-text-gray-700">
                                                            {dept.name}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="tw-relative">
                        {/* Comment Input */}
                        <div className="tw-relative tw-flex tw-items-end tw-border tw-border-gray-300 tw-rounded-lg tw-focus-within:ring-2 tw-focus-within:ring-blue-500 tw-focus-within:border-transparent tw-transition-all">
                            {/* Attach File Button */}
                            <button
                                type="button"
                                onClick={() => fileInputRef.current.click()}
                                className="tw-flex tw-items-center tw-justify-center tw-p-3 tw-text-gray-500 hover:tw-text-gray-700 tw-transition-colors"
                                title="Attach File"
                            >
                                <Upload className="tw-h-5 tw-w-5" />
                            </button>
                            <input
                                type="file"
                                ref={fileInputRef}
                                className="tw-hidden"
                                onChange={handleCommentFileChange}
                            />

                            {/* Textarea */}
                            <textarea
                                ref={inputRef}
                                value={newMessage}
                                onChange={handleCommentChange}
                                onKeyDown={handleKeyDown}
                                placeholder={replyingTo
                                    ? "Type your reply... (use # for departments, @ for employees, @@ for partners)"
                                    : "Type a message... (use # for departments, @ for employees, @@ for partners)"}
                                className="tw-flex-1 tw-min-h-[40px] tw-max-h-[120px] tw-px-4 tw-py-3 tw-border-0 tw-focus:outline-none tw-resize-none tw-bg-transparent tw-placeholder-gray-500"
                                rows={1}
                            />

                            {/* Send Button */}
                            <button
                                onClick={replyingTo ? () => addReply(replyingTo, newMessage) : sendMessage}
                                disabled={!newMessage.trim() && !commentAttachment}
                                className={`tw-flex tw-items-center tw-justify-center tw-p-3 tw-transition-all tw-duration-200 ${newMessage.trim() || commentAttachment
                                    ? "tw-text-blue-600 hover:tw-text-blue-700 hover:tw-bg-blue-50"
                                    : "tw-text-gray-400 tw-cursor-not-allowed"
                                    }`}
                                title={replyingTo ? "Reply" : "Send"}
                            >
                                <Send className="tw-h-5 tw-w-5" />
                            </button>
                        </div>

                        {/* Suggestions Dropdown */}
                        {showSuggestions && (
                            <div className="tw-absolute tw-bottom-full tw-mb-1 tw-w-full tw-bg-white tw-border tw-border-gray-200 tw-rounded-lg tw-shadow-lg tw-z-10">
                                <ul className="tw-py-1 tw-max-h-48 tw-overflow-y-auto">
                                    {suggestions.map((item, index) => (
                                        <li
                                            key={item.id}
                                            className={`tw-px-4 tw-py-2 tw-cursor-pointer tw-transition-colors ${index === suggestionIndex
                                                ? "tw-bg-blue-100 tw-text-blue-800"
                                                : "hover:tw-bg-gray-100"
                                                }`}
                                            onClick={() => selectSuggestion(index)}
                                        >
                                            <span className="tw-font-medium">
                                                {taggingType === 'partner' ? `@@${item.name}` : taggingType === 'employee' ? `@${item.name}` : `#${item.name}`}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="tw-p-4 tw-bg-gray-50 tw-border-t tw-border-gray-200 tw-text-center">
                    <div className="tw-flex tw-items-center tw-justify-center tw-text-gray-500">
                        <Lock className="tw-h-4 tw-w-4 tw-mr-2" />
                        <span>You have read-only access to this step</span>
                    </div>
                </div>
            )}
        </div>
    );
};



// import { ChevronDown, File, Lock, Send, Upload, X } from "lucide-react";
// import { useEffect, useRef, useState } from "react";


// export const ChatInterface = ({ stepId, departmentId, currentUser, userRole }) => {
//     // Dummy departments and employees data
//     const departments = [
//         { id: "dept1", name: "Project Initialization" },
//         { id: "dept2", name: "Design Engineering" },
//         { id: "dept3", name: "Quality & Production" },
//         { id: "dept4", name: "Architecture" },
//     ];

//     const employees = [
//         { id: "user1", name: "Priya Verma", departmentId: "dept1" },
//         { id: "user2", name: "Amit Sharma", departmentId: "dept1" },
//         { id: "user3", name: "Divya Iyer", departmentId: "dept2" },
//         { id: "user4", name: "Manoj Das", departmentId: "dept2" },
//         { id: "user5", name: "Neha Singh", departmentId: "dept3" },
//     ];

//     const partners = [
//         { id: "partner1", name: "Innovatech" },
//         { id: "partner2", name: "Quantum Solutions" },
//     ];

//     const [messages, setMessages] = useState([
//         {
//             id: 'msg-1',
//             userId: 'user2',
//             userName: 'Amit Sharma',
//             userInitials: 'AS',
//             userRole: 'Senior Engineer',
//             content: 'The step requirements have been updated. Please review the latest specifications.',
//             timestamp: '2025-08-19T10:30:00Z',
//             type: 'message'
//         },
//         {
//             id: 'msg-2',
//             userId: 'user3',
//             userName: 'Divya Iyer',
//             userInitials: 'DI',
//             userRole: 'Design Lead',
//             content: 'Thanks for the update. I\'ll review and provide feedback by EOD.',
//             timestamp: '2025-08-19T10:45:00Z',
//             type: 'message'
//         }
//     ]);

//     const [newMessage, setNewMessage] = useState('');
//     const [replyingTo, setReplyingTo] = useState(null);
//     const [highlightedMessage, setHighlightedMessage] = useState(null);
//     const messagesEndRef = useRef(null);
//     const inputRef = useRef(null);
//     const messageRefs = useRef({});
//     const fileInputRef = useRef(null);

//     // Tagging states
//     const [suggestions, setSuggestions] = useState([]);
//     const [suggestionIndex, setSuggestionIndex] = useState(0);
//     const [showSuggestions, setShowSuggestions] = useState(false);
//     const [taggingType, setTaggingType] = useState('');

//     // File attachment states
//     const [commentAttachment, setCommentAttachment] = useState(null);
//     const [visibility, setVisibility] = useState('department');
//     const [selectedDepartments, setSelectedDepartments] = useState([departmentId]);
//     const [isDropdownOpen, setIsDropdownOpen] = useState(false);

//     // Check if user can send messages based on role
//     const canSendMessages = userRole !== 'admin';

//     // Format time only
//     const formatTime = (dateString) => {
//         const date = new Date(dateString);
//         return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
//     };

//     // Find message by ID
//     const findMessageById = (messageId) => {
//         return messages.find(msg => msg.message_id === messageId);
//     };

//     const getUserDetails = (userId) => {
//         const employee = employees.find(e => e.id === userId);
//         if (employee) return { name: employee.name, initials: employee.name.split(' ').map(n => n[0]).join('') };

//         const partner = partners.find(p => p.id === userId);
//         if (partner) return { name: partner.name, initials: partner.name.split(' ').map(n => n[0]).join('') };

//         return { name: 'Unknown User', initials: 'UU' };
//     };

//     // Scroll to and highlight a message
//     const scrollToMessage = (messageId) => {
//         const messageElement = messageRefs.current[messageId];
//         if (messageElement) {
//             setHighlightedMessage(messageId);
//             messageElement.scrollIntoView({
//                 behavior: 'smooth',
//                 block: 'center'
//             });

//             setTimeout(() => {
//                 setHighlightedMessage(null);
//             }, 2000);
//         }
//     };

//     // Handle file attachment
//     const handleCommentFileChange = (e) => {
//         const file = e.target.files[0];
//         if (file) {
//             setCommentAttachment({
//                 name: file.name,
//                 type: file.type.split('/')[1] || 'file',
//                 size: `${(file.size / 1024 / 1024).toFixed(1)}MB`
//             });
//             setVisibility('department');
//             setSelectedDepartments([departmentId]);
//         }
//     };

//     // Handle tagging in comments
//     const handleCommentChange = (e) => {
//         const value = e.target.value;
//         setNewMessage(value);

//         const cursorPosition = e.target.selectionStart;
//         const textBeforeCursor = value.substring(0, cursorPosition);
//         const lastTwoChars = textBeforeCursor.slice(-2);
//         const lastChar = textBeforeCursor.slice(-1);

//         if (lastTwoChars === '@@') {
//             setShowSuggestions(true);
//             setTaggingType("partner");
//             setSuggestions(partners);
//             setSuggestionIndex(0);
//         } else if (lastChar === '@') {
//             setShowSuggestions(true);
//             setTaggingType("employee");
//             setSuggestions(employees);
//             setSuggestionIndex(0);
//         } else if (lastChar === '#') {
//             setShowSuggestions(true);
//             setTaggingType("department");
//             setSuggestions(departments);
//             setSuggestionIndex(0);
//         } else {
//             setShowSuggestions(false);
//         }
//     };

//     // Select a suggestion
//     const selectSuggestion = (index) => {
//         const selected = suggestions[index];
//         let tag;
//         let tagLength = 1;
//         switch (taggingType) {
//             case "department":
//                 tag = `#${selected.name} `;
//                 break;
//             case "employee":
//                 tag = `@${selected.name} `;
//                 break;
//             case "partner":
//                 tag = `@@${selected.name} `;
//                 tagLength = 2;
//                 break;
//             default:
//                 return;
//         }

//         const textarea = inputRef.current;
//         const startPos = textarea.selectionStart;
//         const endPos = textarea.selectionEnd;

//         const newText = newMessage.substring(0, startPos - tagLength) + tag + newMessage.substring(endPos);
//         setNewMessage(newText);
//         setShowSuggestions(false);

//         setTimeout(() => {
//             textarea.selectionStart = startPos - tagLength + tag.length;
//             textarea.selectionEnd = startPos - tagLength + tag.length;
//             textarea.focus();
//         }, 0);
//     };

//     // Handle keyboard navigation
//     const handleKeyDown = (e) => {
//         if (showSuggestions) {
//             if (e.key === "ArrowDown") {
//                 e.preventDefault();
//                 setSuggestionIndex((prev) => prev < suggestions.length - 1 ? prev + 1 : 0);
//             } else if (e.key === "ArrowUp") {
//                 e.preventDefault();
//                 setSuggestionIndex((prev) => prev > 0 ? prev - 1 : suggestions.length - 1);
//             } else if (e.key === "Enter") {
//                 e.preventDefault();
//                 selectSuggestion(suggestionIndex);
//             } else if (e.key === "Escape") {
//                 setShowSuggestions(false);
//             }
//         } else if (e.key === 'Enter' && !e.shiftKey && canSendMessages) {
//             e.preventDefault();
//             if (replyingTo) {
//                 addReply(replyingTo, newMessage);
//             } else {
//                 sendMessage();
//             }
//         }
//     };

//     const sendMessage = () => {
//         if (!newMessage.trim() && !commentAttachment) return;

//         const isPartnerMessage = newMessage.includes("@@");

//         const message = {
//             message_id: `msg-${Date.now()}`,
//             sender_id: currentUser.id,
//             recipient_dept_id: null,
//             recipient_user_ids: [],
//             partner_id: null,
//             stage_id: null,
//             reply_to_message_id: null,
//             content: newMessage,
//             message_type: 'dept',
//             is_partner_message: isPartnerMessage,
//             user_type: "employee",
//             timestamp: new Date().toISOString(),
//             read_by: []
//         };

//         if (commentAttachment) {
//             message.attachments = [{
//                 id: `file-${Date.now()}`,
//                 name: commentAttachment.name,
//                 type: commentAttachment.type,
//                 size: commentAttachment.size,
//                 visibility: visibility,
//                 departments: visibility === 'custom' ? selectedDepartments : [departmentId]
//             }];
//         }

//         setMessages([...messages, message]);
//         setNewMessage('');
//         setReplyingTo(null);
//         setCommentAttachment(null);
//         setSelectedDepartments([departmentId]);
//         setVisibility('department');
//     };

//     const addReply = (messageId, replyContent) => {
//         if (!replyContent.trim() && !commentAttachment) return;

//         const originalMessage = findMessageById(messageId);
//         const isPartnerReply = originalMessage?.is_partner_message || replyContent.includes("@@");

//         const reply = {
//             message_id: `reply-${Date.now()}`,
//             sender_id: currentUser.id,
//             recipient_dept_id: null,
//             recipient_user_ids: [],
//             partner_id: null,
//             stage_id: null,
//             reply_to_message_id: messageId,
//             content: replyContent,
//             message_type: 'dept',
//             is_partner_message: isPartnerReply,
//             user_type: "employee",
//             timestamp: new Date().toISOString(),
//             read_by: []
//         };

//         if (commentAttachment) {
//             reply.attachments = [{
//                 id: `file-${Date.now()}`,
//                 name: commentAttachment.name,
//                 type: commentAttachment.type,
//                 size: commentAttachment.size,
//                 visibility: visibility,
//                 departments: visibility === 'custom' ? selectedDepartments : [departmentId]
//             }];
//         }

//         setMessages([...messages, reply]);
//         setReplyingTo(null);
//         setNewMessage('');
//         setCommentAttachment(null);
//         setSelectedDepartments([departmentId]);
//         setVisibility('department');
//     };

//     useEffect(() => {
//         messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
//     }, [messages, replyingTo]);

//     const cancelReply = () => {
//         setReplyingTo(null);
//         setNewMessage('');
//     };

//     useEffect(() => {
//         if (replyingTo) {
//             inputRef.current?.focus();
//         }
//     }, [replyingTo]);

//     const getUserForReply = () => {
//         if (!replyingTo) return null;
//         const message = findMessageById(replyingTo);
//         return message ? message.userName : null;
//     };

//     const handleRemoveFile = () => {
//         setCommentAttachment(null);
//         setVisibility('department');
//         setSelectedDepartments([departmentId]);
//     };

//     const toggleDepartment = (deptId) => {
//         setSelectedDepartments((prev) =>
//             prev.includes(deptId)
//                 ? prev.filter((id) => id !== deptId)
//                 : [...prev, deptId]
//         );
//     };

//     const toggleDropdown = () => {
//         setIsDropdownOpen(!isDropdownOpen);
//     };

//     // Render quoted message component
//     const QuotedMessage = ({ messageId, onClick }) => {
//         const quotedMessage = findMessageById(messageId);
//         if (!quotedMessage) return null;

//         return (
//             <div
//                 onClick={onClick}
//                 className="tw-bg-gray-100 tw-border-l-4 tw-border-blue-500 tw-rounded tw-p-2 tw-mb-2 tw-cursor-pointer hover:tw-bg-gray-200 tw-transition-colors"
//             >
//                 <div className="tw-text-xs tw-font-medium tw-text-blue-600 tw-mb-1">
//                     {quotedMessage.user_type}
//                 </div>
//                 <div className="tw-text-sm tw-text-gray-700 tw-line-clamp-2">
//                     {quotedMessage.content.length > 50
//                         ? `${quotedMessage.content.substring(0, 50)}...`
//                         : quotedMessage.content}
//                 </div>
//             </div>
//         );
//     };

//     // File icon component
//     const FileIcon = ({ type }) => {
//         const getColor = () => {
//             switch (type) {
//                 case 'pdf': return 'tw-text-red-500';
//                 case 'doc': case 'docx': return 'tw-text-blue-500';
//                 case 'xls': case 'xlsx': return 'tw-text-green-500';
//                 case 'jpg': case 'jpeg': case 'png': case 'gif': return 'tw-text-purple-500';
//                 default: return 'tw-text-gray-500';
//             }
//         };

//         return (
//             <div className={`tw-inline-flex tw-items-center ${getColor()}`}>
//                 <File className="tw-h-5 tw-w-5" />
//                 <span className="tw-ml-1 tw-text-xs tw-capitalize">{type}</span>
//             </div>
//         );
//     };

//     return (
//         <div className="tw-flex tw-flex-col tw-h-full tw-bg-white">
//             {/* Chat Header */}
//             <div className="tw-flex tw-items-center tw-justify-between tw-p-2 tw-border-b tw-border-gray-200">
//                 <h3 className="tw-text-lg tw-font-semibold tw-text-gray-900">Discussion</h3>
//                 <div className="tw-flex tw-items-center">
//                     <div className="tw-text-sm tw-text-gray-500 tw-mr-4">
//                         {messages.length} message{messages.length !== 1 ? 's' : ''}
//                     </div>
//                     {!canSendMessages && (
//                         <div className="tw-flex tw-items-center tw-text-sm tw-text-gray-500">
//                             <Lock className="tw-h-4 tw-w-4 tw-mr-1" />
//                             Read-only access
//                         </div>
//                     )}
//                 </div>
//             </div>

//             {/* Chat Messages Area */}
//             <div className="tw-h-full tw-overflow-y-auto tw-p-4">
//                 <div className="tw-space-y-4">
//                     {messages.map((message) => (
//                         <div
//                             key={message.message_id}
//                             ref={el => messageRefs.current[message.message_id] = el}
//                             className={`tw-flex tw-transition-all tw-duration-500 ${highlightedMessage === message.message_id ? 'tw-bg-yellow-100 tw-rounded-lg tw-p-2 tw--m-2' : ''
//                                 } ${message.sender_id === currentUser.id ? 'tw-justify-end' : 'tw-justify-start'}`}
//                         >
//                             {message.sender_id !== currentUser.id && (
//                                 <div className="tw-flex-shrink-0 tw-mr-3">
//                                     <div className={`tw-rounded-full tw-bg-gradient-to-r tw-from-blue-500 tw-to-purple-600 tw-flex tw-items-center tw-justify-center ${message.reply_to_message_id ? 'tw-w-8 tw-h-8' : 'tw-w-10 tw-h-10'
//                                         }`}>
//                                         <span className={`tw-text-white tw-font-bold ${message.reply_to_message_id ? 'tw-text-xs' : 'tw-text-sm'
//                                             }`}>
//                                             {getUserDetails(message.sender_id).initials}
//                                         </span>
//                                     </div>
//                                 </div>
//                             )}

//                             <div className={`tw-max-w-[80%] ${message.sender_id === currentUser.id ? 'tw-ml-3' : 'tw-mr-3'}`}>
//                                 <div className={`tw-rounded-lg ${message.reply_to_message_id ? 'tw-p-3' : 'tw-p-4'} ${message.sender_id === currentUser.id
//                                     ? 'tw-bg-blue-50 tw-border tw-border-blue-100'
//                                     : 'tw-bg-gray-50'
//                                     }`}>
//                                     {/* Show quoted message for replies */}
//                                     {message.reply_to_message_id && (
//                                         <QuotedMessage
//                                             messageId={message.reply_to_message_id}
//                                             onClick={() => scrollToMessage(message.reply_to_message_id)}
//                                         />
//                                     )}

//                                     <div className="tw-flex tw-justify-between tw-items-start tw-mb-2">
//                                         <div>
//                                             <span className={`tw-font-medium ${message.reply_to_message_id ? 'tw-text-xs' : 'tw-text-sm'}`}>
//                                                 {message.sender_id === currentUser.id ? 'You' : getUserDetails(message.sender_id).name}
//                                             </span>
//                                             <span className={`tw-text-gray-500 tw-ml-2 ${message.reply_to_message_id ? 'tw-text-xs' : 'tw-text-xs'}`}>
//                                                 {message.user_type}
//                                             </span>
//                                         </div>
//                                         <span className="tw-text-xs tw-text-gray-400">
//                                             {formatTime(message.timestamp)}
//                                         </span>
//                                     </div>

//                                     <p className={`${message.reply_to_message_id ? 'tw-text-sm' : 'tw-text-base'} tw-text-gray-800`}>
//                                         {message.content}
//                                     </p>

//                                     {/* File attachments */}
//                                     {message.attachments && message.attachments.length > 0 && (
//                                         <div className="tw-mt-3 tw-flex tw-flex-col tw-gap-2">
//                                             {message.attachments.map((file) => (
//                                                 <div key={file.id} className="tw-flex tw-items-center tw-p-2 tw-bg-white tw-border tw-border-gray-200 tw-rounded tw-text-sm">
//                                                     <FileIcon type={file.type} />
//                                                     <span className="tw-ml-2 tw-text-gray-700 tw-truncate tw-max-w-xs">
//                                                         {file.name}
//                                                     </span>
//                                                     <span className="tw-ml-2 tw-text-gray-500 tw-text-xs">
//                                                         ({file.size})
//                                                     </span>
//                                                     <span className="tw-ml-auto tw-text-xs tw-bg-gray-100 tw-px-1.5 tw-py-0.5 tw-rounded">
//                                                         {file.visibility === 'department'
//                                                             ? 'Department only'
//                                                             : `Custom (${file.departments.length} dept)`}
//                                                     </span>
//                                                 </div>
//                                             ))}
//                                         </div>
//                                     )}
//                                 </div>

//                                 {canSendMessages && (
//                                     <div className="tw-mt-1 tw-flex tw-justify-end">
//                                         <button
//                                             onClick={() => setReplyingTo(message.message_id)}
//                                             className="tw-text-xs tw-text-blue-600 hover:tw-text-blue-800 tw-flex tw-items-center tw-transition-colors"
//                                         >
//                                             <svg className={`tw-mr-1 ${message.reply_to_message_id ? 'tw-w-3 tw-h-3' : 'tw-w-4 tw-h-4'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"></path>
//                                             </svg>
//                                             Reply
//                                         </button>
//                                     </div>
//                                 )}
//                             </div>

//                             {message.sender_id === currentUser.id && (
//                                 <div className="tw-flex-shrink-0 tw-ml-3">
//                                     <div className={`tw-rounded-full tw-bg-gradient-to-r tw-from-green-500 tw-to-blue-600 tw-flex tw-items-center tw-justify-center ${message.reply_to_message_id ? 'tw-w-8 tw-h-8' : 'tw-w-10 tw-h-10'
//                                         }`}>
//                                         <span className={`tw-text-white tw-font-bold ${message.reply_to_message_id ? 'tw-text-xs' : 'tw-text-sm'
//                                             }`}>
//                                             {getUserDetails(currentUser.id).initials}
//                                         </span>
//                                     </div>
//                                 </div>
//                             )}
//                         </div>
//                     ))}
//                     <div ref={messagesEndRef} />
//                 </div>
//             </div>

//             {/* Message Input Area */}
//             {canSendMessages ? (
//                 <div className="tw-bg-white tw-border-t tw-border-gray-200 tw-p-4">
//                     {replyingTo && (
//                         <div className="tw-flex tw-justify-between tw-items-center tw-bg-blue-50 tw-rounded-lg tw-px-4 tw-py-2 tw-mb-3">
//                             <div className="tw-flex tw-items-center tw-flex-1">
//                                 <svg className="tw-w-4 tw-h-4 tw-mr-2 tw-text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"></path>
//                                 </svg>
//                                 <div className="tw-text-xs tw-text-blue-700 tw-font-medium tw-flex-1">
//                                     <div>Replying to <span className="tw-font-semibold">{getUserForReply()}</span></div>
//                                     <div className="tw-text-gray-600 tw-truncate tw-max-w-xs">
//                                         "{findMessageById(replyingTo)?.content || ''}"
//                                     </div>
//                                 </div>
//                             </div>
//                             <button
//                                 onClick={cancelReply}
//                                 className="tw-text-gray-500 hover:tw-text-gray-700 tw-text-sm tw-ml-2 tw-transition-colors"
//                             >
//                                 <X className="tw-w-4 tw-h-4" />
//                             </button>
//                         </div>
//                     )}

//                     {/* File attachment preview */}
//                     {commentAttachment && (
//                         <div className="tw-flex tw-flex-col tw-gap-3 tw-mb-3 tw-p-3 tw-bg-gray-50 tw-rounded-lg">
//                             <div className="tw-flex tw-items-center">
//                                 <File className="tw-h-5 tw-w-5 tw-text-gray-500" />
//                                 <span className="tw-ml-2 tw-text-sm tw-text-gray-700 tw-truncate tw-max-w-xs">
//                                     {commentAttachment.name}
//                                 </span>
//                                 <button
//                                     onClick={handleRemoveFile}
//                                     className="tw-ml-auto tw-text-gray-500 hover:tw-text-gray-700 tw-transition-colors"
//                                 >
//                                     <X className="tw-h-4 tw-w-4" />
//                                 </button>
//                             </div>

//                             {/* Visibility Selector */}
//                             <div>
//                                 <label className="tw-text-sm tw-font-medium tw-text-gray-700">
//                                     Visibility
//                                 </label>
//                                 <select
//                                     value={visibility}
//                                     onChange={(e) => setVisibility(e.target.value)}
//                                     className="tw-mt-1 tw-w-full tw-px-2 tw-py-1 tw-text-sm tw-border tw-border-gray-300 tw-rounded focus:tw-ring-2 focus:tw-ring-blue-500 focus:tw-border-transparent"
//                                 >
//                                     <option value="department">
//                                         Visible only for this department
//                                     </option>
//                                     <option value="custom">
//                                         Visible for selected departments
//                                     </option>
//                                 </select>
//                             </div>

//                             {/* Multi-department Selector */}
//                             {visibility === "custom" && (
//                                 <div className="tw-relative">
//                                     <label className="tw-text-sm tw-font-medium tw-text-gray-700">
//                                         Select Departments
//                                     </label>

//                                     <div
//                                         onClick={toggleDropdown}
//                                         className="tw-mt-1 tw-w-full tw-px-2 tw-py-1 tw-text-sm tw-border tw-border-gray-300 tw-rounded tw-cursor-pointer tw-flex tw-items-center tw-bg-white hover:tw-border-gray-400 tw-transition-colors"
//                                     >
//                                         <div className="tw-flex-grow">
//                                             {selectedDepartments.length > 0 ? (
//                                                 <div className="tw-flex tw-flex-wrap tw-gap-1">
//                                                     {selectedDepartments.map((id) => {
//                                                         const dept = departments.find((d) => d.id === id);
//                                                         return (
//                                                             <span
//                                                                 key={id}
//                                                                 className="tw-px-2 tw-py-0.5 tw-bg-blue-100 tw-text-blue-800 tw-text-xs tw-rounded"
//                                                             >
//                                                                 {dept?.name || `Dept ${id}`}
//                                                             </span>
//                                                         );
//                                                     })}
//                                                 </div>
//                                             ) : (
//                                                 <span className="tw-text-gray-400">
//                                                     Select departments...
//                                                 </span>
//                                             )}
//                                         </div>
//                                         <ChevronDown className={`tw-h-5 tw-w-5 tw-text-gray-400 tw-transform tw-transition-transform ${isDropdownOpen ? "tw-rotate-180" : ""}`} />
//                                     </div>

//                                     {/* Department Dropdown */}
//                                     {isDropdownOpen && (
//                                         <div className="tw-absolute tw-z-10 tw-mt-1 tw-w-full tw-max-h-60 tw-overflow-auto tw-bg-white tw-border tw-border-gray-300 tw-rounded-md tw-shadow-lg">
//                                             <div className="tw-p-2 tw-space-y-1">
//                                                 {departments.map((dept) => (
//                                                     <div
//                                                         key={dept.id}
//                                                         className="tw-flex tw-items-center tw-px-3 tw-py-2 hover:tw-bg-gray-100 tw-rounded tw-cursor-pointer tw-transition-colors"
//                                                         onClick={() => toggleDepartment(dept.id)}
//                                                     >
//                                                         <input
//                                                             type="checkbox"
//                                                             checked={selectedDepartments.includes(dept.id)}
//                                                             readOnly
//                                                             className="tw-h-4 tw-w-4 tw-text-blue-600 tw-border-gray-300 tw-rounded focus:tw-ring-blue-500"
//                                                         />
//                                                         <span className="tw-ml-2 tw-text-sm tw-text-gray-700">
//                                                             {dept.name}
//                                                         </span>
//                                                     </div>
//                                                 ))}
//                                             </div>
//                                         </div>
//                                     )}
//                                 </div>
//                             )}
//                         </div>
//                     )}

//                     <div className="tw-relative">
//                         {/* Comment Input */}
//                         <div className="tw-relative tw-flex tw-items-end tw-border tw-border-gray-300 tw-rounded-lg tw-focus-within:ring-2 tw-focus-within:ring-blue-500 tw-focus-within:border-transparent tw-transition-all">
//                             {/* Attach File Button */}
//                             <button
//                                 type="button"
//                                 onClick={() => fileInputRef.current.click()}
//                                 className="tw-flex tw-items-center tw-justify-center tw-p-3 tw-text-gray-500 hover:tw-text-gray-700 tw-transition-colors"
//                                 title="Attach File"
//                             >
//                                 <Upload className="tw-h-5 tw-w-5" />
//                             </button>
//                             <input
//                                 type="file"
//                                 ref={fileInputRef}
//                                 className="tw-hidden"
//                                 onChange={handleCommentFileChange}
//                             />

//                             {/* Textarea */}
//                             <textarea
//                                 ref={inputRef}
//                                 value={newMessage}
//                                 onChange={handleCommentChange}
//                                 onKeyDown={handleKeyDown}
//                                 placeholder={replyingTo
//                                     ? "Type your reply... (use # for departments, @ for employees, @@ for partners)"
//                                     : "Type a message... (use # for departments, @ for employees, @@ for partners)"}
//                                 className="tw-flex-1 tw-min-h-[60px] tw-max-h-[120px] tw-px-4 tw-py-3 tw-border-0 tw-focus:outline-none tw-resize-none tw-bg-transparent tw-placeholder-gray-500"
//                             />

//                             {/* Send Button */}
//                             <button
//                                 onClick={replyingTo ? () => addReply(replyingTo, newMessage) : sendMessage}
//                                 disabled={!newMessage.trim() && !commentAttachment}
//                                 className={`tw-flex tw-items-center tw-justify-center tw-p-3 tw-transition-all tw-duration-200 ${newMessage.trim() || commentAttachment
//                                     ? "tw-text-blue-600 hover:tw-text-blue-700 hover:tw-bg-blue-50"
//                                     : "tw-text-gray-400 tw-cursor-not-allowed"
//                                     }`}
//                                 title={replyingTo ? "Reply" : "Send"}
//                             >
//                                 <Send className="tw-h-5 tw-w-5" />
//                             </button>
//                         </div>

//                         {/* Suggestions Dropdown */}
//                         {showSuggestions && (
//                             <div className="tw-absolute tw-bottom-full tw-mb-1 tw-w-full tw-bg-white tw-border tw-border-gray-200 tw-rounded-lg tw-shadow-lg tw-z-10">
//                                 <ul className="tw-py-1 tw-max-h-48 tw-overflow-y-auto">
//                                     {suggestions.map((item, index) => (
//                                         <li
//                                             key={item.id}
//                                             className={`tw-px-4 tw-py-2 tw-cursor-pointer tw-transition-colors ${index === suggestionIndex
//                                                 ? "tw-bg-blue-100 tw-text-blue-800"
//                                                 : "hover:tw-bg-gray-100"
//                                                 }`}
//                                             onClick={() => selectSuggestion(index)}
//                                         >
//                                             <span className="tw-font-medium">
//                                                 {taggingType === 'partner' ? `@@${item.name}` : taggingType === 'employee' ? `@${item.name}` : `#${item.name}`}
//                                             </span>
//                                         </li>
//                                     ))}
//                                 </ul>
//                             </div>
//                         )}
//                     </div>
//                 </div>
//             ) : (
//                 <div className="tw-p-4 tw-bg-gray-50 tw-border-t tw-border-gray-200 tw-text-center">
//                     <div className="tw-flex tw-items-center tw-justify-center tw-text-gray-500">
//                         <Lock className="tw-h-4 tw-w-4 tw-mr-2" />
//                         <span>You have read-only access to this step</span>
//                     </div>
//                 </div>
//             )}
//         </div>
//     );
// };