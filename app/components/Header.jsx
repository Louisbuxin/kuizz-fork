import Logo from "./Logo.jsx";

export default function Header({ children }) {
  return (
    <header className="topbar">
      <Logo />
      <span className="flex-spacer" />
      {children}
    </header>
  );
}
