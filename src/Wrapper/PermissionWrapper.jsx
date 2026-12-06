// components/PermissionWrapper.jsx

import { useRecoilValue } from 'recoil';
import { userRoleState, userPermissionsState, userAccountState } from '../State/User';
import { canPerform } from '../Utils/permissions';

/**
 * Wrap any element and enforce permission checks based on a key.
 * - keyName: string → looks up the real permission code
*/


export default function PermissionWrapper({
    keyName,
    children
}) {
    const userRole = useRecoilValue(userRoleState);
    const userPermissions = useRecoilValue(userPermissionsState);
    const userAccountDetails = useRecoilValue(userAccountState)

    // console.log(keyName)

    // Look up the real permission code
    const requiredPermission = keyName;
    if (!requiredPermission) {
        console.warn(`Permission key "${keyName}" not found in permissionMap.`);
    }

    const allowed = canPerform(
        userAccountDetails,
        userRole,
        userPermissions,
        requiredPermission ? [requiredPermission] : []
    );

    // console.log(allowed, userPermissions, requiredPermission)

    // Hide unauthorized by default
    if (!allowed) {
        return null;
    }

    // Otherwise render as-is
    return children;
}

