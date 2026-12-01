export const isAdmin = (user) => Boolean(user && user.role === 'admin');
