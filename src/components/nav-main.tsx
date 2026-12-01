"use client";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { ChevronRightIcon } from "lucide-react";
import { IoIosSearch } from "react-icons/io";
import { FaBookBookmark } from "react-icons/fa6";

import type { NavMainItem } from "./app-sidebar";
import { Field } from "./ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./ui/input-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { Button } from "./ui/button";

type NavMainProps = {
  items: NavMainItem[];
  label?: string;
};

type NavSearchLabels = {
  placeholder: string;
  bookmarks: string;
};

type NavSearchProps = {
  labels: NavSearchLabels;
};

export function NavSearch({ labels }: NavSearchProps) {
  return (
    <div className="p-2 bg-sidebar sticky top-0 z-3 group-data-[collapsible=icon]:hidden">
      <Field>
        <InputGroup className="bg-background">
          <InputGroupInput
            type="search"
            placeholder={labels.placeholder}
            aria-label={labels.placeholder}
          />
          <InputGroupAddon align="inline-start">
            <IoIosSearch className="size-5" />
          </InputGroupAddon>
          <InputGroupAddon align="inline-end">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={labels.bookmarks}
                    className="text-neutral-500/60 data-[only-bookmarks='true']:text-amber-500"
                  >
                    <FaBookBookmark className="size-4" />
                  </Button>
                }
              />
              <TooltipContent>{labels.bookmarks}</TooltipContent>
            </Tooltip>
          </InputGroupAddon>
        </InputGroup>
      </Field>
    </div>
  );
}

export function NavMain({ items, label }: NavMainProps) {
  return (
    <SidebarGroup>
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarMenu>
        {items.map((item) => (
          <Collapsible
            key={item.title}
            defaultOpen={item.isActive}
            className="group/collapsible"
            render={<SidebarMenuItem />}
          >
            <CollapsibleTrigger
              render={<SidebarMenuButton tooltip={item.title} />}
            >
              {item.icon}
              <span>{item.title}</span>
              <ChevronRightIcon className="ms-auto transition-transform duration-200 group-data-open/collapsible:rotate-90 rtl:-scale-x-100 rtl:group-data-open/collapsible:-rotate-90" />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarMenuSub>
                {item.items?.map((subItem) => (
                  <SidebarMenuSubItem key={subItem.title}>
                    <SidebarMenuSubButton render={<a href={subItem.url} />}>
                      <span>{subItem.title}</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                ))}
              </SidebarMenuSub>
            </CollapsibleContent>
          </Collapsible>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}

export type { NavMainProps, NavSearchLabels, NavSearchProps };
