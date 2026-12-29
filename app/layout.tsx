import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/fredoka/latin-500.css";
import "./style.css";
export const metadata = {
  manifest: "/manifest.webmanifest",
  title: "Hungry Mouse",
  description:
    "Sneak through the midnight kitchen and steal ten pieces of cheese.",
  icons: { icon: "/icon.png" },
};
export const viewport = { themeColor: "#0b112c" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
