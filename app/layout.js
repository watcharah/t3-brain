import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/ibm-plex-sans-thai/thai-500.css";
import "@fontsource/ibm-plex-sans-thai/thai-600.css";
import "./style.css";
export const metadata = { title: "T3 Brain · ภาพรวม" };
export default function Layout({ children }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
