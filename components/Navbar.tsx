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
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          /* Removed onTouchStart to allow normal touch-manipulation tap actions */
          className="md:hidden p-2 rounded-lg active:bg-brand-neutral/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-neutral cursor-pointer touch-manipulation relative z-50"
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

      {/* Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm transition-opacity md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
      
      {/* Mobile Drawer Menu (Replaces the absolute dropdown) */}
      <div 
        className={`fixed top-0 right-0 h-full w-64 bg-nav-bg flex flex-col p-6 md:hidden shadow-xl z-50 transition-transform duration-200 ease-in-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
        onClick={(e) => e.stopPropagation()} // Keeps clicks inside the drawer from closing it
      >
        {/* Added spacing at the top so links don't hide behind your close button */}
        <div className="h-16 flex items-center justify-end mb-4">
          {/* Spacer matching navbar height */}
        </div>

        <a href="/" 
          onClick={() => setIsOpen(false)} 
          className="py-3 text-nav-link border-b border-gray-700"
        >
          Home
        </a>
        
        {/* Hide mobile links and sign-out if logged out */}
        {user && (
          <>
            <a href="/Products" onClick={() => setIsOpen(false)} className="py-3 text-nav-link border-b border-gray-700">
              Products
            </a>
            <a href="/History" onClick={() => setIsOpen(false)} className="py-3 text-nav-link border-b border-gray-700">
              History
            </a>
            <button 
              onClick={() => {
                handleSignOut();
                setIsOpen(false);
              }} 
              className="py-3 text-left text-brand-action hover:text-brand-action border-b border-brand-action cursor-pointer touch-manipulation"
            >
              Sign Out
            </button>
          </>
        )}
      </div> 
    </nav>
  );
}
