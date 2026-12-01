function Header({
  title,
  description,
  eyebrow = "SecureVault",
  titleId,
  onSignOut,
  isSigningOut = false,
}) {
  return (
    <header
      className={`app__header${onSignOut ? " app__header--with-action" : ""}`}
    >
      {onSignOut && (
        <div className="app__header-actions">
          <button
            className="header-signout"
            type="button"
            onClick={onSignOut}
            disabled={isSigningOut}
          >
            {isSigningOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      )}
      <p className="app__eyebrow">{eyebrow}</p>
      <h1 id={titleId}>{title}</h1>
      {description && <p className="app__description">{description}</p>}
    </header>
  );
}

export default Header;
