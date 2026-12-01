import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectUser } from '../../features/auth/authSlice';
import { loadServerCart, pushCart, selectCartItems } from '../../features/cart/cartSlice';

export default function CartSync() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const items = useAppSelector(selectCartItems);
  const ready = useRef(false);
  const customerId = user && user.role === 'customer' && !user.mustChangePassword ? user._id : null;

  useEffect(() => {
    ready.current = false;
    if (!customerId) return;
    dispatch(loadServerCart()).then(() => {
      ready.current = true;
    });
  }, [dispatch, customerId]);

  useEffect(() => {
    if (!customerId || !ready.current) return undefined;
    const timer = setTimeout(() => dispatch(pushCart(items)), 600);
    return () => clearTimeout(timer);
  }, [dispatch, customerId, items]);

  return null;
}
