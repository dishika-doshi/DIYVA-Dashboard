import React, { useState } from 'react';
import { CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'react-toastify';
import OutsideClickHandler from '../../hooks/OutsideClickHandler';
import { useRecoilValue } from 'recoil';
import { userDetailsState } from '../../State/User';
import { AuthenticateState } from '../../State/Auth';

const PasswordStrength = ({ password }) => {
    const hasLowerCase = /[a-z]/.test(password);
    const hasUpperCase = /[A-Z]/.test(password);
    const hasNumberOrSymbol = /[\d\W_]/.test(password);
    const isLongEnough = password.length >= 8;

    const criteria = [
        { label: 'At least 8 characters long', met: isLongEnough },
        { label: 'One lowercase character', met: hasLowerCase },
        { label: 'One uppercase character', met: hasUpperCase },
        { label: 'One number, symbol, or whitespace character', met: hasNumberOrSymbol },
    ];

    return (
        <div className="tw-mt-4 tw-space-y-2">
            {criteria.map((item, index) => (
                <div key={index} className="tw-flex tw-items-center">
                    {item.met ? (
                        <CheckCircle className="tw-text-green-500 tw-mr-2" size={12} />
                    ) : (
                        <XCircle className="tw-text-gray-400 tw-mr-2" size={12} />
                    )}
                    <span className={`tw-text-sm ${item.met ? 'tw-text-green-500' : 'tw-text-gray-600'}`}>
                        {item.label}
                    </span>
                </div>
            ))}
        </div>
    );
};

const ChangePasswordModal = ({
    isOpen,
    onClose,
    userEmail,
    backendUrl,
}) => {
    const authData = useRecoilValue(AuthenticateState);
    const userDetails = useRecoilValue(userDetailsState);
    const hasPassword = userDetails["is_password_present"]
    const [passwordData, setPasswordData] = useState({
        oldPassword: '',
        newPassword: '',
        confirmPassword: '',
    });

    const [errors, setErrors] = useState({
        oldPassword: '',
        newPassword: '',
        confirmPassword: '',
    });

    const [showPasswords, setShowPasswords] = useState({
        oldPassword: false,
        newPassword: false,
        confirmPassword: false,
    });

    const [isSubmitting, setIsSubmitting] = useState(false);

    // Check if password meets all strength requirements
    const isPasswordStrong = (password) => {
        const hasLowerCase = /[a-z]/.test(password);
        const hasUpperCase = /[A-Z]/.test(password);
        const hasNumberOrSymbol = /[\d\W_]/.test(password);
        const isLongEnough = password.length >= 8;

        return hasLowerCase && hasUpperCase && hasNumberOrSymbol && isLongEnough;
    };

    // Validate individual field
    const validateField = (name, value) => {
        let error = '';

        switch (name) {
            case 'oldPassword':
                if (hasPassword && !value.trim()) {
                    error = 'Current password is required';
                }
                break;

            case 'newPassword':
                if (!value.trim()) {
                    error = 'New password is required';
                } else if (!isPasswordStrong(value)) {
                    error = 'Password does not meet strength requirements';
                } else if (hasPassword && value === passwordData.oldPassword) {
                    error = 'New password must be different from current password';
                }
                break;

            case 'confirmPassword':
                if (!value.trim()) {
                    error = 'Please confirm your new password';
                } else if (value !== passwordData.newPassword) {
                    error = 'Passwords do not match';
                }
                break;

            default:
                break;
        }

        return error;
    };

    // Handle input change
    const handlePasswordChange = (e) => {
        const { name, value } = e.target;

        setPasswordData(prev => ({
            ...prev,
            [name]: value
        }));

        // Clear error for this field when user starts typing
        if (errors[name]) {
            setErrors(prev => ({
                ...prev,
                [name]: ''
            }));
        }

        // Validate confirmPassword when newPassword changes
        if (name === 'newPassword' && passwordData.confirmPassword) {
            const confirmError = value !== passwordData.confirmPassword
                ? 'Passwords do not match'
                : '';
            setErrors(prev => ({
                ...prev,
                confirmPassword: confirmError
            }));
        }
    };

    // Handle field blur for real-time validation
    const handleBlur = (e) => {
        const { name, value } = e.target;
        const error = validateField(name, value);

        setErrors(prev => ({
            ...prev,
            [name]: error
        }));
    };

    // Toggle password visibility
    const togglePasswordVisibility = (field) => {
        setShowPasswords(prev => ({
            ...prev,
            [field]: !prev[field]
        }));
    };

    // Validate all fields before submission
    const validateAllFields = () => {
        const newErrors = {
            oldPassword: hasPassword ? validateField('oldPassword', passwordData.oldPassword) : '',
            newPassword: validateField('newPassword', passwordData.newPassword),
            confirmPassword: validateField('confirmPassword', passwordData.confirmPassword),
        };

        setErrors(newErrors);

        // Return true if no errors
        return !Object.values(newErrors).some(error => error !== '');
    };

    // Handle form submission for setting password (Google users)
    const handleSetPassword = async () => {
        // Validate all fields (skip old password validation)
        if (!validateAllFields()) {
            toast.error('Please fix all errors before submitting');
            return;
        }

        // Check password strength
        if (!isPasswordStrong(passwordData.newPassword)) {
            toast.error('Password does not meet strength requirements');
            return;
        }

        // Check if passwords match
        if (passwordData.newPassword !== passwordData.confirmPassword) {
            toast.error('Passwords do not match');
            return;
        }

        setIsSubmitting(true);

        try {
            // TODO: Replace with actual set password API when available
            // For now, using a dummy API call
            const response = await fetch(`${backendUrl}/auth/user/set-password`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${authData.token}`,
                },
                body: JSON.stringify({
                    user_id: userDetails["user_id"],
                    password: passwordData.newPassword,
                }),
            });

            const data = await response.json();

            if (response.ok) {
                toast.success('Password set successfully!');
                handleClose();
            } else {
                toast.error(data.message || 'Failed to set password');
            }
        } catch {
            // Simulate success for demo purposes since API doesn't exist yet
            toast.error('Failed to set password');
            // console.log('Dummy API call for setting password');
            // setTimeout(() => {
            //     toast.success('Password set successfully!');
            //     handleClose();
            //     setIsSubmitting(false);
            // }, 1000);
        } finally {
            setIsSubmitting(false);
        }
    };

    // Handle form submission for changing password
    const handleChangePassword = async () => {
        // Validate all fields
        if (!validateAllFields()) {
            toast.error('Please fix all errors before submitting');
            return;
        }

        // Check if old password is filled
        if (hasPassword && !passwordData.oldPassword.trim()) {
            toast.error('Please enter your current password');
            return;
        }

        // Check password strength
        if (!isPasswordStrong(passwordData.newPassword)) {
            toast.error('New password does not meet strength requirements');
            return;
        }

        // Check if passwords match
        if (passwordData.newPassword !== passwordData.confirmPassword) {
            toast.error('New passwords do not match');
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await fetch(`${backendUrl}/auth/user/password-change`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email: userEmail,
                    old_password: passwordData.oldPassword,
                    new_password: passwordData.newPassword,
                }),
            });

            const data = await response.json();

            if (response.ok) {
                toast.success('Password updated successfully!');
                handleClose();
            } else {
                toast.error(data.message || 'Failed to update password');
            }
        } catch (error) {
            console.error('Error updating password:', error);
            toast.error('Failed to update password');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Close modal and reset form
    const handleClose = () => {
        setPasswordData({
            oldPassword: '',
            newPassword: '',
            confirmPassword: '',
        });
        setErrors({
            oldPassword: '',
            newPassword: '',
            confirmPassword: '',
        });
        setShowPasswords({
            oldPassword: false,
            newPassword: false,
            confirmPassword: false,
        });
        onClose();
    };

    // Determine modal title and submit handler based on hasPassword
    const modalTitle = hasPassword ? 'Change Password' : 'Set Password';
    const submitHandler = hasPassword ? handleChangePassword : handleSetPassword;
    const submitButtonText = hasPassword ? 'Update Password' : 'Set Password';

    if (!isOpen) return null;

    return (
        <div className="tw-fixed tw-inset-0 tw-bg-black tw-bg-opacity-50 tw-flex tw-items-center tw-justify-center tw-z-999 tw-p-4">
            <OutsideClickHandler onOutsideClick={handleClose}>
                <div className="tw-bg-white tw-rounded-lg tw-shadow-xl tw-w-full tw-max-w-md tw-max-h-[90vh] tw-overflow-y-auto">
                    {/* Header */}
                    <div className="tw-flex tw-justify-between tw-items-center tw-border-b tw-p-4 tw-sticky tw-top-0 tw-bg-white tw-z-10">
                        <h3 className="tw-text-lg tw-font-semibold">{modalTitle}</h3>
                        <button
                            onClick={handleClose}
                            className="tw-text-gray-400 hover:tw-text-gray-500 tw-transition"
                            disabled={isSubmitting}
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="tw-h-6 tw-w-6"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M6 18L18 6M6 6l12 12"
                                />
                            </svg>
                        </button>
                    </div>

                    {/* Body */}
                    <div className="tw-p-6">
                        <div className="tw-space-y-4">
                            {/* Current Password - Only show if user has password */}
                            {hasPassword && (
                                <div>
                                    <label className="tw-block tw-text-sm tw-font-medium tw-text-gray-700 tw-mb-1">
                                        Current Password <span className="tw-text-red-500">*</span>
                                    </label>
                                    <div className="tw-relative">
                                        <input
                                            type={showPasswords.oldPassword ? 'text' : 'password'}
                                            name="oldPassword"
                                            value={passwordData.oldPassword}
                                            onChange={handlePasswordChange}
                                            onBlur={handleBlur}
                                            className={`tw-block tw-w-full tw-border tw-rounded-md tw-shadow-sm tw-py-2 tw-px-3 tw-pr-10 focus:tw-outline-none focus:tw-ring-2 ${errors.oldPassword
                                                ? 'tw-border-red-500 focus:tw-ring-red-500 focus:tw-border-red-500'
                                                : 'tw-border-gray-300 focus:tw-ring-blue-500 focus:tw-border-blue-500'
                                                }`}
                                            placeholder="Enter current password"
                                            disabled={isSubmitting}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => togglePasswordVisibility('oldPassword')}
                                            className="tw-absolute tw-inset-y-0 tw-right-0 tw-pr-3 tw-flex tw-items-center"
                                            disabled={isSubmitting}
                                        >
                                            {showPasswords.oldPassword ? (
                                                <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                                    <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                                                    <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                                                </svg>
                                            ) : (
                                                <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                                    <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                                                    <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                                                </svg>
                                            )}
                                        </button>
                                    </div>
                                    {errors.oldPassword && (
                                        <p className="tw-text-red-500 tw-text-xs tw-mt-1">{errors.oldPassword}</p>
                                    )}
                                </div>
                            )}

                            {/* New Password */}
                            <div>
                                <label className="tw-block tw-text-sm tw-font-medium tw-text-gray-700 tw-mb-1">
                                    New Password <span className="tw-text-red-500">*</span>
                                </label>
                                <div className="tw-relative">
                                    <input
                                        type={showPasswords.newPassword ? 'text' : 'password'}
                                        name="newPassword"
                                        value={passwordData.newPassword}
                                        onChange={handlePasswordChange}
                                        onBlur={handleBlur}
                                        className={`tw-block tw-w-full tw-border tw-rounded-md tw-shadow-sm tw-py-2 tw-px-3 tw-pr-10 focus:tw-outline-none focus:tw-ring-2 ${errors.newPassword
                                            ? 'tw-border-red-500 focus:tw-ring-red-500 focus:tw-border-red-500'
                                            : 'tw-border-gray-300 focus:tw-ring-blue-500 focus:tw-border-blue-500'
                                            }`}
                                        placeholder={hasPassword ? "Enter new password" : "Set your password"}
                                        disabled={isSubmitting}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => togglePasswordVisibility('newPassword')}
                                        className="tw-absolute tw-inset-y-0 tw-right-0 tw-pr-3 tw-flex tw-items-center"
                                        disabled={isSubmitting}
                                    >
                                        {showPasswords.newPassword ? (
                                            <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                                <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                                                <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                                            </svg>
                                        ) : (
                                            <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                                                <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                                            </svg>
                                        )}
                                    </button>
                                </div>
                                {errors.newPassword && (
                                    <p className="tw-text-red-500 tw-text-xs tw-mt-1">{errors.newPassword}</p>
                                )}
                                {passwordData.newPassword && <PasswordStrength password={passwordData.newPassword} />}
                            </div>

                            {/* Confirm New Password */}
                            <div>
                                <label className="tw-block tw-text-sm tw-font-medium tw-text-gray-700 tw-mb-1">
                                    Confirm New Password <span className="tw-text-red-500">*</span>
                                </label>
                                <div className="tw-relative">
                                    <input
                                        type={showPasswords.confirmPassword ? 'text' : 'password'}
                                        name="confirmPassword"
                                        value={passwordData.confirmPassword}
                                        onChange={handlePasswordChange}
                                        onBlur={handleBlur}
                                        className={`tw-block tw-w-full tw-border tw-rounded-md tw-shadow-sm tw-py-2 tw-px-3 tw-pr-10 focus:tw-outline-none focus:tw-ring-2 ${errors.confirmPassword
                                            ? 'tw-border-red-500 focus:tw-ring-red-500 focus:tw-border-red-500'
                                            : 'tw-border-gray-300 focus:tw-ring-blue-500 focus:tw-border-blue-500'
                                            }`}
                                        placeholder="Confirm new password"
                                        disabled={isSubmitting}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => togglePasswordVisibility('confirmPassword')}
                                        className="tw-absolute tw-inset-y-0 tw-right-0 tw-pr-3 tw-flex tw-items-center"
                                        disabled={isSubmitting}
                                    >
                                        {showPasswords.confirmPassword ? (
                                            <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                                <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                                                <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                                            </svg>
                                        ) : (
                                            <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                                                <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                                            </svg>
                                        )}
                                    </button>
                                </div>
                                {errors.confirmPassword && (
                                    <p className="tw-text-red-500 tw-text-xs tw-mt-1">{errors.confirmPassword}</p>
                                )}
                                {passwordData.confirmPassword &&
                                    passwordData.newPassword === passwordData.confirmPassword &&
                                    !errors.confirmPassword && (
                                        <div className="tw-flex tw-items-center tw-mt-1">
                                            <CheckCircle className="tw-text-green-500 tw-mr-1" size={14} />
                                            <span className="tw-text-green-500 tw-text-xs">Passwords match</span>
                                        </div>
                                    )}
                            </div>
                        </div>

                        {/* Info message for Google users */}
                        {!hasPassword && (
                            <div className="tw-mt-4 tw-p-3 tw-bg-blue-50 tw-border tw-border-blue-200 tw-rounded-md">
                                <p className="tw-text-sm tw-text-blue-700">
                                    You signed up using Google. Please set a password to enable password-based login.
                                </p>
                            </div>
                        )}

                        {/* Submit Button */}
                        <div className="tw-mt-6">
                            <button
                                onClick={submitHandler}
                                disabled={isSubmitting}
                                className="tw-w-full tw-py-2 tw-px-4 tw-bg-blue-600 hover:tw-bg-blue-700 tw-text-white tw-rounded-lg tw-transition tw-font-medium disabled:tw-opacity-50 disabled:tw-cursor-not-allowed"
                            >
                                {isSubmitting ? (
                                    <span className="tw-flex tw-items-center tw-justify-center">
                                        <svg className="tw-animate-spin tw-h-5 tw-w-5 tw-mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="tw-opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="tw-opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        {hasPassword ? 'Updating...' : 'Setting...'}
                                    </span>
                                ) : (
                                    submitButtonText
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </OutsideClickHandler>
        </div>
    );
};

export default ChangePasswordModal;


// import React, { useState } from 'react';
// import { CheckCircle, XCircle } from 'lucide-react';
// import { toast } from 'react-toastify';
// import OutsideClickHandler from '../../hooks/OutsideClickHandler';

// const PasswordStrength = ({ password }) => {
//     const hasLowerCase = /[a-z]/.test(password);
//     const hasUpperCase = /[A-Z]/.test(password);
//     const hasNumberOrSymbol = /[\d\W_]/.test(password);
//     const isLongEnough = password.length >= 8;

//     const criteria = [
//         { label: 'At least 8 characters long', met: isLongEnough },
//         { label: 'One lowercase character', met: hasLowerCase },
//         { label: 'One uppercase character', met: hasUpperCase },
//         { label: 'One number, symbol, or whitespace character', met: hasNumberOrSymbol },
//     ];

//     return (
//         <div className="tw-mt-4 tw-space-y-2">
//             {criteria.map((item, index) => (
//                 <div key={index} className="tw-flex tw-items-center">
//                     {item.met ? (
//                         <CheckCircle className="tw-text-green-500 tw-mr-2" size={12} />
//                     ) : (
//                         <XCircle className="tw-text-gray-400 tw-mr-2" size={12} />
//                     )}
//                     <span className={`tw-text-sm ${item.met ? 'tw-text-green-500' : 'tw-text-gray-600'}`}>
//                         {item.label}
//                     </span>
//                 </div>
//             ))}
//         </div>
//     );
// };

// const ChangePasswordModal = ({
//     isOpen,
//     onClose,
//     userEmail,
//     backendUrl
// }) => {
//     const [passwordData, setPasswordData] = useState({
//         oldPassword: '',
//         newPassword: '',
//         confirmPassword: '',
//     });

//     const [errors, setErrors] = useState({
//         oldPassword: '',
//         newPassword: '',
//         confirmPassword: '',
//     });

//     const [showPasswords, setShowPasswords] = useState({
//         oldPassword: false,
//         newPassword: false,
//         confirmPassword: false,
//     });

//     const [isSubmitting, setIsSubmitting] = useState(false);

//     // Check if password meets all strength requirements
//     const isPasswordStrong = (password) => {
//         const hasLowerCase = /[a-z]/.test(password);
//         const hasUpperCase = /[A-Z]/.test(password);
//         const hasNumberOrSymbol = /[\d\W_]/.test(password);
//         const isLongEnough = password.length >= 8;

//         return hasLowerCase && hasUpperCase && hasNumberOrSymbol && isLongEnough;
//     };

//     // Validate individual field
//     const validateField = (name, value) => {
//         let error = '';

//         switch (name) {
//             case 'oldPassword':
//                 if (!value.trim()) {
//                     error = 'Current password is required';
//                 }
//                 break;

//             case 'newPassword':
//                 if (!value.trim()) {
//                     error = 'New password is required';
//                 } else if (!isPasswordStrong(value)) {
//                     error = 'Password does not meet strength requirements';
//                 } else if (value === passwordData.oldPassword) {
//                     error = 'New password must be different from current password';
//                 }
//                 break;

//             case 'confirmPassword':
//                 if (!value.trim()) {
//                     error = 'Please confirm your new password';
//                 } else if (value !== passwordData.newPassword) {
//                     error = 'Passwords do not match';
//                 }
//                 break;

//             default:
//                 break;
//         }

//         return error;
//     };

//     // Handle input change
//     const handlePasswordChange = (e) => {
//         const { name, value } = e.target;

//         setPasswordData(prev => ({
//             ...prev,
//             [name]: value
//         }));

//         // Clear error for this field when user starts typing
//         if (errors[name]) {
//             setErrors(prev => ({
//                 ...prev,
//                 [name]: ''
//             }));
//         }

//         // Validate confirmPassword when newPassword changes
//         if (name === 'newPassword' && passwordData.confirmPassword) {
//             const confirmError = value !== passwordData.confirmPassword
//                 ? 'Passwords do not match'
//                 : '';
//             setErrors(prev => ({
//                 ...prev,
//                 confirmPassword: confirmError
//             }));
//         }
//     };

//     // Handle field blur for real-time validation
//     const handleBlur = (e) => {
//         const { name, value } = e.target;
//         const error = validateField(name, value);

//         setErrors(prev => ({
//             ...prev,
//             [name]: error
//         }));
//     };

//     // Toggle password visibility
//     const togglePasswordVisibility = (field) => {
//         setShowPasswords(prev => ({
//             ...prev,
//             [field]: !prev[field]
//         }));
//     };

//     // Validate all fields before submission
//     const validateAllFields = () => {
//         const newErrors = {
//             oldPassword: validateField('oldPassword', passwordData.oldPassword),
//             newPassword: validateField('newPassword', passwordData.newPassword),
//             confirmPassword: validateField('confirmPassword', passwordData.confirmPassword),
//         };

//         setErrors(newErrors);

//         // Return true if no errors
//         return !Object.values(newErrors).some(error => error !== '');
//     };

//     // Handle form submission
//     const handleUpdatePassword = async () => {
//         // Step 1: Validate all fields
//         if (!validateAllFields()) {
//             // toast.error('Please fix all errors before submitting');
//             toast.error('Validation are not matched');
//             return;
//         }

//         // Step 2: Check if old password is filled
//         if (!passwordData.oldPassword.trim()) {
//             toast.error('Please enter your current password');
//             return;
//         }

//         // Step 3: Check password strength
//         if (!isPasswordStrong(passwordData.newPassword)) {
//             toast.error('New password does not meet strength requirements');
//             return;
//         }

//         // Step 4: Check if passwords match
//         if (passwordData.newPassword !== passwordData.confirmPassword) {
//             toast.error('New passwords do not match');
//             return;
//         }

//         setIsSubmitting(true);

//         try {
//             const response = await fetch(`${backendUrl}/auth/user/password-change`, {
//                 method: 'POST',
//                 headers: {
//                     'Content-Type': 'application/json',
//                 },
//                 body: JSON.stringify({
//                     email: userEmail,
//                     old_password: passwordData.oldPassword,
//                     new_password: passwordData.newPassword,
//                 }),
//             });

//             const data = await response.json();

//             if (response.ok) {
//                 toast.success('Password updated successfully!');
//                 handleClose();
//             } else {
//                 toast.error(data.message || 'Failed to update password');
//             }
//         } catch (error) {
//             toast.error('An error occurred. Please try again.');
//             console.error('Error updating password:', error);
//         } finally {
//             setIsSubmitting(false);
//         }
//     };

//     // Close modal and reset form
//     const handleClose = () => {
//         setPasswordData({
//             oldPassword: '',
//             newPassword: '',
//             confirmPassword: '',
//         });
//         setErrors({
//             oldPassword: '',
//             newPassword: '',
//             confirmPassword: '',
//         });
//         setShowPasswords({
//             oldPassword: false,
//             newPassword: false,
//             confirmPassword: false,
//         });
//         onClose();
//     };

//     if (!isOpen) return null;

//     return (
//         <div className="tw-fixed tw-inset-0 tw-bg-black tw-bg-opacity-50 tw-flex tw-items-center tw-justify-center tw-z-50 tw-p-4">
//             <OutsideClickHandler onOutsideClick={handleClose}>
//                 <div className="tw-bg-white tw-rounded-lg tw-shadow-xl tw-w-full tw-max-w-md tw-max-h-[90vh] tw-overflow-y-auto">
//                     {/* Header */}
//                     <div className="tw-flex tw-justify-between tw-items-center tw-border-b tw-p-4 tw-sticky tw-top-0 tw-bg-white tw-z-10">
//                         <h3 className="tw-text-lg tw-font-semibold">Change Password</h3>
//                         <button
//                             onClick={handleClose}
//                             className="tw-text-gray-400 hover:tw-text-gray-500 tw-transition"
//                             disabled={isSubmitting}
//                         >
//                             <svg
//                                 xmlns="http://www.w3.org/2000/svg"
//                                 className="tw-h-6 tw-w-6"
//                                 fill="none"
//                                 viewBox="0 0 24 24"
//                                 stroke="currentColor"
//                             >
//                                 <path
//                                     strokeLinecap="round"
//                                     strokeLinejoin="round"
//                                     strokeWidth={2}
//                                     d="M6 18L18 6M6 6l12 12"
//                                 />
//                             </svg>
//                         </button>
//                     </div>

//                     {/* Body */}
//                     <div className="tw-p-6">
//                         <div className="tw-space-y-4">
//                             {/* Current Password */}
//                             <div>
//                                 <label className="tw-block tw-text-sm tw-font-medium tw-text-gray-700 tw-mb-1">
//                                     Current Password <span className="tw-text-red-500">*</span>
//                                 </label>
//                                 <div className="tw-relative">
//                                     <input
//                                         type={showPasswords.oldPassword ? 'text' : 'password'}
//                                         name="oldPassword"
//                                         value={passwordData.oldPassword}
//                                         onChange={handlePasswordChange}
//                                         onBlur={handleBlur}
//                                         className={`tw-block tw-w-full tw-border tw-rounded-md tw-shadow-sm tw-py-2 tw-px-3 tw-pr-10 focus:tw-outline-none focus:tw-ring-2 ${errors.oldPassword
//                                             ? 'tw-border-red-500 focus:tw-ring-red-500 focus:tw-border-red-500'
//                                             : 'tw-border-gray-300 focus:tw-ring-blue-500 focus:tw-border-blue-500'
//                                             }`}
//                                         placeholder="Enter current password"
//                                         disabled={isSubmitting}
//                                     />
//                                     <button
//                                         type="button"
//                                         onClick={() => togglePasswordVisibility('oldPassword')}
//                                         className="tw-absolute tw-inset-y-0 tw-right-0 tw-pr-3 tw-flex tw-items-center"
//                                         disabled={isSubmitting}
//                                     >
//                                         {showPasswords.oldPassword ? (
//                                             <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
//                                                 <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
//                                                 <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
//                                             </svg>
//                                         ) : (
//                                             <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
//                                                 <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
//                                                 <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
//                                             </svg>
//                                         )}
//                                     </button>
//                                 </div>
//                                 {errors.oldPassword && (
//                                     <p className="tw-text-red-500 tw-text-xs tw-mt-1">{errors.oldPassword}</p>
//                                 )}
//                             </div>

//                             {/* New Password */}
//                             <div>
//                                 <label className="tw-block tw-text-sm tw-font-medium tw-text-gray-700 tw-mb-1">
//                                     New Password <span className="tw-text-red-500">*</span>
//                                 </label>
//                                 <div className="tw-relative">
//                                     <input
//                                         type={showPasswords.newPassword ? 'text' : 'password'}
//                                         name="newPassword"
//                                         value={passwordData.newPassword}
//                                         onChange={handlePasswordChange}
//                                         onBlur={handleBlur}
//                                         className={`tw-block tw-w-full tw-border tw-rounded-md tw-shadow-sm tw-py-2 tw-px-3 tw-pr-10 focus:tw-outline-none focus:tw-ring-2 ${errors.newPassword
//                                             ? 'tw-border-red-500 focus:tw-ring-red-500 focus:tw-border-red-500'
//                                             : 'tw-border-gray-300 focus:tw-ring-blue-500 focus:tw-border-blue-500'
//                                             }`}
//                                         placeholder="Enter new password"
//                                         disabled={isSubmitting}
//                                     />
//                                     <button
//                                         type="button"
//                                         onClick={() => togglePasswordVisibility('newPassword')}
//                                         className="tw-absolute tw-inset-y-0 tw-right-0 tw-pr-3 tw-flex tw-items-center"
//                                         disabled={isSubmitting}
//                                     >
//                                         {showPasswords.newPassword ? (
//                                             <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
//                                                 <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
//                                                 <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
//                                             </svg>
//                                         ) : (
//                                             <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
//                                                 <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
//                                                 <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
//                                             </svg>
//                                         )}
//                                     </button>
//                                 </div>
//                                 {errors.newPassword && (
//                                     <p className="tw-text-red-500 tw-text-xs tw-mt-1">{errors.newPassword}</p>
//                                 )}
//                                 {passwordData.newPassword && <PasswordStrength password={passwordData.newPassword} />}
//                             </div>

//                             {/* Confirm New Password */}
//                             <div>
//                                 <label className="tw-block tw-text-sm tw-font-medium tw-text-gray-700 tw-mb-1">
//                                     Confirm New Password <span className="tw-text-red-500">*</span>
//                                 </label>
//                                 <div className="tw-relative">
//                                     <input
//                                         type={showPasswords.confirmPassword ? 'text' : 'password'}
//                                         name="confirmPassword"
//                                         value={passwordData.confirmPassword}
//                                         onChange={handlePasswordChange}
//                                         onBlur={handleBlur}
//                                         className={`tw-block tw-w-full tw-border tw-rounded-md tw-shadow-sm tw-py-2 tw-px-3 tw-pr-10 focus:tw-outline-none focus:tw-ring-2 ${errors.confirmPassword
//                                             ? 'tw-border-red-500 focus:tw-ring-red-500 focus:tw-border-red-500'
//                                             : 'tw-border-gray-300 focus:tw-ring-blue-500 focus:tw-border-blue-500'
//                                             }`}
//                                         placeholder="Confirm new password"
//                                         disabled={isSubmitting}
//                                     />
//                                     <button
//                                         type="button"
//                                         onClick={() => togglePasswordVisibility('confirmPassword')}
//                                         className="tw-absolute tw-inset-y-0 tw-right-0 tw-pr-3 tw-flex tw-items-center"
//                                         disabled={isSubmitting}
//                                     >
//                                         {showPasswords.confirmPassword ? (
//                                             <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
//                                                 <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
//                                                 <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
//                                             </svg>
//                                         ) : (
//                                             <svg xmlns="http://www.w3.org/2000/svg" className="tw-h-5 tw-w-5 tw-text-gray-400" viewBox="0 0 20 20" fill="currentColor">
//                                                 <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
//                                                 <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
//                                             </svg>
//                                         )}
//                                     </button>
//                                 </div>
//                                 {errors.confirmPassword && (
//                                     <p className="tw-text-red-500 tw-text-xs tw-mt-1">{errors.confirmPassword}</p>
//                                 )}
//                                 {passwordData.confirmPassword &&
//                                     passwordData.newPassword === passwordData.confirmPassword &&
//                                     !errors.confirmPassword && (
//                                         <div className="tw-flex tw-items-center tw-mt-1">
//                                             <CheckCircle className="tw-text-green-500 tw-mr-1" size={14} />
//                                             <span className="tw-text-green-500 tw-text-xs">Passwords match</span>
//                                         </div>
//                                     )}
//                             </div>
//                         </div>

//                         {/* Submit Button */}
//                         <div className="tw-mt-6">
//                             <button
//                                 onClick={handleUpdatePassword}
//                                 disabled={isSubmitting}
//                                 className="tw-w-full tw-py-2 tw-px-4 tw-bg-blue-600 hover:tw-bg-blue-700 tw-text-white tw-rounded-lg tw-transition tw-font-medium disabled:tw-opacity-50 disabled:tw-cursor-not-allowed"
//                             >
//                                 {isSubmitting ? (
//                                     <span className="tw-flex tw-items-center tw-justify-center">
//                                         <svg className="tw-animate-spin tw-h-5 tw-w-5 tw-mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
//                                             <circle className="tw-opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
//                                             <path className="tw-opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
//                                         </svg>
//                                         Updating...
//                                     </span>
//                                 ) : (
//                                     'Update Password'
//                                 )}
//                             </button>
//                         </div>
//                     </div>
//                 </div>
//             </OutsideClickHandler>
//         </div>
//     );
// };

// export default ChangePasswordModal;
