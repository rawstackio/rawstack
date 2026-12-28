import * as React from 'react';
import { IconDashboard, IconPhoto, IconUsers } from '@tabler/icons-react';

import { NavMain } from '@/components/layout/nav-main.tsx';
import { NavUser } from '@/components/layout/nav-user.tsx';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
} from '@/components/ui/sidebar.tsx';
import { useAuth } from '@/lib/context/auth-context';
import Logo from '@/components/layout/logo.tsx';

const navigation = [
  {
    title: 'Dashboard',
    url: '/',
    icon: IconDashboard,
  },
  {
    title: 'Users',
    url: '/users',
    icon: IconUsers,
  },
  {
    title: 'Media',
    url: '/media',
    icon: IconPhoto,
  },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user } = useAuth();
  const items = user?.isAdmin ? navigation : navigation.filter((item) => item.url !== '/media');

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <div className={'px-2 block'}>
              <Logo />
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={items} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
