import React from 'react';

const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
      <p>
        &copy; {currentYear} LATAM IA · Universal MCP Client (Bring Your Own Token). Open-source by{' '}
        <a
          href="https://christopheroreagalleta.is-a.dev/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#173A82] hover:underline"
        >
          Christopher Orea
        </a>
        .
      </p>
    </footer>
  );
};

export default Footer;
