import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { addItem } from '../features/cart/cartSlice';
import { selectUser } from '../features/auth/authSlice';

export const useAppDispatch = useDispatch;
export const useAppSelector = useSelector;

export function useAddToCart() {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const navigate = useNavigate();
  const location = useLocation();

  return (product, qty = 1) => {
    if (!user) {
      navigate('/login', {
        state: { from: location.pathname + location.search, pendingAdd: { product, qty } },
      });
      return false;
    }
    dispatch(addItem({ product, qty }));
    return true;
  };
}
