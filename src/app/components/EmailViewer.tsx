"use client";

import { Button } from "@/components/ui/button";
import { formatEmailAddress, formatDate } from "@/lib/utils";
import {
  Reply,
  Forward,
  Download,
  Star,
  Trash2,
  Paperclip,
  X,
  MoveLeft,
  Mail,
  MailCheck
} from "lucide-react";
import DOMPurify from "dompurify";
import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import TextAlign from '@tiptap/extension-text-align';
import Underline from '@tiptap/extension-underline';
import Image from '@tiptap/extension-image';
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useNotionTheme } from "@/lib/theme-context";

interface Attachment {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
}

interface EmailViewerProps {
  email: {
    id: string;
    subject: string;
    from: string;
    to: string[];
    cc?: string[];
    bcc?: string[];
    snippet: string;
    date: string;
    body?: string;
    attachments?: Attachment[];
    isStarred?: boolean;
    isUnread?: boolean;
  };
  onReply?: () => void;
  onForward?: () => void;
  onDelete?: () => void;
  onToggleStar?: () => void;
  onMarkAsRead?: () => void;
  onClose?: () => void;
  isTrashSection?: boolean;
  isLoading?: boolean;
}

// Add a style element to override embedded email styles
const createEmailBodyStyle = (textColor: string, linkColor: string) => {
  return `
    .email-content {
      color: ${textColor} !important;
    }
    .email-content * {
      color: ${textColor} !important;
      background-color: transparent !important;
    }
    .email-content a {
      color: ${linkColor} !important;
      text-decoration: underline !important;
    }
    .email-content p, .email-content div, .email-content span, 
    .email-content h1, .email-content h2, .email-content h3, 
    .email-content h4, .email-content h5, .email-content h6,
    .email-content li, .email-content td, .email-content th {
      color: ${textColor} !important;
    }
    .email-content pre, .email-content code, .email-content blockquote {
      color: ${textColor} !important;
      border-color: ${textColor}40 !important;
    }
    .email-content img[data-inline="true"] {
      display: inline-block !important;
    }
    .email-content .dark-mode, .email-content .light-mode {
      display: block !important;
    }
  `;
};

