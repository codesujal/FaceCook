export default function Avatar({ user, size = 38, onClick }) {
  const initials = `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`.toUpperCase() || '?';
  const style = { width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.38)) };

  if (user?.avatar_url) {
    return (
      <img
        src={user.avatar_url}
        alt={user.username || 'Avatar'}
        className={`avatar-img ${onClick ? 'clickable' : ''}`}
        style={style}
        onClick={onClick}
      />
    );
  }

  return (
    <div
      className={`avatar-fallback ${onClick ? 'clickable' : ''}`}
      style={style}
      onClick={onClick}
      aria-label={user?.username || 'Avatar'}
    >
      {initials}
    </div>
  );
}
