import { useNavigate } from 'react-router-dom';

export default function LogoutButton({ className = '' }) {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('velvetUser');
    navigate('/auth');
    window.location.reload();
  };

  return (
    <button
      onClick={handleLogout}
      className={`text-stone-400 hover:text-red-500 text-xs uppercase tracking-wider transition-colors ${className}`}
    >
      Se déconnecter
    </button>
  );
}