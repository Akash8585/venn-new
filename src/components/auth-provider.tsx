"use client";

import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import { useTheme } from "next-themes";

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Get theme from next-themes
  const { resolvedTheme } = useTheme();
  const isDarkTheme = resolvedTheme === "dark";

  return (
    <ClerkProvider
      appearance={{
        baseTheme: isDarkTheme ? dark : undefined,
      }}
    >
      {children}
    </ClerkProvider>
  );
} 