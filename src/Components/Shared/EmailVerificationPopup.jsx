import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const EmailVerificationPopup = ({ onClose, userDetails, profilePath = "/profile" }) => {
    const [isShowing, setIsShowing] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        const timer = setTimeout(() => {
            setIsShowing(true);
        }, 100);
        return () => clearTimeout(timer);
    }, []);

    const handleClose = () => {
        setIsShowing(false);
        setTimeout(onClose, 300);
    };

    const handleVerifyNow = () => {
        // ✅ close popup
        setIsShowing(false);

        // ✅ redirect without reload
        setTimeout(() => {
            onClose();
            navigate(profilePath);
        }, 300);
    };

    const getMessage = () => {
        if (!userDetails || !userDetails.created_at) {
            return "Please verify your email to continue using all features.";
        }

        const createdAt = new Date(userDetails.created_at);
        const thirtyDays = 30 * 24 * 60 * 60 * 1000;
        const thirtyDaysAfterCreation = new Date(createdAt.getTime() + thirtyDays);
        const now = new Date();

        if (now > thirtyDaysAfterCreation) {
            return "Your email is not verified yet. Some features may be limited. Please verify your email.";
        } else {
            const remainingTime = thirtyDaysAfterCreation.getTime() - now.getTime();
            const remainingDays = Math.ceil(remainingTime / (1000 * 60 * 60 * 24));
            return `Please verify your email within ${remainingDays} days.`;
        }
    };

    return (
        <div
            className={`tw-fixed tw-top-16 tw-right-4 tw-z-50 tw-transition-transform tw-duration-500 tw-ease-in-out ${isShowing ? 'tw-translate-x-0' : 'tw-translate-x-full'
                }`}
        >
            <div className="tw-relative tw-bg-yellow-100 tw-border-l-4 tw-border-yellow-500 tw-text-yellow-700 tw-p-4 tw-rounded-lg tw-shadow-lg" role="alert">
                <p className="tw-font-bold">Verify Your Email</p>
                <p className="tw-mt-1">{getMessage()}</p>

                {/* ✅ Buttons */}
                <div className="tw-mt-3 tw-flex tw-gap-2">
                    <button
                        onClick={handleVerifyNow}
                        className="tw-bg-yellow-600 tw-text-white tw-px-3 tw-py-1 tw-rounded hover:tw-bg-yellow-700 tw-text-sm"
                    >
                        Verify Now
                    </button>

                    <button
                        onClick={handleClose}
                        className="tw-bg-transparent tw-border tw-border-yellow-600 tw-text-yellow-700 tw-px-3 tw-py-1 tw-rounded hover:tw-bg-yellow-200 tw-text-sm"
                    >
                        Later
                    </button>
                </div>

                {/* ❌ Close icon */}
                <button
                    onClick={handleClose}
                    className="tw-absolute tw-top-1 tw-right-1"
                >
                    <svg className="tw-h-5 tw-w-5 tw-text-yellow-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>
        </div>
    );
};

export default EmailVerificationPopup;
