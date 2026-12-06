import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X, Eye, EyeOff, UserRound, UserPlus, Pencil, Mail, Briefcase, Building2, BadgeCheck, Phone, MapPin,
  ShieldCheck, KeyRound, ChevronDown, ChevronRight, Search, Info, Lock, Check, CheckCircle2, Circle, Loader2, AlertCircle,
} from 'lucide-react';
import { account_type, backendUrl, countryCodes } from '../../Utils/constant';
import { userAccountState, userTypeState } from '../../State/User';
import { useRecoilValue } from 'recoil';
import { AuthenticateState } from '../../State/Auth';
import { getPinCodeData } from '../../Utils/Functions/utils';
import { Segmented } from '../Shared/PortfolioUI';
import useBodyScrollLock from '../../hooks/useBodyScrollLock';

const EmployeeFormModal = ({ isOpen, onClose, onSubmit, editingEmployee }) => {
  const userAccountDetails = useRecoilValue(userAccountState)
  const isPlatformProvider = useRecoilValue(userTypeState);
  const auth = useRecoilValue(AuthenticateState);
  const [departments, setDepartments] = useState([]);
  const [activeTab, setActiveTab] = useState('profile');
  const [originalData, setOriginalData] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loadingPermissions, setLoadingPermissions] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone_number_extension: '91',
    phone_number: '',
    is_verified: false,
    departments: [],
    designations: [],
    role: '',
    account_status: 'pending',
    password: '',
    permissions: [],
    position: '',
    address: {
      street_address: '',
      city: '',
      state: '',
      country: 'India',
      postal_code: ''
    }
  });
  const [loading, setLoading] = useState(false)
  const [openCats, setOpenCats] = useState({});
  const [permQuery, setPermQuery] = useState('');

  // Fetch departments from API
  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const response = await fetch(`${backendUrl}/dept/get-departments`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${auth.token}`,
            'Content-Type': 'application/json',
          },
        });
        if (response.ok) {
          const result = await response.json();
          setDepartments(result);
        }
      } catch (error) {
        console.error('Error fetching departments:', error);
      }
    };

    if (isOpen && isPlatformProvider) {
      fetchDepartments();
    }
  }, [isOpen, isPlatformProvider, auth.token]);

  // Fetch permissions from API
  useEffect(() => {
    const fetchPermissions = async () => {
      try {
        setLoadingPermissions(true);
        const response = await fetch(`${backendUrl}/rbac/get-permissions`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`, // Assuming token is stored in localStorage
            'Content-Type': 'application/json',
          },
        });

        if (response.ok) {
          const result = await response.json();
          if (result.success) {
            setPermissions(result.data);
          }
        }
      } catch (error) {
        console.error('Error fetching permissions:', error);
      } finally {
        setLoadingPermissions(false);
      }
    };

    if (isOpen && userAccountDetails.account_type === account_type.platform_provider) {
      fetchPermissions();
    }
  }, [isOpen, userAccountDetails.account_type]);

  // Group permissions by category
  const groupedPermissions = useMemo(() => {
    const groups = {};
    permissions.forEach(permission => {
      if (!groups[permission.category]) {
        groups[permission.category] = [];
      }
      groups[permission.category].push(permission);
    });
    return groups;
  }, [permissions]);


  // Helper function to extract permissions from different possible formats
  const extractPermissions = (employeeData) => {
    if (!employeeData) return [];

    // Try different possible field names and formats
    let userPermissions = [];

    // Check if permissions is array of objects with permission_code
    if (Array.isArray(employeeData.permissions) && employeeData.permissions.length > 0 && employeeData.permissions[0].permission_code) {
      userPermissions = employeeData.permissions.map(p => p.permission_code);
    }
    // Check for permissions field (array of strings)
    else if (Array.isArray(employeeData.permissions)) {
      userPermissions = employeeData.permissions;
    }
    // Check for user_permissions field
    else if (Array.isArray(employeeData.user_permissions)) {
      userPermissions = employeeData.user_permissions;
    }
    // Check for rbac_permissions or similar
    else if (Array.isArray(employeeData.rbac_permissions)) {
      userPermissions = employeeData.rbac_permissions.map(p => typeof p === 'string' ? p : p.permission_code);
    }

    console.log('Extracted permissions:', userPermissions); // Debug log
    return userPermissions;
  };

  useEffect(() => {
    if (editingEmployee) {
      const phone = Array.isArray(editingEmployee.phone_numbers) && editingEmployee.phone_numbers.length > 0
        ? editingEmployee.phone_numbers[0]
        : { phone_number_extension: '91', phone_number: '', is_verified: false };

      // Extract permissions using helper function
      const userPermissions = extractPermissions(editingEmployee);

      const data = {
        first_name: editingEmployee.first_name || '',
        last_name: editingEmployee.last_name || '',
        email: editingEmployee.email || '',
        phone_number_extension: phone.phone_number_extension || '1',
        phone_number: phone.phone_number || '',
        is_verified: phone.is_verified || false,
        departments: editingEmployee.departments || [],
        designations: editingEmployee.user_role || [],
        role: editingEmployee.role || '',
        address: {
          ...editingEmployee.address,
          country: editingEmployee.address?.country || 'India'
        },
        account_status: editingEmployee.account_status || 'pending',
        password: '',
        permissions: userPermissions,
        position: editingEmployee.designation || '',
      };

      console.log('Setting form data:', data); // Debug log
      setFormData(data);
      setOriginalData(data);
    } else {
      const resetData = {
        first_name: '',
        last_name: '',
        email: '',
        phone_number_extension: '91',
        phone_number: '',
        is_verified: false,
        departments: [],
        designations: [],
        role: userAccountDetails.account_type === account_type.customer ? 'customer' : '',
        address: {
          street_address: '',
          city: '',
          state: '',
          country: 'India',
          postal_code: ''
        },
        account_status: 'pending',
        password: '',
        permissions: [],
        position: '',
      };
      setFormData(resetData);
      setOriginalData(null);
    }
  }, [editingEmployee, userAccountDetails.account_type]);

  const validate = () => {
    const newErrors = {};
    let firstErrorTab = null;

    const setError = (field, message, tab) => {
      if (!newErrors[field]) {
        newErrors[field] = message;
        if (!firstErrorTab) {
          firstErrorTab = tab;
        }
      }
    };

    // Profile Tab
    if (!formData.first_name.trim()) {
      setError('first_name', 'First name is required.', 'profile');
    } else if (!/^[a-zA-Z\s]+$/.test(formData.first_name)) {
      setError('first_name', 'First name can only contain letters and spaces.', 'profile');
    }

    if (!formData.last_name.trim()) {
      setError('last_name', 'Last name is required.', 'profile');
    } else if (!/^[a-zA-Z\s]+$/.test(formData.last_name)) {
      setError('last_name', 'Last name can only contain letters and spaces.', 'profile');
    }
    if (!formData.email.trim()) {
      setError('email', 'Email is required.', 'profile');
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      setError('email', 'Email is invalid.', 'profile');
    }
    if (!formData.role) setError('role', 'Role is required.', 'profile');
    if (!formData.phone_number.trim()) {
      setError('phone_number', 'Phone number is required.', 'profile');
    } else if (!/^\d{10}$/.test(formData.phone_number)) {
      setError('phone_number', 'Phone number must be 10 digits.', 'profile');
    }

    // Address validation
    if (!formData.address?.street_address?.trim()) {
      setError('street_address', 'Street address is required.', 'profile');
    } else if (!/^[a-zA-Z0-9\s]*$/.test(formData.address.street_address)) {
      setError('street_address', 'Street address cannot contain special characters.', 'profile');
    }

    if (!formData.address?.city?.trim()) {
      setError('city', 'City is required.', 'profile');
    } else if (!/^[a-zA-Z0-9\s]*$/.test(formData.address.city)) {
      setError('city', 'City cannot contain special characters.', 'profile');
    }

    if (!formData.address?.state?.trim()) {
      setError('state', 'State/Province is required.', 'profile');
    } else if (!/^[a-zA-Z0-9\s]*$/.test(formData.address.state)) {
      setError('state', 'State/Province cannot contain special characters.', 'profile');
    }

    if (!formData.address?.country?.trim()) setError('country', 'Country is required.', 'profile');
    if (!formData.address?.postal_code?.trim()) {
      setError('postal_code', 'ZIP/Postal code is required.', 'profile');
    } else if (!/^\d{6}$/.test(formData.address.postal_code)) {
      setError('postal_code', 'Postal code must be 6 digits.', 'profile');
    }

    // Credentials Tab
    if (!editingEmployee && !formData.password) {
      // Password is required for new employees
      setError('password', 'Password is required for new employees.', 'credentials');
    } else if (formData.password) {
      // This check runs if a password is provided, for both new and existing employees
      const hasLowerCase = /[a-z]/.test(formData.password);
      const hasUpperCase = /[A-Z]/.test(formData.password);
      const hasNumberOrSymbol = /[\d\W_]/.test(formData.password);
      const isLongEnough = formData.password.length >= 8;
      if (!isLongEnough || !hasLowerCase || !hasUpperCase || !hasNumberOrSymbol) {
        setError('password', 'Password does not meet the strength requirements.', 'credentials');
      }
    }

    setErrors(newErrors);

    return {
      isValid: Object.keys(newErrors).length === 0,
      firstErrorTab: firstErrorTab,
    };
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === 'first_name' || name === 'last_name') {
      const regex = /^[a-zA-Z\s]*$/;
      if (regex.test(value)) {
        setFormData((prev) => ({ ...prev, [name]: value }));
      }
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handlePhoneChange = (field, value) => {
    if (field === 'phone_number') {
      const numericValue = value.replace(/[^0-9]/g, '');
      if (numericValue.length <= 10) {
        setFormData((prev) => ({ ...prev, [field]: numericValue }));
      }
    } else {
      setFormData((prev) => ({ ...prev, [field]: value }));
    }

    if (errors.phone_number) {
      setErrors((prev) => ({ ...prev, phone_number: null }));
    }
  };

  // const handlePermissionChange = (permissionCode, isChecked) => {
  //   setFormData(prev => ({
  //     ...prev,
  //     permissions: isChecked
  //       ? [...prev.permissions, permissionCode]
  //       : prev.permissions.filter(p => p !== permissionCode)
  //   }));
  // };

  // const handleCategoryToggle = (category, isChecked) => {
  //   const categoryPermissions = groupedPermissions[category] || [];
  //   const categoryPermissionCodes = categoryPermissions.map(p => p.permission_code);

  //   setFormData(prev => ({
  //     ...prev,
  //     permissions: isChecked
  //       ? [...new Set([...prev.permissions, ...categoryPermissionCodes])]
  //       : prev.permissions.filter(p => !categoryPermissionCodes.includes(p))
  //   }));
  // };

  const handlePermissionChange = (permissionCode, isChecked) => {
    setFormData(prev => {
      let newPermissions;

      if (isChecked) {
        // Adding permission
        newPermissions = [...prev.permissions, permissionCode];

        // Auto-select view permission if selecting create/update/delete
        const actionTypes = ['create', 'update', 'delete'];
        const [category, action] = permissionCode.split('.');

        if (actionTypes.includes(action)) {
          const viewPermission = `${category}.view`;
          // Add view permission if it exists in available permissions and not already selected
          const viewExists = permissions.some(p => p.permission_code === viewPermission);
          if (viewExists && !newPermissions.includes(viewPermission)) {
            newPermissions.push(viewPermission);
          }
        }
      } else {
        // Removing permission
        newPermissions = prev.permissions.filter(p => p !== permissionCode);

        // If removing view permission, also remove all action permissions
        const [category, action] = permissionCode.split('.');
        if (action === 'view') {
          const actionPermissions = ['create', 'update', 'delete'].map(act => `${category}.${act}`);
          newPermissions = newPermissions.filter(p => !actionPermissions.includes(p));
        }
      }

      return {
        ...prev,
        permissions: [...new Set(newPermissions)] // Remove duplicates
      };
    });
  };

  const handleCategoryToggle = (category, isChecked) => {
    const categoryPermissions = groupedPermissions[category] || [];
    const categoryPermissionCodes = categoryPermissions.map(p => p.permission_code);

    setFormData(prev => ({
      ...prev,
      permissions: isChecked
        ? [...new Set([...prev.permissions, ...categoryPermissionCodes])]
        : prev.permissions.filter(p => !categoryPermissionCodes.includes(p))
    }));
  };

  // Helper function to check if a permission should be disabled
  const isPermissionDisabled = (permissionCode) => {
    const [category, action] = permissionCode.split('.');

    // Disable action permissions if view is not selected
    if (['create', 'update', 'delete'].includes(action)) {
      const viewPermission = `${category}.view`;
      return !formData.permissions.includes(viewPermission);
    }

    return false;
  };

  // Helper function to check if view permission is required (has dependent permissions)
  const isViewRequired = (permissionCode) => {
    const [category, action] = permissionCode.split('.');

    if (action === 'view') {
      const actionPermissions = ['create', 'update', 'delete'].map(act => `${category}.${act}`);
      return actionPermissions.some(perm => formData.permissions.includes(perm));
    }

    return false;
  };


  const handleSubmit = async (e) => {
    e.preventDefault();
    // console.log("form data = ", formData, originalData)
    const { isValid, firstErrorTab } = validate();
    if (!isValid) {
      if (firstErrorTab) {
        setActiveTab(firstErrorTab);
      }
      return;
    }

    let submitData;
    if (editingEmployee && originalData) {
      submitData = {};
      for (const key in formData) {
        if (key === 'password' && formData[key] === '') continue;
        if (['phone_number_extension', 'phone_number', 'is_verified', 'designations'].includes(key)) continue;
        if (JSON.stringify(formData[key]) !== JSON.stringify(originalData[key])) {
          submitData[key] = formData[key];
        }
      }

      // Map designations to user_role
      if (isPlatformProvider) {
        // console.log(formData.departments, originalData.departments)
        if (JSON.stringify(formData.departments) !== JSON.stringify(originalData.departments || [])) {
          // console.log("************")
          submitData.departments = formData.departments;
        }
        if (JSON.stringify(formData.designations) !== JSON.stringify(originalData.designations)) {
          submitData.user_role = formData.designations;
        }
      } else {
        if (JSON.stringify(formData.position) !== JSON.stringify(originalData.position)) {
          submitData.designation = formData.position;
        }
      }

      const phoneChanged =
        formData.phone_number_extension !== originalData.phone_number_extension ||
        formData.phone_number !== originalData.phone_number ||
        formData.is_verified !== originalData.is_verified;
      if (phoneChanged) {
        submitData.phone_numbers = {
          phone_number_extension: formData.phone_number_extension,
          phone_number: formData.phone_number,
          is_verified: formData.is_verified,
        };
      }
    } else {
      submitData = {
        ...formData,
        phone_numbers: {
          phone_number_extension: formData.phone_number_extension,
          phone_number: formData.phone_number,
          is_verified: formData.is_verified,
        },
      };
    }

    // Remove old keys we don't need
    if (isPlatformProvider) {
      submitData.departments = formData.departments;
      submitData.user_role = formData.designations;
    } else {
      submitData.designation = formData.position;
    }
    delete submitData.phone_number_extension;
    delete submitData.phone_number;
    delete submitData.is_verified;
    delete submitData.designations;
    // delete submitData.departments;

    // console.log('Submitting data:', submitData); // Debug log
    setLoading(true)
    await onSubmit(submitData);
    setLoading(false)
  };

  const deptOptions = departments.map((d) => ({
    value: d.department_id,
    label: d.dept_name,
  }));

  const availableDesigs = useMemo(() => {
    return departments
      .filter((dep) => formData.departments.includes(dep.department_id))
      .flatMap((dep) => dep.stages.map((stage) => ({ value: stage.stage_id, label: stage.stage_name })));
  }, [departments, formData.departments]);

  const onChangeDepts = (newDepts) => {
    const allowedDesigs = departments
      .filter(dep => newDepts.includes(dep.department_id))
      .flatMap(dep => dep.stages.map(stage => stage.stage_id));

    setFormData(prev => ({
      ...prev,
      departments: newDepts,
      designations: prev.designations.filter(d => allowedDesigs.includes(d))
    }));
  }

  const onChangeDesigs = (newDesigs) => {
    setFormData(prev => ({ ...prev, designations: newDesigs }));
  }

  // In your component:

  const handleAddressChange = (field, value) => {
    let finalValue = value;

    if (['city', 'state', 'street_address'].includes(field)) {
      const regex = /^[a-zA-Z0-9\s]*$/;
      if (!regex.test(value)) return;
    }

    if (field === 'postal_code') {
      const numericValue = value.replace(/[^0-9]/g, '');
      if (numericValue.length <= 6) {
        finalValue = numericValue;
        if (finalValue.length === 6) {
          getPinCodeData(finalValue).then(res => {
            if (res.success) {
              setFormData(prev => ({
                ...prev,
                address: {
                  ...prev.address,
                  city: res.city,
                  state: res.state
                }
              }));
            }
          }).catch(err => console.error("Pincode lookup failed", err));
        }
      } else {
        finalValue = numericValue.slice(0, 6);
      }
    }

    setFormData(prev => ({
      ...prev,
      address: {
        ...prev.address,
        [field]: finalValue
      }
    }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };


  useBodyScrollLock(isOpen);

  // Esc closes the form (unless a save is running)
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, loading, onClose]);

  // start from the Profile tab with a fresh permission search every time the form opens
  useEffect(() => {
    if (isOpen) {
      setPermQuery('');
      setOpenCats({});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const profileKeys = ['first_name', 'last_name', 'email', 'role', 'phone_number', 'street_address', 'city', 'state', 'country', 'postal_code', 'position'];
  const profileHasErrors = profileKeys.some(k => errors[k]);
  const isProviderAccount = userAccountDetails.account_type === account_type.platform_provider;
  const showPosition = userAccountDetails.account_type === account_type.partner || userAccountDetails.account_type === account_type.customer;
  const fullName = `${formData.first_name} ${formData.last_name}`.trim();
  const initials = `${(formData.first_name || '').trim()[0] || ''}${(formData.last_name || '').trim()[0] || ''}`.toUpperCase();

  const tabs = [
    { value: 'profile', label: 'Profile', icon: UserRound, alert: profileHasErrors },
    ...(isProviderAccount ? [{ value: 'permissions', label: 'Permissions', icon: ShieldCheck, count: formData.permissions.length }] : []),
    { value: 'credentials', label: 'Credentials', icon: KeyRound, alert: !!errors.password },
  ];

  // permissions tab: filter + accordion
  const pq = permQuery.trim().toLowerCase();
  const visibleGroups = Object.entries(groupedPermissions)
    .map(([category, list]) => [
      category,
      pq ? list.filter(p => `${p.permission_name} ${p.description || ''} ${p.permission_code}`.toLowerCase().includes(pq)) : list,
      list,
    ])
    .filter(([, shown]) => shown.length > 0);
  const isCatOpen = (cat, idx) => (pq ? true : openCats[cat] !== undefined ? openCats[cat] : idx === 0);
  const setAllCats = open => setOpenCats(Object.fromEntries(Object.keys(groupedPermissions).map(c => [c, open])));

  // password strength
  const pw = formData.password || '';
  const pwChecks = [
    { label: '8+ characters', met: pw.length >= 8 },
    { label: 'Lowercase letter', met: /[a-z]/.test(pw) },
    { label: 'Uppercase letter', met: /[A-Z]/.test(pw) },
    { label: 'Number or symbol', met: /[\d\W_]/.test(pw) },
  ];
  const pwScore = pwChecks.filter(c => c.met).length;
  const pwColor = pwScore <= 1 ? 'var(--bad)' : pwScore <= 3 ? 'var(--warn)' : 'var(--ok)';
  const pwLabel = !pw ? '' : pwScore <= 1 ? 'Weak' : pwScore <= 3 ? 'Almost there' : 'Strong';

  const errStyle = key => (errors[key] ? { borderColor: 'var(--bad)' } : undefined);

  return (
    <div
      className="tw-fixed tw-inset-0 tw-z-999 tw-flex tw-items-end tw-justify-center sm:tw-items-center sm:tw-p-4"
      style={{ background: 'rgba(8,14,28,.55)', backdropFilter: 'blur(6px)' }}
      onMouseDown={e => { if (e.target === e.currentTarget && !loading) onClose(); }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="emp-modal-title"
        initial={{ opacity: 0, y: 28, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="dx-card tw-flex tw-max-h-[96vh] tw-w-full tw-max-w-[880px] tw-flex-col tw-overflow-hidden tw-rounded-b-none tw-p-0 sm:tw-max-h-[92vh] sm:tw-rounded-b-[20px]"
        style={{ boxShadow: 'var(--shadow-pop)', background: 'var(--surface-2)' }}
      >
        {/* ---------- Header ---------- */}
        <div style={{ background: 'linear-gradient(120deg,var(--banner-a),var(--banner-b))', borderBottom: '1px solid var(--line)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '20px 24px 14px' }}>
            <span
              aria-hidden="true"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 50, height: 50, borderRadius: 18, flexShrink: 0, color: '#fff', fontSize: 18, fontWeight: 700, background: 'linear-gradient(135deg,#0a6cff,#7c5cff)', boxShadow: '0 10px 22px -10px rgba(10,108,255,.7)' }}
            >
              {initials || (editingEmployee ? <Pencil size={21} /> : <UserPlus size={22} />)}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h3 id="emp-modal-title" className="dx-title" style={{ fontSize: 18, fontWeight: 700 }}>
                {editingEmployee ? 'Edit employee' : 'Add new employee'}
              </h3>
              <p className="dx-text-2" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {fullName || (editingEmployee ? 'Update the details below' : 'Create a team member and set what they can access')}
              </p>
            </div>
            <button type="button" onClick={onClose} disabled={loading} className="dx-icon-btn" aria-label="Close"><X size={18} /></button>
          </div>
          <div style={{ padding: '0 24px 14px', overflowX: 'auto' }}>
            <Segmented layoutId="emp-form-tabs" ariaLabel="Form sections" value={activeTab} onChange={setActiveTab} options={tabs} />
          </div>
        </div>

        {/* ---------- Form ---------- */}
        <form onSubmit={handleSubmit} noValidate className="tw-flex tw-min-h-0 tw-flex-1 tw-flex-col">
          <div className="dx-scroll tw-min-h-0 tw-flex-1 tw-overflow-y-auto" style={{ padding: 20 }}>
            {activeTab === 'profile' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Personal */}
                <Section icon={UserRound} title="Personal details">
                  <div className="tw-grid tw-grid-cols-1 tw-gap-4 sm:tw-grid-cols-2">
                    <Field id="first_name" label="First name" required error={errors.first_name}>
                      <input id="first_name" name="first_name" type="text" placeholder="John" value={formData.first_name} onChange={handleChange} className="dx-input" style={errStyle('first_name')} autoComplete="given-name" />
                    </Field>
                    <Field id="last_name" label="Last name" required error={errors.last_name}>
                      <input id="last_name" name="last_name" type="text" placeholder="Doe" value={formData.last_name} onChange={handleChange} className="dx-input" style={errStyle('last_name')} autoComplete="family-name" />
                    </Field>
                    <Field id="email" label="Email address" required icon={Mail} error={errors.email} hint={editingEmployee ? "Email can't be changed after the account is created." : undefined} className="sm:tw-col-span-2">
                      <input id="email" name="email" type="email" placeholder="john@company.com" value={formData.email} onChange={handleChange} disabled={!!editingEmployee} className="dx-input" style={errStyle('email')} autoComplete="email" />
                    </Field>
                  </div>
                </Section>

                {/* Work */}
                <Section icon={Briefcase} title="Work">
                  <div className="tw-grid tw-grid-cols-1 tw-gap-4 sm:tw-grid-cols-2">
                    <Field id="role" label="Role" required error={errors.role}>
                      <NativeSelect id="role" name="role" value={formData.role} onChange={handleChange} error={errors.role}>
                        <option value="">Select role</option>
                        <option value="admin">Admin</option>
                        <option value="employee">Employee</option>
                      </NativeSelect>
                    </Field>

                    {showPosition && (
                      <Field id="position" label="Position" error={errors.position}>
                        <input id="position" name="position" type="text" placeholder="e.g. Procurement Manager" value={formData.position} onChange={handleChange} className="dx-input" style={errStyle('position')} />
                      </Field>
                    )}

                    {isPlatformProvider && (
                      <>
                        <Field label="Departments" icon={Building2} hint="Search and add one or more">
                          <MultiSelect
                            placeholder="Add a department"
                            options={deptOptions}
                            selected={formData.departments}
                            onSelect={v => onChangeDepts([...formData.departments, v])}
                            onRemove={v => onChangeDepts(formData.departments.filter(d => d !== v))}
                          />
                        </Field>
                        <Field label="Designations" icon={BadgeCheck} hint={formData.departments.length === 0 ? 'Pick a department first' : 'Stages from the selected departments'}>
                          <MultiSelect
                            placeholder={formData.departments.length === 0 ? 'Select a department first' : 'Add a designation'}
                            options={availableDesigs}
                            selected={formData.designations}
                            onSelect={v => onChangeDesigs([...formData.designations, v])}
                            onRemove={v => onChangeDesigs(formData.designations.filter(d => d !== v))}
                            disabled={formData.departments.length === 0}
                          />
                        </Field>
                      </>
                    )}
                  </div>
                </Section>

                {/* Contact */}
                <Section icon={Phone} title="Phone number">
                  <Field id="phone" label="Mobile" required error={errors.phone_number} hint={editingEmployee ? "Phone number can't be changed after the account is created." : undefined}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <div style={{ position: 'relative', width: 132, flexShrink: 0 }}>
                        <select
                          aria-label="Country code"
                          value={formData.phone_number_extension}
                          onChange={e => handlePhoneChange('phone_number_extension', e.target.value)}
                          disabled={!!editingEmployee}
                          className="dx-input"
                          style={{ paddingRight: 28 }}
                        >
                          {countryCodes.map(c => (
                            <option key={c.code} value={c.code}>{c.flag} +{c.code}</option>
                          ))}
                        </select>
                        <ChevronDown size={15} className="dx-text-3" style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                      </div>
                      <input
                        id="phone"
                        type="tel"
                        inputMode="numeric"
                        placeholder="10-digit number"
                        value={formData.phone_number}
                        onChange={e => handlePhoneChange('phone_number', e.target.value)}
                        disabled={!!editingEmployee}
                        className="dx-input"
                        style={{ flex: 1, minWidth: 0, ...errStyle('phone_number') }}
                        aria-label="Phone number"
                        autoComplete="tel-national"
                      />
                    </div>
                  </Field>
                </Section>

                {/* Address */}
                <Section icon={MapPin} title="Address" subtitle="Pincode fills city and state automatically">
                  <div className="tw-grid tw-grid-cols-1 tw-gap-4 sm:tw-grid-cols-6">
                    <Field id="street_address" label="Street address" required error={errors.street_address} className="sm:tw-col-span-4">
                      <input id="street_address" name="street_address" type="text" value={formData.address?.street_address || ''} onChange={e => handleAddressChange('street_address', e.target.value)} placeholder="House no., street, area" className="dx-input" style={errStyle('street_address')} autoComplete="street-address" />
                    </Field>
                    <Field id="country" label="Country" required error={errors.country} className="sm:tw-col-span-2">
                      <NativeSelect id="country" name="country" value={formData.address?.country || 'India'} onChange={e => handleAddressChange('country', e.target.value)} error={errors.country}>
                        <option value="">Select country</option>
                        {['United States', 'Canada', 'United Kingdom', 'Australia', 'Germany', 'France', 'India', 'Japan', 'Brazil', 'Mexico'].map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </NativeSelect>
                    </Field>
                    <Field id="postal_code" label="Pincode" required error={errors.postal_code} className="sm:tw-col-span-2">
                      <input id="postal_code" name="postal_code" type="text" inputMode="numeric" value={formData.address?.postal_code || ''} onChange={e => handleAddressChange('postal_code', e.target.value)} placeholder="302001" className="dx-input" style={errStyle('postal_code')} autoComplete="postal-code" />
                    </Field>
                    <Field id="city" label="City" required error={errors.city} className="sm:tw-col-span-2">
                      <input id="city" name="city" type="text" value={formData.address?.city || ''} onChange={e => handleAddressChange('city', e.target.value)} placeholder="City" className="dx-input" style={errStyle('city')} autoComplete="address-level2" />
                    </Field>
                    <Field id="state" label="State" required error={errors.state} className="sm:tw-col-span-2">
                      <input id="state" name="state" type="text" value={formData.address?.state || ''} onChange={e => handleAddressChange('state', e.target.value)} placeholder="State" className="dx-input" style={errStyle('state')} autoComplete="address-level1" />
                    </Field>
                  </div>
                </Section>
              </div>
            ) : activeTab === 'permissions' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', gap: 12, padding: '12px 14px', borderRadius: 14, background: 'var(--brand-soft)', border: '1px solid var(--brand-ring)' }}>
                  <Info size={18} style={{ color: 'var(--brand)', flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <p className="dx-title" style={{ fontSize: 13.5, fontWeight: 600 }}>Choose what this person can do. Switch a permission on to enable it.</p>
                    <p className="dx-text-2" style={{ fontSize: 12.5, marginTop: 2 }}>Turning on create, update or delete automatically enables view for that area.</p>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                  <div style={{ position: 'relative', flex: '1 1 240px' }}>
                    <Search size={15} className="dx-text-3" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    <input type="text" value={permQuery} onChange={e => setPermQuery(e.target.value)} placeholder="Search permissions…" className="dx-input" style={{ paddingLeft: 36, height: 40 }} aria-label="Search permissions" />
                  </div>
                  <span className="dx-chip">{formData.permissions.length} selected</span>
                  <button type="button" onClick={() => setAllCats(true)} className="dx-btn dx-btn-ghost dx-btn-sm">Expand all</button>
                  <button type="button" onClick={() => setAllCats(false)} className="dx-btn dx-btn-ghost dx-btn-sm">Collapse all</button>
                </div>

                {loadingPermissions ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {[0, 1, 2, 3].map(i => <div key={i} className="dx-skel" style={{ height: 58, animationDelay: `${i * 0.08}s` }} />)}
                  </div>
                ) : visibleGroups.length === 0 ? (
                  <div className="dx-text-3" style={{ textAlign: 'center', padding: '28px 0', fontSize: 14 }}>
                    {permissions.length === 0 ? 'No permissions available.' : 'No permissions match your search.'}
                  </div>
                ) : (
                  visibleGroups.map(([category, shown, all], idx) => {
                    const codes = all.map(p => p.permission_code);
                    const selectedCount = formData.permissions.filter(p => codes.includes(p)).length;
                    const allSelected = selectedCount === all.length;
                    const partial = selectedCount > 0 && !allSelected;
                    const open = isCatOpen(category, idx);
                    return (
                      <div key={category} style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px' }}>
                          <button
                            type="button"
                            onClick={() => setOpenCats(prev => ({ ...prev, [category]: !open }))}
                            aria-expanded={open}
                            style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, textAlign: 'left' }}
                          >
                            <ChevronRight size={17} className="dx-text-3" style={{ transition: 'transform .2s', transform: open ? 'rotate(90deg)' : 'none', flexShrink: 0 }} />
                            <span className="dx-title" style={{ fontSize: 15, fontWeight: 700, textTransform: 'capitalize' }}>{category}</span>
                            <span className="dx-chip" style={{ background: selectedCount ? 'var(--brand-soft)' : undefined }}>{selectedCount}/{all.length}</span>
                          </button>
                          <Switch
                            state={allSelected ? 'on' : partial ? 'partial' : 'off'}
                            onChange={() => handleCategoryToggle(category, !allSelected)}
                            label={`Toggle all ${category} permissions`}
                          />
                        </div>

                        <AnimatePresence initial={false}>
                          {open && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.22 }}
                              style={{ overflow: 'hidden' }}
                            >
                              <div className="tw-grid tw-grid-cols-1 tw-gap-2.5 md:tw-grid-cols-2" style={{ padding: 14, borderTop: '1px solid var(--line)', background: 'var(--surface-2)' }}>
                                {shown.map(permission => {
                                  const code = permission.permission_code;
                                  const isChecked = formData.permissions.includes(code);
                                  const isDisabled = isPermissionDisabled(code);
                                  const isRequired = isViewRequired(code);
                                  const [, action] = code.split('.');
                                  return (
                                    <div
                                      key={code}
                                      style={{
                                        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, padding: '10px 12px', borderRadius: 12,
                                        background: isChecked ? 'var(--brand-soft)' : 'var(--surface)',
                                        border: `1px solid ${isChecked ? 'var(--brand-ring)' : 'var(--line)'}`,
                                        opacity: isDisabled ? 0.55 : 1, transition: 'background .15s, border-color .15s',
                                      }}
                                    >
                                      <div style={{ minWidth: 0, flex: 1 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                          <span className="dx-title" style={{ fontSize: 13.5, fontWeight: 600 }}>{permission.permission_name}</span>
                                          {action === 'view' && <span className="dx-chip dx-chip-ok">Base</span>}
                                          {isRequired && <span className="dx-chip dx-chip-warn">Required</span>}
                                        </div>
                                        {permission.description && <p className="dx-text-3" style={{ fontSize: 12, marginTop: 3 }}>{permission.description}</p>}
                                        {isDisabled && <p style={{ fontSize: 12, marginTop: 3, color: 'var(--warn)', fontWeight: 600 }}>Enable view permission first</p>}
                                      </div>
                                      <Switch
                                        state={isChecked ? 'on' : 'off'}
                                        disabled={isDisabled}
                                        onChange={() => !isDisabled && handlePermissionChange(code, !isChecked)}
                                        label={permission.permission_name}
                                        small
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', gap: 12, padding: '12px 14px', borderRadius: 14, background: 'var(--warn-soft)', border: '1px solid var(--warn)' }}>
                  <Lock size={18} style={{ color: 'var(--warn)', flexShrink: 0, marginTop: 1 }} />
                  <p className="dx-title" style={{ fontSize: 13.5, fontWeight: 500 }}>These credentials are used for system login. Choose a secure password.</p>
                </div>

                <Section icon={KeyRound} title="Password">
                  <Field id="password" label="Password" required={!editingEmployee} error={errors.password} hint={editingEmployee ? 'Leave blank to keep the current password.' : undefined}>
                    <div style={{ position: 'relative' }}>
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        placeholder={editingEmployee ? 'Leave blank to keep current' : 'Enter password'}
                        value={formData.password}
                        onChange={handleChange}
                        className="dx-input"
                        style={{ paddingRight: 44, ...errStyle('password') }}
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="dx-icon-btn"
                        style={{ position: 'absolute', right: 5, top: '50%', transform: 'translateY(-50%)', width: 34, height: 34 }}
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </Field>

                  {/* strength meter */}
                  <div style={{ marginTop: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {[0, 1, 2, 3].map(i => (
                        <span key={i} style={{ flex: 1, height: 6, borderRadius: 999, background: i < pwScore ? pwColor : 'var(--surface-3)', transition: 'background .25s' }} />
                      ))}
                      <span style={{ width: 86, textAlign: 'right', fontSize: 12, fontWeight: 700, color: pw ? pwColor : 'var(--text-3)' }}>{pwLabel}</span>
                    </div>
                    <div className="tw-grid tw-grid-cols-1 tw-gap-2 sm:tw-grid-cols-2" style={{ marginTop: 12 }}>
                      {pwChecks.map(c => (
                        <span key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500, color: c.met ? 'var(--ok)' : 'var(--text-3)' }}>
                          {c.met ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                          {c.label}
                        </span>
                      ))}
                    </div>
                  </div>
                </Section>
              </div>
            )}
          </div>

          {/* ---------- Footer ---------- */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 20px', background: 'var(--surface)', borderTop: '1px solid var(--line)' }}>
            <p className="dx-text-3 tw-hidden sm:tw-block" style={{ fontSize: 12 }}>
              <span style={{ color: 'var(--bad)' }}>*</span> Required
              {(profileHasErrors || errors.password) && <span style={{ color: 'var(--bad)', fontWeight: 600, marginLeft: 12 }}>Some fields need attention</span>}
            </p>
            <div className="tw-flex tw-w-full tw-items-center tw-justify-end tw-gap-3 sm:tw-w-auto">
              <button type="button" disabled={loading} onClick={onClose} className="dx-btn dx-btn-ghost">Cancel</button>
              <button type="submit" disabled={loading} className="dx-btn dx-btn-primary" style={{ minWidth: 160 }}>
                {loading ? (
                  <>
                    <Loader2 size={16} className="dx-spin" />
                    {editingEmployee ? 'Updating…' : 'Adding…'}
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    {editingEmployee ? 'Update employee' : 'Add employee'}
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

export default EmployeeFormModal;

/* ------------------------------------------------------------------ */
/*  Small building blocks                                              */
/* ------------------------------------------------------------------ */

function Field({ id, label, required, icon: Icon, error, hint, children, className = '' }) {
  return (
    <div className={`tw-min-w-0 ${className}`}>
      {label && (
        <label htmlFor={id} className="dx-title" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
          {Icon && <Icon size={13} className="dx-text-3" />}
          {label}
          {required && <span style={{ color: 'var(--bad)' }}>*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6, fontSize: 12, fontWeight: 500, color: 'var(--bad)' }}>
          <AlertCircle size={12} style={{ flexShrink: 0 }} />
          {error}
        </p>
      ) : hint ? (
        <p className="dx-text-3" style={{ marginTop: 6, fontSize: 12 }}>{hint}</p>
      ) : null}
    </div>
  );
}

function Section({ icon: Icon, title, subtitle, children }) {
  return (
    <section style={{ borderRadius: 18, padding: 18, background: 'var(--surface)', border: '1px solid var(--line)' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, borderRadius: 10, background: 'var(--brand-soft)', color: 'var(--brand)' }}>
          <Icon size={15} />
        </span>
        <div>
          <h4 className="dx-title" style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.2 }}>{title}</h4>
          {subtitle && <p className="dx-text-3" style={{ fontSize: 12 }}>{subtitle}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

function NativeSelect({ id, name, value, onChange, error, disabled, children }) {
  return (
    <div style={{ position: 'relative' }}>
      <select id={id} name={name} value={value} onChange={onChange} disabled={disabled} aria-invalid={!!error} className="dx-input" style={{ paddingRight: 36, ...(error ? { borderColor: 'var(--bad)' } : null) }}>
        {children}
      </select>
      <ChevronDown size={16} className="dx-text-3" style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
    </div>
  );
}

/** Accessible toggle switch. state: 'on' | 'off' | 'partial' */
function Switch({ state, onChange, disabled, label, small }) {
  const w = small ? 38 : 44;
  const h = small ? 22 : 24;
  const knob = h - 6;
  const on = state === 'on';
  const partial = state === 'partial';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={partial ? 'mixed' : on}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      style={{
        position: 'relative', flexShrink: 0, width: w, height: h, borderRadius: 999, cursor: disabled ? 'not-allowed' : 'pointer',
        background: on ? 'var(--brand)' : partial ? 'var(--brand-ring)' : 'var(--line-strong)',
        transition: 'background .2s',
      }}
    >
      <span
        style={{
          position: 'absolute', top: 3, left: on ? w - knob - 3 : partial ? (w - knob) / 2 : 3, width: knob, height: knob, borderRadius: '50%', background: '#fff',
          boxShadow: '0 1px 3px rgba(0,0,0,.35)', transition: 'left .2s',
        }}
      />
    </button>
  );
}

/** Search-and-add multi select with removable chips. */
function MultiSelect({ placeholder, options, selected, onSelect, onRemove, disabled }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef();

  const filtered = options.filter(
    opt => !selected.includes(opt.value) && opt.label.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    if (!open) return;
    const handle = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <div style={{ position: 'relative' }}>
        <Search size={15} className="dx-text-3" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
        <input
          type="text"
          value={query}
          placeholder={placeholder}
          onChange={e => { setOpen(true); setQuery(e.target.value); }}
          onFocus={() => setOpen(true)}
          onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } if (e.key === 'Enter') { e.preventDefault(); if (filtered[0]) { onSelect(filtered[0].value); setQuery(''); } } }}
          disabled={disabled}
          className="dx-input"
          style={{ paddingLeft: 36, opacity: disabled ? 0.6 : 1 }}
        />
      </div>

      <AnimatePresence>
        {open && filtered.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="dx-pop dx-scroll"
            style={{ position: 'absolute', zIndex: 30, top: 'calc(100% + 6px)', left: 0, right: 0, maxHeight: 220, overflowY: 'auto', padding: 6, margin: 0, listStyle: 'none' }}
          >
            {filtered.map(opt => (
              <li
                key={opt.value}
                onClick={() => { setOpen(false); onSelect(opt.value); setQuery(''); }}
                className="hover:tw-bg-[var(--surface-3)]"
                style={{ padding: '8px 10px', borderRadius: 10, cursor: 'pointer', fontSize: 13.5, fontWeight: 500, color: 'var(--text)' }}
              >
                {opt.label}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      {selected.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {selected.map(value => {
            const opt = options.find(o => o.value === value);
            if (!opt) return null;
            return (
              <span key={value} className="dx-chip">
                {opt.label}
                <button type="button" onClick={() => onRemove(value)} aria-label={`Remove ${opt.label}`} style={{ display: 'flex', marginLeft: 2, opacity: 0.7 }}>
                  <X size={12} />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
