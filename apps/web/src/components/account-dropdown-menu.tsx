'use client';

import * as React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import Link from 'next/link';
import Logout from '@/components/icon/items/logout';
import Settings from '@/components/icon/items/settings';
import { useAuth } from '@/lib/context/auth-context';
import { usePathname, useRouter } from 'next/navigation';

const PROTECTED_ROUTES = ['/account'];

export function AccountDropdownMenu() {
  const { logout, user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    if (PROTECTED_ROUTES.some((route) => pathname.startsWith(route))) {
      router.replace('/');
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="rounded-full focus-visible:outline-2" aria-label="Account menu">
          <Avatar>
            {user?.avatar?.previewUrl && <AvatarImage className="object-cover" src={user.avatar.previewUrl} alt="" />}
            <AvatarFallback>{user?.email.slice(0, 2).toUpperCase() ?? 'RS'}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem>
          <Link href={'/account'} className={'flex items-center gap-1.5'}>
            <Settings /> Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleLogout}>
          <Logout /> Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
