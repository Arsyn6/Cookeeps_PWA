"use client";

import { useState, useEffect } from 'react';
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import NavbarNotification from './NavbarNotification';
import { useOrderStore } from "@/store/useOrderStore";

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const user = useOrderStore((state) => state.user);
  const setUser = useOrderStore((state) => state.setUser);

  useEffect(() => {
    // Check initial session
    supabase.auth.getUser().then(({ data: { user } }) => 
      setUser(user)
    );

    // Listen for auth state changes (login / logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setIsOpen(false);
    router.push("/");
  };

  return (
    <nav className="rounded-b-xl h-nav-height bg-nav-bg flex items-center justify-between px-6 shadow-md w-full relative z-50">
      {/* Brand Logo */}
      <h1 
        className="text-nav-link text-xl font-bold text-shadow-md text-shadow-black/40 cursor-pointer" 
        onClick={() => router.push("/")}
      >
        Coo<span className="text-brand-action">Keeps</span>
      </h1>

      {/* Desktop Links & Actions */}
      <div className="hidden md:flex items-center gap-8">
        <ul className="flex gap-8 items-center">
          <li>
            <a href="/" className="text-nav-link hover:text-nav-link/70 transition-colors">Home</a>
          </li>
          
          {/* Hide Products and History if logged out */}
          {user && (
            <>
              <li>
                <a href="/Products" className="text-nav-link hover:text-nav-link/70 transition-colors">Products</a>
              </li>
              <li>
                <a href="/History" className="text-nav-link hover:text-nav-link/70 transition-colors">History</a>
              </li>
            </>
          )}
        </ul>

        {/* Desktop Sign Out */}
        {user && (
          <button 
            onClick={handleSignOut}
            className="text-nav-link hover:text-brand-action transition-colors border-b border-brand-action cursor-pointer"
          >
            Sign Out
          </button>
        )}
      </div>

      {/* Notification Bell & Mobile Menu Trigger */}
      <div className="flex items-center gap-4">
        {/* Hide Bell if logged out */}
        {user && <NavbarNotification />}

        <button 
          onClick={() => setIsOpen(!isOpen)}
          onTouchStart={(e) => {
            e.preventDefault(); 
            setIsOpen(!isOpen);
          }}
          className="md:hidden p-2 focus:outline-none cursor-pointer relative z-50"
          aria-label="Toggle Menu"
        >
          {isOpen ? (
            <img 
              src="/cross.svg" 
              alt="Close Menu" 
              className="h-6 w-6 object-contain" 
            />
          ) : (
            <img 
              src="/menu.svg" 
              alt="Open Menu" 
              className="h-6 w-6 object-contain invert brightness-200" 
            />
          )}
        </button>
      </div>
      
      {/* Mobile Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-[60px] left-0 w-full bg-nav-bg flex flex-col p-4 md:hidden shadow-lg z-[9999]">
          <a href="/" onClick={() => setIsOpen(false)} className="py-2 text-nav-link border-b border-gray-700">Home</a>
          
          {/* Hide mobile links and sign-out if logged out */}
          {user && (
            <>
              <a href="/Products" onClick={() => setIsOpen(false)} className="py-2 text-nav-link border-b border-gray-700">Products</a>
              <a href="/History" onClick={() => setIsOpen(false)} className="py-2 text-nav-link border-b border-gray-700 mb-2">History</a>
              <button 
                onClick={handleSignOut} 
                className="py-2 text-left text-xs text-red-400 hover:text-red-300 font-medium cursor-pointer"
              >
                Sign Out
              </button>
            </>
          )}
        </div>
      )} 
    </nav>
  );
}