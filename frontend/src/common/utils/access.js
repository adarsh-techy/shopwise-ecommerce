export const can = (user, permission) => Boolean(user && user.permissions && user.permissions.includes(permission));
export const isStaff = (user) => Boolean(user && user.permissions && user.permissions.length > 0);
