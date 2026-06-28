import "./globals.css";

export const metadata = {
  title: "The NextGen Agents",
  description: "AI Product Feasibility & Market Intelligence Agent — evaluate product ideas with scored, evidence-backed analysis.",
};

// Apply the saved theme before first paint to avoid a flash.
const themeScript = `
(function(){try{
  var t = localStorage.getItem('ai-assistant.theme.v1') || 'light';
  document.documentElement.setAttribute('data-theme', t);
}catch(e){}})();
`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="light">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
