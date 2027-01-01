"use client";

import { LANDING_FOOTER_PAD, LANDING_GUTTERS } from "@/components/landing/_section";

export function Footer() {
  return (
    <footer className="relative bg-cosmos overflow-hidden" style={{ borderTop: "1px solid var(--border-1)" }}>
      <div className={`${LANDING_GUTTERS} ${LANDING_FOOTER_PAD} relative`}>
        <div className="flex justify-center gap-4 sm:gap-5 mb-[clamp(2.5rem,5vw,4rem)]">
          <SocialIcon label="Bountixx on GitHub" href="https://github.com/BOUNTIXX">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
            </svg>
          </SocialIcon>
        </div>

        <div
          className="flex flex-col items-center justify-center gap-4 sm:gap-5 pt-[clamp(2rem,4vw,3rem)] text-center"
          style={{ borderTop: "1px solid var(--border-1)" }}
        >
          <p className="font-mono text-[10px] text-haze-3">© {new Date().getFullYear()} Bountixx. All rights reserved.</p>
          <p className="text-xs text-haze-3">Built for champions</p>
        </div>
      </div>
    </footer>
  );
}

function SocialIcon({ label, href, children }: { label: string; href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      aria-label={label}
      className="cursor-target w-9 h-9 flex items-center justify-center rounded-full transition-colors duration-150"
      style={{ border: "1px solid var(--border-1)", color: "var(--haze-3)" }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.color = "var(--haze)";
        (e.currentTarget as HTMLElement).style.borderColor = "var(--haze-3)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.color = "var(--haze-3)";
        (e.currentTarget as HTMLElement).style.borderColor = "var(--border-1)";
      }}
    >
      {children}
    </a>
  );
}
