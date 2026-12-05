import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-[85dvh] flex-col justify-center gap-8">
      <div>
        <div className="mb-3 text-5xl">📍</div>
        <h1 className="text-3xl font-bold tracking-tight">Jumpa Sini</h1>
        <p className="mt-1 text-muted">Where should we eat? Somewhere fair for everyone.</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
