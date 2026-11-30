import Header from "./Header.jsx";

function Home({ user, onSignOut }) {
  return (
    <main className="app">
      <Header
        titleId="home-title"
        title={`Welcome, ${user.username}`}
        description="Your account is ready."
        onSignOut={onSignOut}
      />
    </main>
  );
}

export default Home;