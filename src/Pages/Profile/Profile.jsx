import React, { useCallback, useState, useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
    Briefcase,
    Building2,
    Camera,
    ChevronDown,
    Clock,
    KeyRound,
    Loader2,
    Mail,
    Palette,
    Pencil,
    Phone,
    Save,
    Send,
    ShieldAlert,
    ShieldCheck,
    UserRound,
    X,
} from "lucide-react";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { toast } from "react-toastify";
import {
    userAccountState,
    userDetailsState,
    userRoleState,
} from "../../State/User";
import { account_type, backendUrl, countryCodes } from "../../Utils/constant";
import { AuthenticateState } from "../../State/Auth";
import ChangePasswordModal from "./ChangePasswordModal";
import { updateDisplayName } from "../../Services/authApi";
import { withAccessToken } from "../../Services/authSession";
import ThemeSelector from "../../Components/Shared/ThemeSelector";
import { Aurora, DrawCheck, SpotCard, Tilt } from "../../Components/Shared/PremiumUI";
import OutsideClickHandler from "../../hooks/OutsideClickHandler";
import { getDepartments } from "../../Services/departmentsApi";

const Profile = () => {
    const authState = useRecoilValue(AuthenticateState);
    const userRole = useRecoilValue(userRoleState);
    const userDetails = useRecoilValue(userDetailsState);
    const setUserDetails = useSetRecoilState(userDetailsState);
    const authData = useRecoilValue(AuthenticateState);
    const userAccount = useRecoilValue(userAccountState);
    const [departments, setDepartments] = useState([])

    // New state variables for email verification
    const [emailCountdown, setEmailCountdown] = useState(0);
    const [emailResendStatus, setEmailResendStatus] = useState(null); // null, 'sent', 'error'
    const [showEmailSentMessage, setShowEmailSentMessage] = useState(false);

    // Format phone numbers from backend data
    const formatPhoneNumbers = useCallback(() => {
        if (!userDetails?.phone_numbers?.length) return [];
        return userDetails.phone_numbers.map((phone) => ({
            ...phone,
            formatted: `${phone.phone_number_extension}${phone.phone_number}`,
        }));
    }, [userDetails]);

    // User profile data
    const [user, setUser] = useState({
        firstName: userDetails?.first_name,
        lastName: userDetails?.last_name,
        email: userDetails?.email,
        phones: formatPhoneNumbers(),
        departments: userDetails?.departments || [],
        role: userDetails?.role,
        accessLevel: userRole,
        profilePhoto: userDetails?.profile_url || "https://cdn.vectorstock.com/i/1000v/23/81/profile-icon-grey-placeholder-vector-18942381.jpg",
    });

    // Edit states
    const [isEditing, setIsEditing] = useState(false);
    const [editedUser, setEditedUser] = useState({ ...user });
    const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] =
        useState(false);

    const [isUploading, setIsUploading] = useState(false);
    const [errors, setErrors] = useState({});

    const validate = useCallback(() => {
        const newErrors = {};
        if (!editedUser.firstName) {
            newErrors.firstName = "First name is required.";
        }
        if (!editedUser.lastName) {
            newErrors.lastName = "Last name is required.";
        }
        if (editedUser.phones && editedUser.phones.length > 0) {
            const phone = editedUser.phones[0].phone_number;
            if (!/^\d{10}$/.test(phone)) {
                newErrors.phone = "Phone number must be 10 digits and accept only number.";
            }
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    }, [editedUser]);


    // Verification states
    const [verificationModal, setVerificationModal] = useState(null);
    const [emailStatus, setEmailStatus] = useState(
        userDetails?.account_status === "verified" ? "verified" : "pending"
    );
    // console.log(emailStatus, userDetails)
    const [otp, setOtp] = useState("");
    const [otpStatus, setOtpStatus] = useState({});
    const [countdown, setCountdown] = useState(0);
    const [currentPhoneIndex, setCurrentPhoneIndex] = useState(0);

    useEffect(() => {
        if (authState.token) {
            fetchDepartments("active")
        }
    }, [authState.token])

    const fetchDepartments = async (status) => {
        // setLoading(true);
        try {
            const response = await getDepartments(status);
            const data = response.data || response;
            setDepartments(data);
            // initialOrder.current = data.map(d => d.department_id);
        } catch (e) {
            // setError('Unable to load departments');
            console.error(e);
        } finally {
            // setLoading(false);
        }
    };


    const handleProfilePhotoChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsUploading(true);
        const formData = new FormData();
        formData.append("image_file", file);

        try {
            const response = await fetch(`${backendUrl}/users/update-user-profile/${userDetails?.user_id}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${authData.token}`,
                },
                body: formData,
            });

            const data = await response.json();
            if (!response.ok) {
                toast.warn(data?.message);
                setIsUploading(false);
                return;
                // throw new Error('Failed to upload profile photo.');
            }

            setUser(prev => ({ ...prev, profilePhoto: data?.data?.profile_image_url }));
            setUserDetails(prev => ({ ...prev, profile_url: data?.data?.profile_image_url }));
            toast.success('Profile photo updated successfully!');
        } catch (error) {
            toast.error('Failed to upload profile photo.');
            console.error('Error uploading profile photo:', error);
        } finally {
            setIsUploading(false);
        }
    };
    // useEffect(() => {
    //     if (userDetails && userDetails?.account_status === 'verified') {
    //         console.log(userDetails.account_status)
    //         setVerificationModal(null)
    //         setEmailStatus('verified')
    //         setCountdown(0)
    //     } else {
    //         setEmailStatus('pending')
    //     }
    // }, [userDetails])

    // Countdown timer for email resend
    useEffect(() => {
        if (emailCountdown <= 0) return;
        const timer = setTimeout(() => setEmailCountdown((c) => c - 1), 1000);
        return () => clearTimeout(timer);
    }, [emailCountdown]);

    // Update emailResendStatus when modal opens
    useEffect(() => {
        if (verificationModal === "email") {
            setEmailResendStatus(null);
            setShowEmailSentMessage(false);
        }
    }, [verificationModal]);

    // Modified email resend handler
    const handleResendEmail = async () => {
        // console.log("Resending verification email...");
        setEmailResendStatus("sending");
        setShowEmailSentMessage(false);

        try {
            const response = await fetch(
                `${backendUrl}/auth/user/resend-verification`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        email: user.email,
                    }),
                }
            );

            const data = await response.json();

            if (response.ok) {
                setEmailResendStatus("sent");
                setShowEmailSentMessage(true);
                setEmailCountdown(30); // Start 30-second cooldown
                // console.log("Verification email sent successfully:", data);
            } else {
                if (response.status === 409) {
                    setUserDetails((prev) => ({ ...prev, account_status: "verified" }));
                    setVerificationModal(null);
                    toast.success("Your email is already verified.");
                } else {
                    setEmailResendStatus("error");
                    toast.error(data?.message || "Failed to resend email")
                    console.error("Failed to resend email:", data);
                }
            }
        } catch (error) {
            setEmailResendStatus("error");
            console.error("Error resending verification email:", error);
        }
    };

    const handleRequestAdminAccess = async () => {
        try {
            const response = await fetch(`${backendUrl}/users/request-admin-access`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${authData.token}`,
                },
                body: JSON.stringify({
                    user_id: userDetails?.user_id,
                }),
            });

            if (!response.ok) {
                throw new Error("Failed to request admin access.");
            }

            setUserDetails((prev) => ({ ...prev, is_request: true }))
            toast.success("Admin access requested successfully!");
            // Optionally, refresh user details to update the button state
        } catch (error) {
            toast.error("Failed to request admin access.");
            console.error("Error requesting admin access:", error);
        }
    };

    // Initialize OTP status for each phone
    useEffect(() => {
        if (userDetails?.phone_numbers) {
            const initialStatus = {};
            userDetails.phone_numbers.forEach((phone, index) => {
                initialStatus[index] = phone.is_verified ? "success" : "idle";
            });
            setOtpStatus(initialStatus);
        }
    }, [userDetails]);

    // Update states when userDetails changes
    useEffect(() => {
        setUser((prev) => ({
            ...prev,
            phones: formatPhoneNumbers(),
            departments: userDetails?.departments || [],
            accessLevel: userRole,
        }));

        setEmailStatus(
            userDetails?.account_status === "verified" ? "verified" : "pending"
        );
    }, [userDetails, userRole, formatPhoneNumbers]);

    // Countdown timer
    useEffect(() => {
        if (countdown <= 0) return;
        const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
        return () => clearTimeout(timer);
    }, [countdown]);

    useEffect(() => {
        if (isEditing) {
            validate();
        }
    }, [editedUser, isEditing, validate]);

    // Edit handlers
    const handleEditChange = (e) => {
        const { name, value } = e.target;
        setEditedUser((prev) => ({ ...prev, [name]: value }));
    };

    const handlePhoneEditChange = (index, field, value) => {
        if (field === "phone_number") {
            const numericValue = value.replace(/\D/g, "");
            if (numericValue.length > 10) {
                return;
            }
            value = numericValue;
        }

        setEditedUser((prev) => {
            const newPhones = [...prev.phones];
            newPhones[index] = {
                ...newPhones[index],
                [field]: value,
            };
            return { ...prev, phones: newPhones };
        });
    };

    const handleSaveProfile = async () => {
        if (!validate()) {
            toast.warn("Please fix the errors before saving.");
            return;
        }
        const payload = {
            first_name: editedUser.firstName,
            last_name: editedUser.lastName,
            phone_numbers: editedUser.phones.map(p => ({
                phone_number_extension: p.phone_number_extension,
                phone_number: p.phone_number
            })),
            departments: editedUser.departments
        };

        try {
            // The Auth Service owns the name; everything else on this form is stored by the app.
            await withAccessToken((t) => updateDisplayName(t, `${editedUser.firstName.trim()} ${editedUser.lastName.trim()}`));
            const response = await fetch(`${backendUrl}/users/update-user/${userDetails?.user_id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authData.token}`,
                },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                throw new Error('Failed to update profile.');
            }
            const updatedUserDetails = {
                ...userDetails,
                first_name: editedUser.firstName,
                last_name: editedUser.lastName,
                phone_numbers: editedUser.phones.map(p => ({
                    phone_number_extension: p.phone_number_extension,
                    phone_number: p.phone_number
                })),
                departments: editedUser.departments
            };
            setUserDetails(updatedUserDetails);
            setUser(editedUser);
            setIsEditing(false);
            toast.success('Profile updated successfully!');
        } catch (error) {
            toast.error('Failed to update profile.');
            console.error('Error updating profile:', error);
        }
    };

    const departmentMap = useMemo(() => {
        if (!departments) return {};
        return departments.reduce((acc, dept) => {
            acc[dept.department_id] = dept.dept_name;
            return acc;
        }, {});
    }, [departments]);

    const handleOtpChange = (e) => {
        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
    };

    const handleSubmitOtp = () => {
        if (otp.length !== 6) return;

        setOtpStatus((prev) => ({
            ...prev,
            [currentPhoneIndex]: "loading",
        }));

        // Simulate API call
        setTimeout(() => {
            if (otp === "123456") {
                setOtpStatus((prev) => ({
                    ...prev,
                    [currentPhoneIndex]: "success",
                }));
                setTimeout(() => setVerificationModal(null), 1500);
            } else {
                setOtpStatus((prev) => ({
                    ...prev,
                    [currentPhoneIndex]: "error",
                }));
            }
        }, 1500);
    };

    const handleResendOtp = () => {
        // console.log("Resending OTP...");
        setOtpStatus((prev) => ({
            ...prev,
            [currentPhoneIndex]: "idle",
        }));
        setOtp("");
        setCountdown(30);
        // API call would go here
    };

    const openPhoneVerification = (index) => {
        setCurrentPhoneIndex(index);
        setVerificationModal("phone");
        setOtp("");
        setCountdown(0);
    };

    const closeModal = () => {
        setVerificationModal(null);
        setOtp("");
        setCountdown(0);
    };

    const statusTone = (() => {
        const s = userDetails?.account_status;
        if (s === "verified" || s === "active") return "dx-chip-ok";
        if (s === "pending") return "dx-chip-warn";
        if (s === "suspended") return "dx-chip-bad";
        return "dx-chip-muted";
    })();
    const hasPhone = editedUser.phones?.length > 0;
    const hasDept = userAccount.account_type === account_type.platform_provider;
    const wideLast = hasPhone === hasDept; // keeps the 2-column grid free of an orphan tile
    const initials = `${user.firstName?.[0] || ""}${user.lastName?.[0] || ""}`.toUpperCase();
    const showAdminRequest =
        !isEditing &&
        (userAccount.account_type === "partner" || userAccount.account_type === "customer") &&
        userDetails?.role === "employee";
    const verified = <span className="dx-chip dx-chip-ok"><DrawCheck size={13} />Verified</span>;

    return (
        <div className="tw-relative tw-mx-auto tw-w-full tw-max-w-6xl">
            <Aurora />

            {/* ───────── Profile header ───────── */}
            <motion.section
                variants={rise}
                initial="hidden"
                animate="show"
                className="dx-card dx-banner tw-relative tw-z-10 tw-mb-5"
            >
                <div className="tw-relative tw-z-10 tw-flex tw-flex-col tw-gap-5 tw-p-5 sm:tw-p-6 md:tw-flex-row md:tw-items-center md:tw-justify-between">
                    <div className="tw-flex tw-items-center tw-gap-5">
                        <Tilt max={16} className="tw-relative tw-h-[96px] tw-w-[96px] tw-shrink-0">
                            <span
                                aria-hidden="true"
                                className="tw-absolute -tw-inset-1 tw-rounded-full"
                                style={{ background: "conic-gradient(from 0deg, #0b4a4c, #d4b06c, #2fa497, #0b4a4c)", animation: "dx-spin 7s linear infinite", filter: "blur(.3px)" }}
                            />
                            <span className="tw-absolute tw-inset-0 tw-overflow-hidden tw-rounded-full" style={{ border: "4px solid var(--surface)", background: "var(--surface-3)" }}>
                                <img src={user.profilePhoto} alt={initials || "Profile"} className="tw-h-full tw-w-full tw-object-cover" />
                            </span>
                            {isUploading && (
                                <div className="tw-absolute tw-inset-[4px] tw-flex tw-items-center tw-justify-center tw-rounded-full tw-bg-black/50">
                                    <Loader2 size={24} className="dx-spin tw-text-white" />
                                </div>
                            )}
                            <label
                                title="Change Avatar"
                                htmlFor="profile-photo-upload"
                                className="tw-absolute -tw-bottom-1 -tw-right-1 tw-flex tw-h-8 tw-w-8 tw-cursor-pointer tw-items-center tw-justify-center tw-rounded-full tw-text-white tw-transition-transform hover:tw-scale-110"
                                style={{ background: "var(--brand-grad)", border: "3px solid var(--surface)" }}
                            >
                                <Camera size={14} />
                                <input id="profile-photo-upload" type="file" className="tw-hidden" accept="image/*" onChange={handleProfilePhotoChange} />
                            </label>
                        </Tilt>

                        <div className="tw-min-w-0">
                            <h1 className="dx-gradient-text tw-truncate tw-text-[26px] tw-font-extrabold tw-leading-tight tw-tracking-tight">
                                {user.firstName} {user.lastName}
                            </h1>
                            <p className="dx-text-2 tw-text-sm tw-capitalize">{user.role}</p>
                            <div className="tw-mt-2.5 tw-flex tw-flex-wrap tw-gap-2">
                                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", delay: 0.35 }} className={`dx-chip ${statusTone} tw-capitalize`}>
                                    <span className="tw-relative tw-flex tw-h-1.5 tw-w-1.5">
                                        <span className="dx-pulse-ring tw-absolute tw-inset-0 tw-rounded-full tw-bg-current" />
                                        <span className="tw-relative tw-h-1.5 tw-w-1.5 tw-rounded-full tw-bg-current" />
                                    </span>
                                    {userDetails?.account_status || "unknown"}
                                </motion.span>
                                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", delay: 0.45 }} className="dx-chip">
                                    <ShieldCheck size={13} />
                                    <span className="tw-capitalize">{user.accessLevel}</span>
                                </motion.span>
                            </div>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="tw-flex tw-flex-wrap tw-items-center tw-gap-2.5">
                        <AnimatePresence initial={false}>
                            {isEditing && (
                                <motion.div
                                    key="edit-actions"
                                    initial={{ opacity: 0, x: 16 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 16 }}
                                    className="tw-flex tw-flex-wrap tw-gap-2.5"
                                >
                                    <button onClick={() => setIsChangePasswordModalOpen(true)} className="dx-btn dx-btn-ghost">
                                        <KeyRound size={16} />
                                        Change Password
                                    </button>
                                    <button onClick={handleSaveProfile} disabled={Object.keys(errors).length > 0} className="dx-btn dx-btn-ok">
                                        <Save size={16} />
                                        Save Changes
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {showAdminRequest && (
                            <button onClick={handleRequestAdminAccess} disabled={userDetails?.is_request} className="dx-btn dx-btn-violet">
                                <ShieldAlert size={16} />
                                {userDetails?.is_request ? "Access Requested" : "Request Admin Access"}
                            </button>
                        )}

                        <motion.button
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => {
                                if (isEditing) {
                                    setEditedUser(user);
                                    setErrors({});
                                }
                                setIsEditing(!isEditing);
                            }}
                            className={`dx-btn ${isEditing ? "dx-btn-ghost" : "dx-btn-primary"}`}
                        >
                            {isEditing ? <X size={16} /> : <Pencil size={16} />}
                            {isEditing ? "Cancel Editing" : "Edit Profile"}
                        </motion.button>
                    </div>
                </div>
            </motion.section>

            <div className="tw-relative tw-z-10 tw-grid tw-items-start tw-gap-5 lg:tw-grid-cols-[minmax(0,1fr)_340px]">
                {/* ───────── Personal information ───────── */}
                <SpotCard variants={rise} initial="hidden" animate="show" custom={0.1} live={isEditing} className="tw-p-5 sm:tw-p-6">
                    <div className="tw-mb-5 tw-flex tw-items-center tw-justify-between tw-gap-3">
                        <SectionTitle icon={UserRound} title="Personal information" subtitle={isEditing ? "Update your details, then save." : "Your account details."} bare />
                        <AnimatePresence>
                            {isEditing && (
                                <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="dx-chip dx-chip-warn">
                                    Editing
                                </motion.span>
                            )}
                        </AnimatePresence>
                    </div>

                    <motion.div
                        key={isEditing ? "editing" : "viewing"}
                        variants={stagger}
                        initial="hidden"
                        animate="show"
                        className="tw-grid tw-grid-cols-1 tw-gap-3 md:tw-grid-cols-2"
                    >
                        <Field label="First name" icon={UserRound} error={errors.firstName}>
                            {isEditing ? (
                                <input type="text" name="firstName" value={editedUser.firstName || ""} onChange={handleEditChange} aria-invalid={!!errors.firstName} className="dx-input tw-mt-2" />
                            ) : (
                                <Value>{user.firstName}</Value>
                            )}
                        </Field>

                        <Field label="Last name" icon={UserRound} error={errors.lastName}>
                            {isEditing ? (
                                <input type="text" name="lastName" value={editedUser.lastName || ""} onChange={handleEditChange} aria-invalid={!!errors.lastName} className="dx-input tw-mt-2" />
                            ) : (
                                <Value>{user.lastName}</Value>
                            )}
                        </Field>

                        <Field
                            label="Email address"
                            icon={Mail}
                            right={
                                !isEditing && (
                                    emailStatus === "verified" ? verified : (
                                        <button onClick={() => setVerificationModal("email")} className="dx-chip dx-chip-warn tw-cursor-pointer hover:tw-opacity-80">
                                            Verify now
                                        </button>
                                    )
                                )
                            }
                        >
                            <Value breakAll>{user.email}</Value>
                        </Field>

                        {hasPhone && (
                            <Field
                                label="Phone number"
                                icon={Phone}
                                error={errors.phone}
                                right={
                                    !isEditing && (
                                        otpStatus[0] === "success" ? verified : (
                                            <button onClick={() => openPhoneVerification(0)} disabled title="Comming Soon" className="dx-chip dx-chip-muted tw-cursor-not-allowed">
                                                Verify · soon
                                            </button>
                                        )
                                    )
                                }
                            >
                                {isEditing ? (
                                    <div className="tw-mt-2 tw-flex tw-gap-2">
                                        <div className="tw-relative tw-w-[46%] sm:tw-w-[40%]">
                                            <select
                                                value={editedUser.phones[0].phone_number_extension}
                                                onChange={(e) => handlePhoneEditChange(0, "phone_number_extension", e.target.value)}
                                                className="dx-input"
                                            >
                                                {countryCodes.map((country) => (
                                                    <option key={country.code} value={country.code}>
                                                        {country.flag} +{country.code} {country.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown size={15} className="dx-text-3 tw-pointer-events-none tw-absolute tw-right-3 tw-top-1/2 -tw-translate-y-1/2" />
                                        </div>
                                        <input
                                            type="tel"
                                            value={editedUser.phones[0].phone_number}
                                            onChange={(e) => handlePhoneEditChange(0, "phone_number", e.target.value)}
                                            placeholder="Phone number"
                                            aria-invalid={!!errors.phone}
                                            className="dx-input tw-flex-1"
                                        />
                                    </div>
                                ) : (
                                    <Value>
                                        +{editedUser.phones[0].phone_number_extension} {editedUser.phones[0].phone_number}
                                    </Value>
                                )}
                            </Field>
                        )}

                        {hasDept && (
                            <Field label="Department" icon={Building2}>
                                {(isEditing && userAccount.role !== "employee") ? (
                                    <div className="tw-mt-2">
                                        <MultiTagDropdown
                                            placeholder="Add a department"
                                            options={departments.map(d => ({ value: d.department_id, label: d.dept_name }))}
                                            selected={editedUser.departments || []}
                                            onSelect={(v) => setEditedUser(prev => ({ ...prev, departments: [...prev.departments, v] }))}
                                            onRemove={(v) => setEditedUser(prev => ({ ...prev, departments: prev.departments.filter(d => d !== v) }))}
                                        />
                                    </div>
                                ) : (
                                    <Value>
                                        {user?.departments && user?.departments.length > 0
                                            ? user?.departments?.map((id) => departmentMap[id] || id).join(", ")
                                            : "--"}
                                    </Value>
                                )}
                            </Field>
                        )}

                        <Field label="Role" icon={Briefcase}>
                            <Value capitalize>{user.role}</Value>
                        </Field>

                        <Field label="Access level" icon={ShieldCheck} wide={wideLast}>
                            <Value capitalize>{user.accessLevel}</Value>
                        </Field>
                    </motion.div>
                </SpotCard>

                {/* ───────── Side column ───────── */}
                <div className="tw-space-y-5">
                    <SpotCard variants={rise} initial="hidden" animate="show" custom={0.18} className="tw-p-5">
                        <SectionTitle icon={ShieldCheck} title="Account status" subtitle="Verification and access" />
                        <motion.ul variants={stagger} initial="hidden" animate="show" className="tw-space-y-2">
                            <StatusRow
                                label="Account"
                                chip={<span className={`dx-chip ${statusTone} tw-capitalize`}>{userDetails?.account_status || "unknown"}</span>}
                            />
                            <StatusRow
                                label="Email"
                                chip={emailStatus === "verified" ? verified : <span className="dx-chip dx-chip-warn"><Clock size={13} />Pending</span>}
                            />
                            {hasPhone && (
                                <StatusRow
                                    label="Phone"
                                    chip={otpStatus[0] === "success" ? verified : <span className="dx-chip dx-chip-muted">Not verified</span>}
                                />
                            )}
                        </motion.ul>
                    </SpotCard>

                    <SpotCard variants={rise} initial="hidden" animate="show" custom={0.26} className="tw-p-5">
                        <SectionTitle icon={Palette} title="Appearance" subtitle="Applies to every page" />
                        <ThemeSelector />
                    </SpotCard>
                </div>
            </div>

            {/* Change Password Modal */}
            <ChangePasswordModal
                isOpen={isChangePasswordModalOpen}
                onClose={() => setIsChangePasswordModalOpen(false)}
            />

            {/* Verification Modals */}
            <AnimatePresence>
                {verificationModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="tw-fixed tw-inset-0 tw-z-[200] tw-flex tw-items-center tw-justify-center tw-bg-[#050a16]/60 tw-p-4 tw-backdrop-blur-sm"
                    >
                        <OutsideClickHandler onOutsideClick={closeModal}>
                            <motion.div
                                role="dialog"
                                aria-modal="true"
                                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 12, scale: 0.97 }}
                                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                                className="dx-card tw-w-full tw-max-w-md"
                                style={{ boxShadow: "var(--shadow-pop)" }}
                            >
                                <div className="dx-divider tw-flex tw-items-center tw-justify-between tw-border-b tw-px-6 tw-py-4">
                                    <h3 className="dx-title tw-text-base tw-font-bold">
                                        {verificationModal === "email" ? "Email Verification" : "Phone Verification"}
                                    </h3>
                                    <button onClick={closeModal} aria-label="Close" className="dx-text-3 tw-rounded-lg tw-p-1.5 hover:tw-bg-[var(--surface-3)]">
                                        <X size={18} />
                                    </button>
                                </div>

                                {/* Email Verification Content */}
                                {verificationModal === "email" && (
                                    <div className="tw-space-y-4 tw-p-6">
                                        <div className="tw-flex tw-justify-center">
                                            <span className="dx-icon-box tw-relative tw-h-16 tw-w-16 tw-rounded-full">
                                                <span className="dx-pulse-ring tw-absolute tw-inset-0 tw-rounded-full" style={{ background: "var(--brand)", opacity: 0.25 }} />
                                                <Mail size={28} />
                                            </span>
                                        </div>

                                        <div className="tw-text-center">
                                            <p className="dx-text-2 tw-text-sm">We've sent a verification link to your email address:</p>
                                            <p className="dx-title tw-mt-1.5 tw-break-all tw-font-semibold">{user.email}</p>
                                        </div>

                                        {showEmailSentMessage && (
                                            <div className="tw-rounded-xl tw-p-3.5 tw-text-center tw-text-sm tw-font-medium" style={{ background: "var(--ok-soft)", color: "var(--ok)" }}>
                                                Verification email sent! Please check your inbox.
                                            </div>
                                        )}

                                        {emailResendStatus === "error" && (
                                            <div className="tw-rounded-xl tw-p-3.5 tw-text-center tw-text-sm tw-font-medium" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                                                Failed to send email. Please try again.
                                            </div>
                                        )}

                                        <div className="tw-flex tw-flex-col tw-gap-3 sm:tw-flex-row">
                                            <button
                                                onClick={handleResendEmail}
                                                disabled={emailCountdown > 0 || emailResendStatus === "sending"}
                                                className="dx-btn dx-btn-ghost tw-flex-1"
                                            >
                                                {emailResendStatus === "sending" ? (
                                                    <><Loader2 size={16} className="dx-spin" />Sending...</>
                                                ) : (
                                                    <><Send size={15} />Resend Verification Email</>
                                                )}
                                            </button>
                                            <button onClick={closeModal} className="dx-btn dx-btn-primary">
                                                Close
                                            </button>
                                        </div>

                                        {emailCountdown > 0 && (
                                            <p className="dx-text-3 tw-text-center tw-text-sm">
                                                Resend available in {emailCountdown} seconds
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* Phone Verification Content */}
                                {verificationModal === "phone" && (
                                    <div className="tw-space-y-5 tw-p-6">
                                        <div className="tw-text-center">
                                            <span className="dx-icon-box tw-h-16 tw-w-16 tw-rounded-full"><Phone size={28} /></span>
                                            <p className="dx-text-2 tw-mt-3 tw-text-sm">Enter the 6-digit code sent to your phone</p>
                                            <p className="dx-title tw-font-semibold">
                                                +{editedUser.phones[currentPhoneIndex]?.phone_number_extension}{" "}
                                                {editedUser.phones[currentPhoneIndex]?.phone_number}
                                            </p>
                                        </div>

                                        <div className="tw-space-y-2">
                                            <label className="dx-label tw-block tw-text-center">Verification Code</label>
                                            <div className="tw-flex tw-justify-center">
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    value={otp}
                                                    onChange={handleOtpChange}
                                                    className="dx-input tw-w-64 tw-text-center tw-text-xl tw-tracking-[0.3em]"
                                                    style={{ height: 52 }}
                                                    maxLength={6}
                                                    placeholder="------"
                                                    disabled={
                                                        otpStatus[currentPhoneIndex] === "loading" ||
                                                        otpStatus[currentPhoneIndex] === "success"
                                                    }
                                                />
                                            </div>
                                        </div>

                                        <button
                                            onClick={handleSubmitOtp}
                                            disabled={
                                                otp.length !== 6 ||
                                                otpStatus[currentPhoneIndex] === "loading" ||
                                                otpStatus[currentPhoneIndex] === "success"
                                            }
                                            className="dx-btn dx-btn-primary tw-w-full"
                                        >
                                            {otpStatus[currentPhoneIndex] === "loading"
                                                ? "Verifying..."
                                                : otpStatus[currentPhoneIndex] === "success"
                                                    ? "Verified ✓"
                                                    : "Verify Code"}
                                        </button>

                                        {otpStatus[currentPhoneIndex] === "error" && (
                                            <div className="tw-rounded-xl tw-p-3 tw-text-center tw-text-sm tw-font-medium" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                                                Invalid code. Please try again.
                                            </div>
                                        )}

                                        <div className="tw-flex tw-justify-center">
                                            {countdown > 0 ? (
                                                <span className="dx-text-3 tw-text-sm">Resend code in {countdown} seconds</span>
                                            ) : (
                                                <button onClick={handleResendOtp} className="tw-text-sm tw-font-semibold" style={{ color: "var(--brand)" }}>
                                                    Resend Verification Code
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </motion.div>
                        </OutsideClickHandler>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default Profile;

/* ───────────────────────── presentational helpers ───────────────────────── */

const rise = {
    hidden: { opacity: 0, y: 22, scale: 0.985, filter: "blur(6px)" },
    show: (delay = 0) => ({ opacity: 1, y: 0, scale: 1, filter: "blur(0px)", transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1], delay } }),
};
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } };
const cell = {
    hidden: { opacity: 0, y: 14 },
    show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } },
};

function SectionTitle({ icon: Icon, title, subtitle, bare }) {
    return (
        <div className={`${bare ? "" : "tw-mb-4"} tw-flex tw-items-center tw-gap-3`}>
            <span className="dx-icon-box tw-h-10 tw-w-10 tw-shrink-0"><Icon size={18} /></span>
            <div>
                <h2 className="dx-title tw-text-base tw-font-bold tw-leading-tight">{title}</h2>
                <p className="dx-text-3 tw-text-xs">{subtitle}</p>
            </div>
        </div>
    );
}

function Field({ label, icon: Icon, right, error, wide, children }) {
    return (
        <motion.div variants={cell} className={`dx-soft dx-tile tw-p-3.5 ${wide ? "md:tw-col-span-2" : ""}`}>
            <div className="tw-flex tw-min-h-[26px] tw-items-center tw-justify-between tw-gap-2">
                <span className="tw-flex tw-items-center tw-gap-2">
                    {Icon && (
                        <span className="dx-icon-box dx-tile-icon tw-h-6 tw-w-6 tw-rounded-lg"><Icon size={13} /></span>
                    )}
                    <span className="dx-label">{label}</span>
                </span>
                {right}
            </div>
            {children}
            {error && <p className="tw-mt-1.5 tw-text-xs tw-font-medium" style={{ color: "var(--bad)" }}>{error}</p>}
        </motion.div>
    );
}

function Value({ children, breakAll, capitalize }) {
    return (
        <p className={`dx-title tw-mt-1 tw-pl-8 tw-text-[15px] tw-font-semibold ${breakAll ? "tw-break-all" : ""} ${capitalize ? "tw-capitalize" : ""}`}>
            {children || "--"}
        </p>
    );
}

function StatusRow({ label, chip }) {
    return (
        <motion.li variants={cell} className="dx-soft tw-flex tw-items-center tw-justify-between tw-px-3.5 tw-py-2.5">
            <span className="dx-text-2 tw-text-sm tw-font-medium">{label}</span>
            {chip}
        </motion.li>
    );
}

// Generic Tag+Dropdown Component
function MultiTagDropdown({ placeholder, options, selected, onSelect, onRemove, disabled }) {
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(false);
    const ref = useRef();

    // Filter options that are not selected & match query
    const filtered = options.filter(
        (opt) =>
            !selected.includes(opt.value) &&
            opt.label.toLowerCase().includes(query.toLowerCase())
    );

    // Close dropdown on outside click
    React.useEffect(() => {
        if (!open) return;
        function handle(e) {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        }
        document.addEventListener("mousedown", handle);
        return () => document.removeEventListener("mousedown", handle);
    }, [open]);

    return (
        <div className="tw-relative" ref={ref}>
            {/* Input for searching */}
            <input
                type="text"
                value={query}
                placeholder={placeholder}
                onChange={(e) => {
                    setOpen(true);
                    setQuery(e.target.value);
                }}
                onFocus={() => setOpen(true)}
                disabled={disabled}
                className="dx-input"
            />

            {/* Dropdown */}
            <AnimatePresence>
                {open && filtered.length > 0 && (
                    <motion.ul
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.15 }}
                        className="tw-absolute tw-z-20 tw-mt-1.5 tw-max-h-64 tw-w-full tw-overflow-y-auto tw-rounded-xl tw-p-1.5"
                        style={{ background: "var(--surface)", border: "1px solid var(--line-strong)", boxShadow: "var(--shadow-pop)" }}
                    >
                        {filtered.map((opt) => (
                            <li
                                key={opt.value}
                                className="dx-title tw-cursor-pointer tw-rounded-lg tw-px-3 tw-py-2 tw-text-sm hover:tw-bg-[var(--brand-soft)]"
                                onClick={() => {
                                    setOpen(false);
                                    onSelect(opt.value);
                                    setQuery("");
                                }}>
                                {opt.label}
                            </li>
                        ))}
                    </motion.ul>
                )}
            </AnimatePresence>

            {/* Pills */}
            <div className="tw-mt-2 tw-flex tw-flex-wrap tw-gap-2">
                <AnimatePresence>
                    {selected.map((value) => {
                        const opt = options.find((o) => o.value === value);
                        if (!opt) return null;
                        return (
                            <motion.span
                                key={value}
                                layout
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.8 }}
                                className="dx-chip tw-h-7 tw-pr-1.5"
                            >
                                {opt.label}
                                <button
                                    className="tw-ml-1 tw-rounded-full tw-p-0.5 hover:tw-bg-[var(--bad-soft)] hover:tw-text-[var(--bad)]"
                                    onClick={() => onRemove(value)}
                                    tabIndex={-1}
                                    aria-label={`Remove ${opt.label}`}
                                >
                                    <X size={13} />
                                </button>
                            </motion.span>
                        );
                    })}
                </AnimatePresence>
            </div>
        </div>
    );
}
