"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Menu, X, LogOut, ChevronDown } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";

export default function Header() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const { user, signOut } = useAuth();

  const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);
  const closeMobileMenu = () => setIsMobileMenuOpen(false);
  const toggleDropdown = () => setIsDropdownOpen(!isDropdownOpen);
  const closeDropdown = () => setIsDropdownOpen(false);

  return (
    <nav className="sticky top-0 z-50 flex items-center justify-between border-b border-gray-200 bg-[#FAF7F2] px-4 py-2">
      <div className="flex-shrink-0">
        <Link href="/" className="font-medium">
          <Image src="/v1-logo.png" alt="V1 Logo" width={32} height={32} className="h-8 w-auto" />
        </Link>
      </div>
      <div className="hidden items-center justify-end space-x-6 md:flex">
        <Link href="https://v1michigan.com/apply?utm_source=website" prefetch={false} className="text-sm text-gray-700 hover:text-black">Product Studio</Link>
        <Link href="/startupweek" prefetch={false} className="text-sm text-gray-700 hover:text-black">Startup Week</Link>
        <Link href="https://v1michigan.com/ship-it" prefetch={false} className="text-sm text-gray-700 hover:text-black">Ship-it</Link>
        <Link href="https://v1michigan.com/events" prefetch={false} className="text-sm text-gray-700 hover:text-black">Events</Link>
        <Link href="/store" className="text-sm text-gray-700 hover:text-black">Store</Link>
        <Link href="/projects" className="text-sm text-gray-700 hover:text-black">Projects</Link>
        <Link href="/writings" className="text-sm text-gray-700 hover:text-black">Writings</Link>
        <Link href="https://v1michigan.com/recruiting?utm_source=website" prefetch={false} className="text-sm text-gray-700 hover:text-black">Resources</Link>
        {user ? (
          <div className="flex items-center space-x-4">
            {user.user_metadata?.avatar_url ? <img src={user.user_metadata.avatar_url} alt="Profile" className="h-8 w-8 rounded-full" /> : <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-300"><span className="text-xs text-gray-600">{user.email?.charAt(0).toUpperCase()}</span></div>}
            <button onClick={signOut} className="inline-flex items-center rounded-md bg-gray-600 px-3 py-1.5 text-xs text-white hover:bg-gray-700"><LogOut className="mr-1.5 h-3.5 w-3.5" />Sign Out</button>
          </div>
        ) : (
          <div className="relative">
            <button onClick={toggleDropdown} className="inline-flex items-center rounded-md bg-gray-800 px-3 py-1.5 text-xs text-white hover:bg-gray-700">Get Involved<ChevronDown className="ml-1.5 h-3.5 w-3.5" /></button>
            {isDropdownOpen && <div className="absolute right-0 z-50 mt-2 w-48 rounded-md border border-gray-200 bg-white shadow-lg"><div className="py-1">
              <Link href="https://v1michigan.com/slack?utm_source=website" prefetch={false} className="mx-2 my-1 flex items-center rounded-md bg-[#4A154B] px-4 py-2 text-sm text-white hover:bg-[#3a0f3c]" onClick={closeDropdown}>Join Slack!<ArrowRight className="ml-auto h-3.5 w-3.5 -rotate-45" /></Link>
              <Link href="https://tally.so/r/WOb4VR" prefetch={false} className="mx-2 my-1 flex items-center rounded-md bg-gray-800 px-4 py-2 text-sm text-white hover:bg-gray-700" onClick={closeDropdown}>Join us!<ArrowRight className="ml-auto h-3.5 w-3.5 -rotate-45" /></Link>
            </div></div>}
          </div>
        )}
      </div>
      <div className="md:hidden">
        <button onClick={toggleMobileMenu} className="p-2 text-gray-700 hover:text-black" aria-expanded={isMobileMenuOpen} aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}>
          {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {isMobileMenuOpen && (
        <div className="absolute left-0 right-0 top-full z-40 border-b border-gray-200 bg-[#FAF7F2] md:hidden">
          <div className="space-y-2 px-4 py-2">
            <Link href="https://v1michigan.com/apply?utm_source=website" prefetch={false} className="block py-2 text-sm text-gray-700 hover:text-black" onClick={closeMobileMenu}>Product Studio</Link>
            <Link href="/startupweek" className="block py-2 text-sm text-gray-700 hover:text-black" onClick={closeMobileMenu}>Startup Week</Link>
            <Link href="https://v1michigan.com/ship-it" prefetch={false} className="block py-2 text-sm text-gray-700 hover:text-black" onClick={closeMobileMenu}>Ship-it</Link>
            <Link href="https://v1michigan.com/events" className="block py-2 text-sm text-gray-700 hover:text-black" onClick={closeMobileMenu}>Events</Link>
            <Link href="/store" className="block py-2 text-sm text-gray-700 hover:text-black" onClick={closeMobileMenu}>Store</Link>
            <Link href="/projects" className="block py-2 text-sm text-gray-700 hover:text-black" onClick={closeMobileMenu}>Projects</Link>
            <Link href="/writings" className="block py-2 text-sm text-gray-700 hover:text-black" onClick={closeMobileMenu}>Writings</Link>
            <Link href="https://v1michigan.com/recruiting?utm_source=website" prefetch={false} className="block py-2 text-sm text-gray-700 hover:text-black" onClick={closeMobileMenu}>Resources</Link>
            {user ? (
              <div className="border-t py-2">
                <div className="mb-2 flex items-center space-x-2">
                  {user.user_metadata?.avatar_url ? <img src={user.user_metadata.avatar_url} alt="Profile" className="h-6 w-6 rounded-full" /> : <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-300"><span className="text-xs text-gray-600">{user.email?.charAt(0).toUpperCase()}</span></div>}
                </div>
                <button onClick={() => { signOut(); closeMobileMenu(); }} className="block text-sm text-gray-700 hover:text-black">Sign Out</button>
              </div>
            ) : (
              <div className="border-t py-2">
                <div className="mb-2 text-sm font-medium text-gray-700">Get Involved</div>
                <div className="inline-flex flex-col space-y-2">
                  <Link href="https://v1michigan.com/slack?utm_source=website" prefetch={false} className="inline-flex w-full items-center gap-4 rounded-md bg-[#4A154B] px-3 py-1.5 text-xs text-white hover:bg-[#3a0f3c]" onClick={closeMobileMenu}>Join Slack!<ArrowRight className="ml-auto h-3.5 w-3.5 -rotate-45" /></Link>
                  <Link href="https://tally.so/r/WOb4VR" prefetch={false} className="inline-flex w-full items-center gap-4 rounded-md bg-gray-800 px-3 py-1.5 text-xs text-white hover:bg-gray-700" onClick={closeMobileMenu}>Join us!<ArrowRight className="ml-auto h-3.5 w-3.5 -rotate-45" /></Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
