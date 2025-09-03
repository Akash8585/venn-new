import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";

// Define the unified type for sidebar theme colors
export interface SidebarThemeColors {
  bg: string;
  bgHover: string;
  bgActive: string;
  text: string;
  textMuted: string;
  border: string;
  iconColors: {
    default: string;
    inbox: string;
    promotions: string;
    social: string;
    labels: string;
    starred: string;
    calendar: string;
    github: string;
  };
  count: {
    bg: string;
    text: string;
  };
  headingText: string;
}

// Default theme values
const darkTheme: SidebarThemeColors = {
  bg: 'bg-[#191919]',
  bgHover: 'hover:bg-[#303030]',
  bgActive: 'bg-[#2F3336]',
  text: 'text-[#EBEBEB]',
  textMuted: 'text-[#999999]',
  border: 'border-[#303030]',
  iconColors: {
    default: 'text-[#999999]',
    inbox: 'text-red-500',
    promotions: 'text-purple-500',
    social: 'text-blue-500',
    labels: 'text-green-500',
    starred: 'text-yellow-500',
    calendar: 'text-orange-500',
    github: 'text-gray-500',
  },
  count: {
    bg: 'bg-[#5A5E63]',
    text: 'text-white',
  },
  headingText: 'text-white',
};

const lightTheme: SidebarThemeColors = {
  bg: 'bg-white',
  bgHover: 'hover:bg-gray-100',
  bgActive: 'bg-gray-200',
  text: 'text-gray-900',
  textMuted: 'text-gray-500',
  border: 'border-gray-200',
  iconColors: {
    default: 'text-gray-500',
    inbox: 'text-red-500',
    promotions: 'text-purple-500',
    social: 'text-blue-500',
    labels: 'text-green-500',
    starred: 'text-yellow-500',
    calendar: 'text-orange-500',
    github: 'text-gray-500',
  },
  count: {
    bg: 'bg-gray-200',
    text: 'text-gray-700',
  },
  headingText: 'text-black',
};

const notionLightTheme: SidebarThemeColors = {
  bg: 'bg-[#F7F7F5]',
  bgHover: 'hover:bg-[#EFEFED]',
  bgActive: 'bg-[#EBEBEA]',
  text: 'text-[#37352F]',
  textMuted: 'text-[#6B6B6A]',
  border: 'border-[#E9E9E8]',
  iconColors: {
    default: 'text-[#6B6B6A]',
    inbox: 'text-red-500',
    promotions: 'text-purple-500',
    social: 'text-blue-500',
    labels: 'text-green-500',
    starred: 'text-yellow-500',
    calendar: 'text-orange-500',
    github: 'text-gray-500',
  },
  count: {
    bg: 'bg-[#E9E9E8]',
    text: 'text-[#37352F]',
  },
  headingText: 'text-[#37352F]',
};

const notionDarkTheme: SidebarThemeColors = {
  bg: 'bg-[#202020]',
  bgHover: 'hover:bg-[#303030]',
  bgActive: 'bg-[#2F3336]',
  text: 'text-[#EBEBEB]',
  textMuted: 'text-[#999999]',
  border: 'border-[#303030]',
  iconColors: {
    default: 'text-[#999999]',
    inbox: 'text-red-500',
    promotions: 'text-purple-500',
    social: 'text-blue-500',
    labels: 'text-green-500',
    starred: 'text-yellow-500',
    calendar: 'text-orange-500',
    github: 'text-gray-500',
  },
  count: {
    bg: 'bg-[#5A5E63]',
    text: 'text-white',
  },
  headingText: 'text-[#EBEBEB]',
};

// Midnight theme
const midnightTheme: SidebarThemeColors = {
  bg: 'bg-[#1e293b]',
  bgHover: 'hover:bg-[#334155]',
  bgActive: 'bg-[#334155]',
  text: 'text-[#f8fafc]',
  textMuted: 'text-[#94a3b8]',
  border: 'border-[#334155]',
  iconColors: {
    default: 'text-[#94a3b8]',
    inbox: 'text-red-500',
    promotions: 'text-purple-500',
    social: 'text-blue-500',
    labels: 'text-green-500',
    starred: 'text-yellow-500',
    calendar: 'text-orange-500',
    github: 'text-gray-500',
  },
  count: {
    bg: 'bg-[#334155]',
    text: 'text-[#f8fafc]',
  },
  headingText: 'text-[#f8fafc]',
};

