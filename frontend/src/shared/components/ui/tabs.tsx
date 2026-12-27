import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as React from 'react';

import { cn } from '@/shared//lib/utils';

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn('flex flex-col gap-2', className)}
      {...props}
    />
  );
}

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        'bg-gray-100 text-gray-500 inline-flex h-10 w-fit max-w-full items-center justify-start overflow-x-auto scrollbar-hide rounded-lg p-1 cursor-pointer',
        'crew:h-12 crew:rounded-none crew:border-b crew:border-gray-200 crew:bg-transparent crew:p-0',
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "cursor-pointer text-gray-500 hover:text-gray-800 data-[state=active]:bg-white data-[state=active]:text-mega data-[state=active]:shadow-xs focus-visible:ring-ring/40 inline-flex h-full shrink-0 flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-3 py-1 text-sm font-semibold whitespace-nowrap transition-[color,background-color,box-shadow] focus-visible:ring-[3px] focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        'crew:rounded-none crew:border-0 crew:border-b-2 crew:border-transparent crew:text-[15px] crew:data-[state=active]:border-mega crew:data-[state=active]:bg-transparent crew:data-[state=active]:shadow-none crew:[&_svg]:hidden',
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn('flex-1 outline-none', className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
