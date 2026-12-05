import { Suspense } from "react";
import { LogoMark } from "@/components/icons";
import { StaticMapBackdrop } from "@/components/static-map";
import { LoginForm } from "./login-form";

function Gathering() {
  return (
    <svg aria-hidden="true" viewBox="0 0 390 220" className="w-full max-w-[390px]">
      <g fill="none" stroke="#FFF6EE" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" opacity="0.9">
        <path d="M44 30 C 110 40, 150 80, 196 112" />
        <path d="M350 60 C 300 80, 260 96, 218 112" />
        <path d="M310 185 C 280 160, 250 140, 214 128" />
      </g>
      <circle cx="44" cy="30" r="9" fill="#2563EB" stroke="#FFF6EE" strokeWidth="3" />
      <circle cx="350" cy="60" r="9" fill="#0F8A5F" stroke="#FFF6EE" strokeWidth="3" />
      <circle cx="310" cy="185" r="9" fill="#7C3AED" stroke="#FFF6EE" strokeWidth="3" />
      <circle cx="206" cy="120" r="38" fill="#FFF6EE" opacity="0.18" />
      <g transform="translate(182 96)">
        <path d="M24 3C15.7 3 9 9.7 9 18c0 11 15 27 15 27s15-16 15-27C39 9.7 32.3 3 24 3z" fill="#FFF6EE" />
        <path d="M17.5 10v5M19.5 10v5M21.5 10v5M17.5 15q2 2.6 4 0M19.5 17v10M28.5 18v9" stroke="#D8431A" strokeWidth="2" strokeLinecap="round" fill="none" />
        <ellipse cx="28.5" cy="13.5" rx="2.8" ry="3.8" fill="none" stroke="#D8431A" strokeWidth="2" />
      </g>
    </svg>
  );
}

export default function LoginPage() {
  return (
    <>
      <StaticMapBackdrop hero />
      <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-[max(env(safe-area-inset-top),16px)] pb-[max(env(safe-area-inset-bottom),24px)]">
        <div className="flex items-center gap-2.5 px-2 pt-6">
          <LogoMark size={30} pin="#2A130A" utensils="#FFB27A" />
          <span className="font-display text-xl font-extrabold tracking-tight text-kicap">Jumpa Sini</span>
        </div>
        <div className="flex flex-1 flex-col justify-center py-4">
          <Gathering />
        </div>
        <div className="flex flex-col gap-2.5 px-2 pb-6">
          <h1 className="font-display text-[54px] leading-[0.95] font-extrabold tracking-[-0.04em] text-santan">
            Jom, makan mana?
          </h1>
          <p className="max-w-[310px] text-base leading-snug font-semibold text-santan">
            Everyone drops where they&apos;re coming from. We find the spot that&apos;s fair for the whole geng.
          </p>
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
      </main>
    </>
  );
}