// Forest theme
const forestTheme: SidebarThemeColors = {
  bg: 'bg-[#253228]',
  bgHover: 'hover:bg-[#3a4d3f]',
  bgActive: 'bg-[#3a4d3f]',
  text: 'text-[#ecf1ed]',
  textMuted: 'text-[#a7b2a9]',
  border: 'border-[#3a4d3f]',
  iconColors: {
    default: 'text-[#a7b2a9]',
    inbox: 'text-red-400',
    promotions: 'text-purple-400',
    social: 'text-blue-400',
    labels: 'text-green-400',
    starred: 'text-yellow-400',
    calendar: 'text-orange-400',
    github: 'text-gray-400',
  },
  count: {
    bg: 'bg-[#3a4d3f]',
    text: 'text-[#ecf1ed]',
  },
  headingText: 'text-[#ecf1ed]',
};

// Autumn theme
const autumnTheme: SidebarThemeColors = {
  bg: 'bg-[#f8edeb]',
  bgHover: 'hover:bg-[#f2d0a4]',
  bgActive: 'bg-[#f2d0a4]',
  text: 'text-[#4b3832]',
  textMuted: 'text-[#7c6258]',
  border: 'border-[#f2d0a4]',
  iconColors: {
    default: 'text-[#7c6258]',
    inbox: 'text-red-600',
    promotions: 'text-purple-600',
    social: 'text-blue-600',
    labels: 'text-green-600',
    starred: 'text-yellow-600',
    calendar: 'text-orange-600',
    github: 'text-gray-600',
  },
  count: {
    bg: 'bg-[#f2d0a4]',
    text: 'text-[#4b3832]',
  },
  headingText: 'text-[#4b3832]',
};

// Get the appropriate theme based on the current theme
export function useSidebarTheme() {
  const { theme } = useTheme();
  const [colors, setColors] = useState<SidebarThemeColors>(darkTheme);
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);
  
  useEffect(() => {
    if (!mounted) return;
    
    switch (theme) {
      case 'light':
        setColors(lightTheme);
        break;
      case 'dark':
        setColors(darkTheme);
        break;
      case 'notion-light':
        setColors(notionLightTheme);
        break;
      case 'notion-dark':
        setColors(notionDarkTheme);
        break;
      case 'midnight':
        setColors(midnightTheme);
        break;
      case 'forest':
        setColors(forestTheme);
        break;
      case 'autumn':
        setColors(autumnTheme);
        break;
      default:
        // Default to dark theme if system or unrecognized
        setColors(darkTheme);
    }
  }, [theme, mounted]);
  
  // Helper function to get icon color based on item title
  const getIconColor = (title: string): string => {
    if (!mounted) return '';
    
    switch (title) {
      case 'Inbox':
        return colors.iconColors.inbox;
      case 'Promotions':
        return colors.iconColors.promotions;
      case 'Social':
        return colors.iconColors.social;
      case 'Labels':
        return colors.iconColors.labels;
      case 'Starred':
        return colors.iconColors.starred;
      case 'Calendar':
        return colors.iconColors.calendar;
      case 'GitHub':
        return colors.iconColors.github;
      default:
        return colors.iconColors.default;
    }
  };
  
  // Helper function to create class names for nav items
  const getNavItemClasses = (isActive: boolean, isCollapsed: boolean = false) => {
    return cn(
      "flex items-center justify-between relative group mx-1 my-0.5 rounded-md",
      isCollapsed ? "p-2 justify-center" : "px-3 py-1.5",
      isActive
        ? `${colors.bgActive} ${colors.text} font-medium`
        : `${colors.textMuted} ${colors.bgHover} hover:${colors.text} transition-colors duration-150`
    );
  };
  
  // Helper function for count badges
  const getCountBadgeClasses = () => {
    return cn(
      "text-[11px] font-medium rounded-full min-w-[20px] px-1.5 py-0.5 text-center",
      colors.count.text
    );
  };
  
  return {
    colors,
    getIconColor,
    getNavItemClasses,
    getCountBadgeClasses,
    mounted
  };
} 