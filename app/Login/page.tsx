import SingleUserAuthForm from '@/components/auth/AuthForm';

export default function LoginPage() {
  return (
    <main className="min-h-screen w-full flex items-center justify-center bg-brand-bg p-4">
      <SingleUserAuthForm />
    </main>
  );
}