/**
 * User and System Roles
 */

export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
  SYSTEM = 'system',
}

export enum Permission {
  // Project permissions
  PROJECT_CREATE = 'project:create',
  PROJECT_READ = 'project:read',
  PROJECT_UPDATE = 'project:update',
  PROJECT_DELETE = 'project:delete',
  
  // Agent permissions
  AGENT_EXECUTE = 'agent:execute',
  AGENT_CONFIGURE = 'agent:configure',
  
  // Admin permissions
  USER_MANAGE = 'user:manage',
  SYSTEM_CONFIGURE = 'system:configure',
  AUDIT_VIEW = 'audit:view',
  
  // Marketplace permissions
  PLUGIN_SUBMIT = 'plugin:submit',
  PLUGIN_APPROVE = 'plugin:approve',
  PLUGIN_INSTALL = 'plugin:install',
}

/**
 * Role to Permissions Mapping
 */
export const RolePermissions: Record<UserRole, Permission[]> = {
  [UserRole.USER]: [
    Permission.PROJECT_CREATE,
    Permission.PROJECT_READ,
    Permission.PROJECT_UPDATE,
    Permission.PROJECT_DELETE,
    Permission.AGENT_EXECUTE,
    Permission.PLUGIN_SUBMIT,
    Permission.PLUGIN_INSTALL,
  ],
  [UserRole.ADMIN]: [
    ...Object.values(Permission),
  ],
  [UserRole.SYSTEM]: [
    ...Object.values(Permission),
  ],
};

/**
 * Check if a role has a specific permission
 */
export function hasPermission(role: UserRole, permission: Permission): boolean {
  return RolePermissions[role]?.includes(permission) || false;
}

/**
 * Check if a role has all of the specified permissions
 */
export function hasAllPermissions(role: UserRole, permissions: Permission[]): boolean {
  const rolePerms = RolePermissions[role] || [];
  return permissions.every(perm => rolePerms.includes(perm));
}

/**
 * Check if a role has any of the specified permissions
 */
export function hasAnyPermission(role: UserRole, permissions: Permission[]): boolean {
  const rolePerms = RolePermissions[role] || [];
  return permissions.some(perm => rolePerms.includes(perm));
}
