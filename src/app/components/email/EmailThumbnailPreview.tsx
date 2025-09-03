import { useNotionTheme } from "@/lib/theme-context";
import { useEffect, useRef, useState, memo } from "react";

interface EmailThumbnailPreviewProps {
  email: {
    id: string;
    subject?: string;
    from?: string;
    body?: string;
  };
  position: {
    x: number;
    y: number;
  };
  onLoaded?: () => void;
}

// Use memo to prevent unnecessary re-renders
export const EmailThumbnailPreview = memo(function EmailThumbnailPreview({ 
  email, 
  position 
}: EmailThumbnailPreviewProps) {
  const { notionTheme } = useNotionTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  
  // Animation effect - start animation after mount
  useEffect(() => {
    // Use requestAnimationFrame for smoother animations
    requestAnimationFrame(() => {
      setIsVisible(true);
    });
    
    // Try to detect empty body content
    if (!email.body || email.body.trim() === '') {
      setPreviewError(true);
    }
  }, [email.body]);
  
  // Ensure we have some content to display, even if body is empty
  const getEmailBody = () => {
    if (!email.body || email.body.trim() === '') {
      return '<div style="padding: 20px; font-family: Arial, sans-serif; text-align: center; color: #888;">No preview available</div>';
    }
    
    // Determine if content is HTML or plain text
    const isHtml = email.body.includes('<') && (
      email.body.includes('<div') || 
      email.body.includes('<p') || 
      email.body.includes('<body') || 
      email.body.includes('<html')
    );
    
    // If it's plain text, wrap it in a div with proper styling
    if (!isHtml) {
      return `<div style="font-family: Arial, sans-serif; padding: 10px; white-space: pre-wrap;">${email.body.replace(/\n/g, '<br>')}</div>`;
    }
    
    return email.body;
  };
  
  // Use lightweight srcDoc HTML with optimized styles
  const srcDoc = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          html, body {
            margin: 0;
            padding: 0;
            width: 100%;
            height: 100%;
            overflow: hidden;
            background-color: white;
            font-family: Arial, sans-serif;
          }
          body {
            transform-origin: top left;
            transform: scale(0.44);
            width: 640px;
            height: auto;
            min-height: 400px;
            position: absolute;
            overflow-y: auto;
          }
          img { max-width: 100%; }
          * { max-width: 640px; }
          p, div, span { color: #333 !important; }
          a { color: #2563eb !important; }
        </style>
      </head>
      <body>${getEmailBody()}</body>
    </html>
  `;
  
  return (
    <div 
      ref={containerRef}
      className="fixed shadow-lg rounded-md overflow-hidden z-20"
      style={{ 
        width: "280px",
        height: "180px",
        top: `${position.y + 10}px`, 
        left: `${position.x + 10}px`,
        backgroundColor: notionTheme.bg,
        borderColor: notionTheme.border,
        borderWidth: '1px',
        borderStyle: 'solid',
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'scale(1)' : 'scale(0.96)',
        transition: 'opacity 150ms ease, transform 150ms ease',
        transformOrigin: 'top left'
      }}
      onClick={(e) => e.stopPropagation()} // Prevent thumbnail clicks from triggering email selection
    >
      <div className="h-full flex flex-col" style={{ color: notionTheme.text }}>
        {/* Email Header */}
        <div className="py-1 px-2 flex-shrink-0" style={{ 
          borderBottomWidth: '1px',
          borderBottomStyle: 'solid',
          borderBottomColor: notionTheme.border
        }}>
          <div className="text-[10px] font-medium truncate" style={{ color: notionTheme.text }}>
            {email.subject || '(No Subject)'}
          </div>
          <div className="text-[8px] truncate" style={{ color: notionTheme.textMuted }}>
            From: {email.from || 'Unknown'}
          </div>
        </div>
        
        {/* Email Content */}
        <div className="flex-1 overflow-hidden">
          {previewError ? (
            <div className="w-full h-full flex items-center justify-center text-xs" style={{ color: notionTheme.textMuted }}>
              <div className="text-center p-4">
                <div>Unable to load preview</div>
                <div className="text-[9px] mt-1 opacity-70">Click to open the full email</div>
              </div>
            </div>
          ) : (
            <iframe
              title={`email-preview-${email.id}`}
              srcDoc={srcDoc}
              className="w-full h-full border-none"
              sandbox="allow-same-origin"
              onError={() => setPreviewError(true)}
            />
          )}
        </div>
      </div>
    </div>
  );
});

// Add display name to help with debugging
EmailThumbnailPreview.displayName = 'EmailThumbnailPreview'; 