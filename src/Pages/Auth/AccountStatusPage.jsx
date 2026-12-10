import React from 'react';
import { endSession } from '../../Services/session';

const AccountStatusPage = ({ status }) => {
    // Logout function
    const handleLogout = () => {
        void endSession();
    };

    // Professional status configuration with "tw-" prefix
    const statusConfig = {
        invited: {
            title: "Account Invitation Received",
            message: "You've been invited to join our platform. Complete your registration to access all features.",
            icon: "✉️",
            color: "tw-bg-blue-50 tw-text-blue-700",
            border: "tw-border-blue-200",
            actions: [
                { label: "Complete Registration", action: () => console.log("Navigate to registration") },
                { label: "Contact Support", action: () => console.log("Open support modal") }
            ]
        },
        submitted: {
            title: "Application Under Review",
            message: "Your account information has been submitted successfully and is currently being reviewed by our team.",
            icon: "⏳",
            color: "tw-bg-amber-50 tw-text-amber-700",
            border: "tw-border-amber-200",
            actions: [
                { label: "View Application", action: () => console.log("Open application view") }
            ]
        },
        blocked: {
            title: "Account Restricted",
            message: "Your account has been temporarily blocked due to security concerns or policy violations.",
            icon: "🚫",
            color: "tw-bg-red-50 tw-text-red-700",
            border: "tw-border-red-200",
            actions: [
                { label: "Appeal Restriction", action: () => console.log("Start appeal process") },
                { label: "Contact Security Team", action: () => console.log("Open security contact") }
            ]
        },
        locked: {
            title: "Account Temporarily Locked",
            message: "Your account has been locked due to multiple failed login attempts.",
            icon: "🔒",
            color: "tw-bg-orange-50 tw-text-orange-700",
            border: "tw-border-orange-200",
            actions: [
                { label: "Unlock Account", action: () => console.log("Initiate unlock process") },
                { label: "Reset Password", action: () => console.log("Navigate to password reset") }
            ]
        },
        deactivated: {
            title: "Account Deactivated",
            message: "This account has been permanently deactivated per user request or administrative action.",
            icon: "❌",
            color: "tw-bg-gray-100 tw-text-gray-700",
            border: "tw-border-gray-300",
            actions: [
                { label: "Reactivate Account", action: () => console.log("Start reactivation process") },
                { label: "Export Data", action: () => console.log("Initiate data export") }
            ]
        },
        error: {
            title: "Service Unavailable",
            message: "We're experiencing a temporary issue on our servers. Please try again later or contact support if the problem persists.",
            icon: "🚧",
            color: "tw-bg-red-50 tw-text-red-700",
            border: "tw-border-red-200",
            actions: [
                { label: "Retry", action: () => window.location.reload() },
                { label: "Contact Support", action: () => console.log("Open support modal") }
            ]
        }
    };

    // Get current status configuration
    const currentStatus = statusConfig[status] || statusConfig.deactivated;

    return (
        <div className="tw-max-w-2xl tw-mx-auto tw-mt-10 tw-p-8 tw-bg-white tw-rounded-xl tw-shadow-lg tw-border tw-border-gray-100">
            {/* Status header with Logout button */}
            <div className="tw-flex tw-items-start tw-justify-between">
                <div className="tw-flex tw-items-start">
                    <div className={`tw-flex tw-items-center tw-justify-center tw-w-14 tw-h-14 tw-rounded-lg ${currentStatus.color} ${currentStatus.border} tw-border`}>
                        <span className="tw-text-2xl">{currentStatus.icon}</span>
                    </div>
                    <div className="tw-ml-4">
                        <h1 className="tw-text-2xl tw-font-bold tw-text-gray-900">Account Status</h1>
                        <p className="tw-text-sm tw-text-gray-500">Current account standing and management</p>
                    </div>
                </div>

                {/* Logout Button */}
                <button
                    onClick={handleLogout}
                    className="tw-px-4 tw-py-2 tw-bg-red-600 tw-text-white tw-rounded-md tw-text-sm tw-font-medium hover:tw-bg-red-700 focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-offset-2 focus:tw-ring-red-500 tw-transition-colors"
                >
                    Logout
                </button>
            </div>

            {/* Status card - only matching status component */}
            <div className={`tw-mt-8 tw-p-6 tw-rounded-lg tw-border ${currentStatus.border} ${currentStatus.color} tw-bg-opacity-20`}>
                <div className="tw-flex tw-justify-between tw-items-start">
                    <div>
                        <h2 className="tw-text-xl tw-font-semibold">{currentStatus.title}</h2>
                        <p className="tw-mt-2 tw-text-gray-700">{currentStatus.message}</p>
                    </div>
                    <span className={`tw-px-3 tw-py-1 tw-rounded-full tw-text-xs tw-font-medium ${currentStatus.color}`}>
                        {status}
                    </span>
                </div>

                {/* Action buttons */}
                <div className="tw-mt-6 tw-flex tw-flex-wrap tw-gap-3">
                    {currentStatus.actions.map((action, index) => (
                        <button
                            key={index}
                            onClick={action.action}
                            className="tw-px-4 tw-py-2 tw-bg-white tw-border tw-border-gray-300 tw-rounded-md tw-text-sm tw-font-medium tw-text-gray-700 hover:tw-bg-gray-50 focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-offset-2 focus:tw-ring-blue-500"
                        >
                            {action.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Support footer */}
            <div className="tw-mt-8 tw-pt-6 tw-border-t tw-border-gray-200 tw-flex tw-justify-between tw-items-center">
                <p className="tw-text-sm tw-text-gray-500">
                    Need additional assistance? Contact our support team
                </p>
            </div>
        </div>
    );
};

export default AccountStatusPage;
