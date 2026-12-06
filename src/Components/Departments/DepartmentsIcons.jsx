import React from 'react'

import {
    LayoutGrid, DraftingCompass,
    FileStack, Warehouse, Truck, ShoppingCart, Calculator, Factory,
    ClipboardCheck, UserCog, Package, BarChart2,
    Building2
} from 'lucide-react';

const DepartmentsIcons = ({ deptName }) => {

    const departmentIcons = {
        'Project Initialization': <LayoutGrid className="tw-h-5 tw-w-5 tw-text-blue-600" />,
        'Design Engineering': <DraftingCompass className="tw-h-5 tw-w-5 tw-text-purple-600" />,
        'Detail Engineering': <FileStack className="tw-h-5 tw-w-5 tw-text-indigo-600" />,
        'Nesting Phase': <Warehouse className="tw-h-5 tw-w-5 tw-text-amber-600" />,
        'Logistics Phase 1': <Truck className="tw-h-5 tw-w-5 tw-text-teal-600" />,
        'Purchase (2.H)': <ShoppingCart className="tw-h-5 tw-w-5 tw-text-orange-600" />,
        'Accounts': <Calculator className="tw-h-5 tw-w-5 tw-text-green-600" />,
        'Quality & Production': <Factory className="tw-h-5 tw-w-5 tw-text-red-600" />,
        'Logistics Phase 2': <Truck className="tw-h-5 tw-w-5 tw-text-cyan-600" />,
        'Project Manager - Onsite': <ClipboardCheck className="tw-h-5 tw-w-5 tw-text-blue-600" />,
        'Final Handover - DOSSIER': <FileStack className="tw-h-5 tw-w-5 tw-text-violet-600" />,
        'GM Engineering': <UserCog className="tw-h-5 tw-w-5 tw-text-gray-600" />,
        'Store Manager': <Package className="tw-h-5 tw-w-5 tw-text-yellow-600" />,
        'Sales': <BarChart2 className="tw-h-5 tw-w-5 tw-text-pink-600" />
    };

    /* ------------------------- Icon map -------------------------------- */
    const getIcon = name => departmentIcons[name] || <Building2 className="tw-h-5 tw-w-5 tw-text-blue-600" />;

    return (
        <>
            {getIcon(deptName)}
        </>
    )
}

export default DepartmentsIcons