export default function EmailViewer({ 
  email,
  onReply,
  onForward,
  onDelete,
  onToggleStar,
  onMarkAsRead,
  onClose,
  isTrashSection = false,
  isLoading = false
}: EmailViewerProps) {
  const { notionTheme, bgColor, textColor, textMutedColor, borderColor } = useNotionTheme();
  const sender = formatEmailAddress(email.from);
  const recipients = {
    to: Array.isArray(email.to) ? email.to.map(formatEmailAddress) : [formatEmailAddress(email.to)],
    cc: email.cc ? (Array.isArray(email.cc) ? email.cc.map(formatEmailAddress) : [formatEmailAddress(email.cc)]) : [],
    bcc: email.bcc ? (Array.isArray(email.bcc) ? email.bcc.map(formatEmailAddress) : [formatEmailAddress(email.bcc)]) : []
  };
  const [isReplying, setIsReplying] = useState(false);
  const [isForwarding, setIsForwarding] = useState(false);
  const [forwardTo, setForwardTo] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [showFullHeaders, setShowFullHeaders] = useState(false);
  const [isStarred, setIsStarred] = useState(email.isStarred || false);
  
  const replyBoxRef = useRef<HTMLDivElement>(null);
  const forwardBoxRef = useRef<HTMLDivElement>(null);
  const emailContentRef = useRef<HTMLDivElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Link,
      Underline,
      Image,
      TextAlign.configure({
        types: ['paragraph', 'heading'],
        alignments: ['left', 'center', 'right'],
      }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'min-h-[200px] w-full p-4 focus:outline-none prose prose-sm max-w-none bg-card rounded-md border border-border',
      },
    },
  });

  // Handle email content links
  useEffect(() => {
    if (emailContentRef.current) {
      const links = emailContentRef.current.getElementsByTagName('a');
      Array.from(links).forEach(link => {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      });
    }
  }, [email.body]);

  // Set up DOMPurify hooks
  useEffect(() => {
    DOMPurify.addHook('beforeSanitizeElements', (node) => {
      if (node instanceof HTMLImageElement) {
        const width = parseInt(node.getAttribute('width') || '0', 10);
        const height = parseInt(node.getAttribute('height') || '0', 10);
        
        if (width <= 50 || height <= 50) {
          node.setAttribute('data-inline', 'true');
        }
      }
      return node;
    });

    return () => {
      DOMPurify.removeHook('beforeSanitizeElements');
    };
  }, []);

  // Update local star state when email prop changes
  useEffect(() => {
    setIsStarred(email.isStarred || false);
  }, [email.isStarred]);

  // Handle escape key to close the viewer
  useEffect(() => {
    const handleEscapeKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleEscapeKey);
    return () => window.removeEventListener('keydown', handleEscapeKey);
  }, [onClose]);

  // Prevent scrolling of background content when overlay is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  // Handle email read status immediately on component mount
  useEffect(() => {
    // Only run if the email is unread
    if (email.isUnread && onMarkAsRead) {
      // Directly update UI first for instant visual feedback
      document.dispatchEvent(new CustomEvent('email-read-now', { 
        detail: { id: email.id, isUnread: false }
      }));
      
      // Mark as read immediately - no delay
      onMarkAsRead();
      
      // Backup direct API call to ensure persistence
      fetch('/api/gmail/markRead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [email.id] }),
      }).catch(err => {
        console.error('Backup mark as read failed:', err);
      });
    }
  }, [email.id, email.isUnread, onMarkAsRead]);

  const handleToggleStar = () => {
    if (onToggleStar) {
      setIsStarred(!isStarred); // Optimistically update local state
      onToggleStar();
    }
  };

  const handleToggleReadStatus = () => {
    if (onMarkAsRead) {
      // Update UI state immediately for perceived performance
      const newUnreadState = !email.isUnread;
      
      // Dispatch event immediately for visual update
      const customEvent = new CustomEvent('email-read-now', { 
        detail: { 
          id: email.id, 
          isUnread: newUnreadState
        } 
      });
      document.dispatchEvent(customEvent);
      
      // Visual update hack - faster than react's re-render
      const mailIcon = document.getElementById(`mail-icon-${email.id}`);
      if (mailIcon) {
        mailIcon.className = newUnreadState ? 'mail-unread-icon' : 'mail-read-icon';
      }
      
      // Call the mark as read/unread function after visual update
      setTimeout(() => onMarkAsRead(), 0);
    }
  };

  const handleReply = async () => {
    const editorContent = editor?.getHTML();
    if (!editorContent || editorContent === '<p></p>') return;
    
    setIsSending(true);
    try {
      const res = await fetch('/api/gmail/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messageId: email.id,
          to: sender.email,
          subject: `Re: ${email.subject}`,
          body: editorContent
        }),
      });

      if (!res.ok) throw new Error('Failed to send reply');

      toast.success("Reply sent successfully");
      editor?.commands.setContent('');
      setIsReplying(false);
      if (onReply) onReply();
    } catch (error) {
      console.error('Error sending reply:', error);
      toast.error("Failed to send reply");
    } finally {
      setIsSending(false);
    }
  };

  const handleForward = async () => {
    if (!forwardTo.trim()) return;
    
    setIsSending(true);
    try {
      const res = await fetch('/api/gmail/forward', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messageId: email.id,
          to: forwardTo,
          subject: `Fwd: ${email.subject}`,
          originalFrom: email.from,
          originalDate: email.date,
          originalBody: email.body || email.snippet
        }),
      });

      if (!res.ok) throw new Error('Failed to forward email');

      toast.success("Email forwarded successfully");
      setForwardTo("");
      setIsForwarding(false);
      if (onForward) onForward();
    } catch (error) {
      console.error('Error forwarding email:', error);
      toast.error("Failed to forward email");
    } finally {
      setIsSending(false);
    }
  };

  const downloadAttachment = async (attachmentId: string, filename: string) => {
    try {
      const response = await fetch(`/api/gmail/attachment/${email.id}/${attachmentId}`);
      if (!response.ok) throw new Error('Failed to download attachment');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Attachment downloaded successfully");
    } catch (error) {
      console.error('Error downloading attachment:', error);
      toast.error("Failed to download attachment");
    }
  };
  
  const handleReplyClick = () => {
    setIsReplying(true);
    setIsForwarding(false);
    
    // Initialize editor with empty content
    if (editor) {
      editor.commands.setContent('<p></p>');
      
      // Focus the editor
      setTimeout(() => {
        editor.commands.focus('start');
      }, 100);
    }
    
    // Scroll to reply box
    setTimeout(() => {
      replyBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const handleForwardClick = () => {
    setIsForwarding(true);
    setIsReplying(false);
    setTimeout(() => {
      forwardBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header with back and close buttons */}
      <div 
        className="flex items-center justify-between p-3 border-b"
        style={{ 
          backgroundColor: notionTheme.bgHover,
          borderColor: borderColor
        }}
      >
        <div className="flex items-center gap-2">
          {onClose && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onClose} 
              className="flex items-center"
              style={{ color: textMutedColor }}
              aria-label="Back"
            >
              <MoveLeft className="h-4 w-4 mr-1" />
              <span className="text-sm">Back</span>
            </Button>
          )}
          <h2 className="text-base font-medium truncate max-w-[180px] md:max-w-md" style={{ color: textColor }}>{email.subject}</h2>
        </div>
        
        <div className="flex items-center gap-1">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={handleToggleStar}
            className="hover:bg-opacity-10"
            style={{ 
              color: isStarred ? "#F59E0B" : textMutedColor,
              backgroundColor: "transparent"
            }}
            title={isStarred ? "Unstar" : "Star"}
          >
            <Star className={`h-4 w-4 ${isStarred ? "text-yellow-500 fill-yellow-500" : ""}`} />
          </Button>
          
          {!isTrashSection && onDelete && (
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={onDelete} 
              className="hover:bg-opacity-10"
              style={{ 
                color: textMutedColor,
                backgroundColor: "transparent"
              }}
              title="Delete"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={handleToggleReadStatus}
            className="hover:bg-opacity-10"
            style={{ 
              color: textMutedColor,
              backgroundColor: "transparent"
            }}
            title={email.isUnread ? "Mark as Read" : "Mark as Unread"}
            aria-label={email.isUnread ? "Mark as Read" : "Mark as Unread"}
          >
            {email.isUnread ? (
              <MailCheck className="h-4 w-4" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
          </Button>
          
          {onClose && (
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={onClose} 
              className="hover:bg-opacity-10"
              style={{ 
                color: textMutedColor,
                backgroundColor: "transparent"
              }}
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      
      {/* Email content */}
      <div className="flex-1 overflow-y-auto pb-4" style={{ backgroundColor: bgColor }}>
        {isLoading ? (
          <div className="flex-1 p-6 flex items-center justify-center">
            <div className="animate-pulse space-y-4 w-full">
              <div className="h-4 rounded w-3/4" style={{ backgroundColor: `${notionTheme.bgHover}` }}></div>
              <div className="h-4 rounded w-1/2" style={{ backgroundColor: `${notionTheme.bgHover}` }}></div>
              <div className="h-4 rounded w-5/6" style={{ backgroundColor: `${notionTheme.bgHover}` }}></div>
              <div className="h-[200px] rounded w-full" style={{ backgroundColor: `${notionTheme.bgActive}` }}></div>
            </div>
          </div>
        ) : (
          <>
            {/* Sender info and date */}
            <div className="p-3 pb-2 border-b" style={{ borderColor }}>
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>{sender.name ? sender.name[0].toUpperCase() : '?'}</AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-medium text-sm" style={{ color: textColor }}>
                      {sender.name || sender.email}
                      <button
                        onClick={() => setShowFullHeaders(!showFullHeaders)}
                        className="text-xs ml-2 inline-flex items-center"
                        style={{ color: notionTheme.unreadBlue }}
                      >
                        {showFullHeaders ? 'Hide details' : 'Show details'}
                      </button>
                    </div>
                    <div className="text-xs" style={{ color: textMutedColor }}>{sender.email}</div>
                  </div>
                </div>
                <div className="text-xs" style={{ color: textMutedColor }}>
                  {formatDate(email.date)}
                </div>
              </div>
              
              {/* Email headers (conditionally shown) */}
              {showFullHeaders && (
                <div className="mt-2 text-xs px-2 py-1 rounded" style={{ backgroundColor: notionTheme.bgHover }}>
                  <div style={{ color: textColor }}>
                    <span className="font-medium">To:</span>{' '}
                    {recipients.to.map(r => `${r.name ? `${r.name} ` : ''}${r.email}`).join(', ')}
                  </div>
                  
                  {recipients.cc.length > 0 && (
                    <div style={{ color: textColor }}>
                      <span className="font-medium">Cc:</span>{' '}
                      {recipients.cc.map(r => `${r.name ? `${r.name} ` : ''}${r.email}`).join(', ')}
                    </div>
                  )}
                  
                  {recipients.bcc.length > 0 && (
                    <div style={{ color: textColor }}>
                      <span className="font-medium">Bcc:</span>{' '}
                      {recipients.bcc.map(r => `${r.name ? `${r.name} ` : ''}${r.email}`).join(', ')}
                    </div>
                  )}
                  
                  <div style={{ color: textColor }}>
                    <span className="font-medium">Date:</span>{' '}
                    {email.date}
                  </div>
                </div>
              )}
              
              {/* Action buttons */}
              <div className="flex gap-2 mt-2">
                <Button variant="outline" size="sm" onClick={handleReplyClick} className="h-8 text-xs" style={{ borderColor }}>
                  <Reply className="h-3 w-3 mr-1" />
                  Reply
                </Button>
                <Button variant="outline" size="sm" onClick={handleForwardClick} className="h-8 text-xs" style={{ borderColor }}>
                  <Forward className="h-3 w-3 mr-1" />
                  Forward
                </Button>
              </div>
            </div>
            
            {/* Email content */}
            <div className="p-3">
              {/* Add style to override email content colors */}
              <style dangerouslySetInnerHTML={{ 
                __html: createEmailBodyStyle(textColor, notionTheme.unreadBlue)
              }} />
              
              {/* Attachments */}
              {email.attachments && email.attachments.length > 0 && (
                <div className="mb-3 p-2 rounded" style={{ backgroundColor: notionTheme.bgHover }}>
                  <div className="font-medium text-xs mb-2 flex items-center" style={{ color: textColor }}>
                    <Paperclip className="h-3 w-3 mr-1" />
                    Attachments ({email.attachments.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {email.attachments.map((attachment) => (
                      <div 
                        key={attachment.id} 
                        className="flex items-center gap-1 p-1 rounded border text-xs"
                        style={{ 
                          backgroundColor: bgColor,
                          borderColor,
                          color: textColor
                        }}
                      >
                        <div className="truncate max-w-[150px]">{attachment.filename}</div>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-5 w-5"
                          title="Download attachment"
                          onClick={() => downloadAttachment(attachment.id, attachment.filename)}
                        >
                          <Download className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Email body */}
              <div 
                ref={emailContentRef}
                className="prose prose-sm max-w-none email-content overflow-x-hidden"
                style={{ color: textColor }}
                dangerouslySetInnerHTML={{ 
                  __html: DOMPurify.sanitize(email.body || '', {
                    ADD_TAGS: ['style'],
                    ADD_ATTR: ['target', 'data-inline'],
                  })
                }}
              />
            </div>
            
            {/* Reply box */}
            {isReplying && (
              <div ref={replyBoxRef} className="border-t p-3" style={{ borderColor }}>
                <div className="mb-2 text-sm font-medium" style={{ color: textColor }}>Reply to {sender.name || sender.email}</div>
                <div className="border rounded-md overflow-hidden" style={{ borderColor }}>
                  <EditorContent editor={editor} className="min-h-[150px]" />
                </div>
                <div className="flex justify-end mt-3 gap-2">
                  <Button variant="outline" size="sm" onClick={() => setIsReplying(false)} className="h-8 text-xs" style={{ borderColor }}>Cancel</Button>
                  <Button size="sm" onClick={handleReply} disabled={isSending} className="h-8 text-xs">
                    {isSending ? 'Sending...' : 'Send'}
                  </Button>
                </div>
              </div>
            )}
            
            {/* Forward box */}
            {isForwarding && (
              <div ref={forwardBoxRef} className="border-t p-3" style={{ borderColor }}>
                <div className="mb-2 text-sm font-medium" style={{ color: textColor }}>Forward</div>
                <div className="mb-3">
                  <input
                    type="email"
                    placeholder="Recipient email"
                    value={forwardTo}
                    onChange={(e) => setForwardTo(e.target.value)}
                    className="w-full p-2 text-sm border rounded h-8"
                    style={{ 
                      borderColor,
                      backgroundColor: bgColor,
                      color: textColor
                    }}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setIsForwarding(false)} className="h-8 text-xs" style={{ borderColor }}>Cancel</Button>
                  <Button size="sm" onClick={handleForward} disabled={isSending} className="h-8 text-xs">
                    {isSending ? 'Sending...' : 'Send'}
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}