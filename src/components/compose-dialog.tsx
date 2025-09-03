/* eslint-disable @typescript-eslint/no-unused-vars */

"use client";
import { useEffect, useCallback, useState, useRef } from "react"; 
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  X,
  Minimize2,
  Maximize2,
  Paperclip,
  Bold,
  Italic,
  List,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Image as ImageIcon,
  Link2,
  Loader2,
  Underline as UnderlineIcon,
  Check,
  ExternalLink
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import TextAlign from '@tiptap/extension-text-align';
import Underline from '@tiptap/extension-underline';
import Image from '@tiptap/extension-image';
import { toast } from "sonner";
import { useRouter, usePathname } from "next/navigation";
import { dispatchEmailOperation } from "@/lib/events";
import { useGmailClient } from "@/hooks/useGmailClient";
import { isDraftId } from "@/lib/gmail";

interface ComposeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draftData?: {
    id?: string;
    to: string;
    cc?: string;
    bcc?: string;
    subject: string;
    body: string;
  };
}

interface Attachment {
  file: File;
  id: string;
}

export function ComposeDialog({ open, onOpenChange, draftData }: ComposeDialogProps) {
  const router = useRouter();
  const pathname = usePathname();
  const gmailClient = useGmailClient();
  const isFullPage = pathname === "/compose";
  const [to, setTo] = useState(draftData?.to || "");
  const [cc, setCc] = useState(draftData?.cc || "");
  const [bcc, setBcc] = useState(draftData?.bcc || "");
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [subject, setSubject] = useState(draftData?.subject || "");
  const [sending, setSending] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [selectedFont, setSelectedFont] = useState("Sans Serif");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [showLinkPopover, setShowLinkPopover] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const linkInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [currentDraftId, setCurrentDraftId] = useState<string | undefined>(draftData?.id);
  const [autoSave, setAutoSave] = useState(true);
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-primary underline'
        }
      }),
      Underline,
      Image.configure({
        HTMLAttributes: {
          class: 'max-w-full h-auto',
        },
      }),
      TextAlign.configure({
        types: ['paragraph', 'heading'],
        alignments: ['left', 'center', 'right'],
      }),
    ],
    content: draftData?.body || "",
    editorProps: {
      attributes: {
        class: 'min-h-[200px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
      },
    },
  });

  // Extract the complex expression to a variable
  const editorContent = editor?.getHTML();

  // Load draft data when provided
  useEffect(() => {
    if (draftData) {
      console.log('Loading draft data:', draftData);
      // Only set the values if they're different from current state
      // This helps prevent cycles of updates
      if (draftData.to !== to) setTo(draftData.to || '');
      if (draftData.cc !== cc) setCc(draftData.cc || '');
      if (draftData.bcc !== bcc) setBcc(draftData.bcc || '');
      if (draftData.subject !== subject) setSubject(draftData.subject || '');
      
      // Always set the ID to ensure we're using the correct one
      if (draftData.id && draftData.id !== currentDraftId) {
        // Validate that it's a draft ID
        if (!draftData.id || isDraftId(draftData.id)) {
          console.log(`Setting draft ID to: ${draftData.id}`);
          setCurrentDraftId(draftData.id);
        } else {
          console.warn(`Received ID ${draftData.id} doesn't appear to be a valid draft ID`);
          // Still set it - we might be wrong about the format
          setCurrentDraftId(draftData.id);
        }
      }
      
      // Set the content if we have an editor and the content is available
      if (editor && draftData.body) {
        editor.commands.setContent(draftData.body);
      }
    }
  }, [draftData, editor, to, cc, bcc, subject, currentDraftId]);

  // Update autoSaveDraft to use gmailClient
  const autoSaveDraft = useCallback(async () => {
    // Only save if there's content in any field and the client is ready
    if ((!editor?.getText().trim() && !to && !subject) || !gmailClient.isReady) {
      return;
    }

    try {
      setIsSaving(true);
      console.log(`Auto-saving draft with ID: ${currentDraftId || 'new'}`);
      
      const response = await gmailClient.gmailFetch('/api/gmail/drafts/save', {
        method: 'POST',
        body: JSON.stringify({
          to: to.trim(),
          cc: cc?.trim() || undefined,
          bcc: bcc?.trim() || undefined,
          subject: subject?.trim() || '',
          body: editor?.getHTML() || '',
          id: currentDraftId
        }),
      });

      if (!response.ok) {
        const errorData = await response.text();
        console.error('Server error saving draft:', errorData);
        throw new Error(`Server error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      console.log(`Draft saved with ID: ${data.draftId}, isNew: ${data.isNew}`);
      
      // Update the current draft ID to ensure we keep updating the same draft
      if (data.draftId) {
        setCurrentDraftId(data.draftId);
      }
      
      // Only show success toast when manually saving (not auto-save)
      if (!autoSave && data.success) {
        toast.success('Draft saved');
      }
    } catch (error) {
      console.error('Error auto-saving draft:', error);
      // Only show errors for manual saves, not auto-saves
      if (!autoSave) {
        toast.error('Failed to save draft');
      }
    } finally {
      setIsSaving(false);
    }
  }, [editor, to, cc, bcc, subject, currentDraftId, gmailClient, autoSave]);

  // Set up auto-save effect
  useEffect(() => {
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    autoSaveTimeoutRef.current = setTimeout(() => {
      if (open && (editor?.getText().trim() || to || subject)) {
        autoSaveDraft();
      }
    }, 3000);
    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [to, cc, bcc, subject, editorContent, open, autoSaveDraft, editor]);

  const handleAttachmentUpload = useCallback(async (files: FileList) => {
    setUploadingAttachment(true);
    
    try {
      // Convert files to base64 and prepare them for the Gmail API
      const newAttachments = await Promise.all(
        Array.from(files).map(async (file) => {
          // Check file size (Gmail limit is 25MB)
          if (file.size > 25 * 1024 * 1024) {
            throw new Error(`File ${file.name} is too large. Maximum size is 25MB.`);
          }

          return {
            file,
            id: crypto.randomUUID()
          };
        })
      );

      setAttachments(prev => [...prev, ...newAttachments]);
      toast.success(`${files.length} file(s) attached successfully`);
    } catch (error) {
      console.error('Error attaching files:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to attach files');
    } finally {
      setUploadingAttachment(false);
    }
  }, []);

  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(att => att.id !== id));
  };

  // Update handleSend to use gmailClient
  const handleSend = async () => {
    if (!to.trim()) {
      toast.error("Please specify at least one recipient");
      return;
    }
    
    if (!gmailClient.isReady) {
      toast.error("Gmail client not ready. Please ensure you're connected to Google");
      return;
    }

    setSending(true);

    try {
      // Clear any pending auto-save
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
        autoSaveTimeoutRef.current = null;
      }

      // Convert attachments to base64
      const attachmentData = await Promise.all(
        attachments.map(async (att) => {
          return new Promise<{ filename: string; content: string; mimeType: string }>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const base64Content = (reader.result as string).split(',')[1];
              resolve({
                filename: att.file.name,
                content: base64Content,
                mimeType: att.file.type
              });
            };
            reader.readAsDataURL(att.file);
          });
        })
      );

      const response = await gmailClient.gmailFetch('/api/gmail/send', {
        method: 'POST',
        body: JSON.stringify({
          to,
          cc: cc || undefined,
          bcc: bcc || undefined,
          subject,
          body: editor?.getHTML() || '',
          attachments: attachmentData,
          draftId: currentDraftId
        }),
      });

      const responseData = await response.json();

      // If this was a draft, dispatch delete operation to update drafts count
      if (currentDraftId) {
        dispatchEmailOperation({
          type: 'delete',
          messageIds: [currentDraftId],
          success: true,
          affectedLabels: ['DRAFT']
        });
      }

      // Dispatch send event to update sent count
      dispatchEmailOperation({
        type: 'send',
        messageIds: [responseData?.messageId || 'unknown'],
        success: true,
        affectedLabels: ['SENT']
      });

      toast.success('Email sent successfully');
      onOpenChange(false);
      editor?.commands.setContent('');
      setTo("");
      setCc("");
      setBcc("");
      setSubject("");
      setAttachments([]);
      setCurrentDraftId(undefined); // Clear the draft ID after sending
    } catch (error) {
      console.error('Error sending email:', error);
      toast.error('Failed to send email');
    } finally {
      setSending(false);
    }
  };
  
  const handleImageUpload = useCallback((files: FileList | null) => {
    if (!files?.length || !editor) return;

    const file = files[0];
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof e.target?.result === 'string') {
        editor.chain().focus().setImage({ src: e.target.result }).run();
      }
    };
    reader.readAsDataURL(file);
  }, [editor]);

  const handleLinkSubmit = useCallback(() => {
    if (!editor) return;

    if (linkUrl) {
      // Add http:// if no protocol is specified
      const url = linkUrl.match(/^https?:\/\//) ? linkUrl : `http://${linkUrl}`;
      editor.chain().focus().setLink({ href: url }).run();
    } else {
      editor.chain().focus().unsetLink().run();
    }
    
    setShowLinkPopover(false);
    setLinkUrl('');
  }, [editor, linkUrl]);

  const handleWindowStateChange = () => {
    if (minimized) {
      setMinimized(false);
    } else if (!isFullPage) {
      // Navigate to compose page with current draft data
      const searchParams = new URLSearchParams({
        to,
        ...(cc && { cc }),
        ...(bcc && { bcc }),
        ...(subject && { subject }),
        ...(editor?.getHTML() && { body: editor.getHTML() })
      });
      router.push(`/compose?${searchParams.toString()}`);
      onOpenChange(false);
    } else {
      // If we're already on the compose page, go back
      router.back();
    }
  };

  // Handle close of the compose dialog
  const handleClose = useCallback(async () => {
    // Save draft if there's any content in any field
    if ((editor?.getText().trim() || to.trim() || subject.trim() || cc.trim() || bcc.trim()) && gmailClient.isReady) {
      try {
        // Save draft before closing
        console.log(`Saving draft on close with ID: ${currentDraftId || 'new'}`);
        
        const response = await gmailClient.gmailFetch('/api/gmail/drafts/save', {
          method: 'POST',
          body: JSON.stringify({
            to: to.trim(),
            cc: cc?.trim() || undefined,
            bcc: bcc?.trim() || undefined,
            subject: subject?.trim() || '',
            body: editor?.getHTML() || '',
            id: currentDraftId
          }),
        });

        if (!response.ok) {
          const errorData = await response.text();
          console.error('Server error saving draft on close:', errorData);
          throw new Error(`Server error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        console.log(`Draft saved on close with ID: ${data.draftId}, isNew: ${data.isNew}`);
      } catch (error) {
        console.error('Error saving draft on close:', error);
      }
    }

    // Reset state and close modal
    onOpenChange(false);
    
    // Clear the form state
    resetForm();
  }, [
    editor, 
    to, 
    subject, 
    cc, 
    bcc, 
    gmailClient.isReady, 
    onOpenChange, 
    currentDraftId
  ]);

  // Function to reset the form state
  const resetForm = useCallback(() => {
    setTo('');
    setCc('');
    setBcc('');
    setSubject('');
    setCurrentDraftId('');
    setAttachments([]);
    if (editor) {
      editor.commands.setContent('');
    }
  }, [editor]);

  // Add effect to handle window/tab close
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (editor?.getText().trim() || to.trim() || subject.trim() || cc.trim() || bcc.trim()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && 
          (editor?.getText().trim() || to.trim() || subject.trim() || cc.trim() || bcc.trim())) {
        handleClose();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      
      // Clear any pending auto-save
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
        autoSaveTimeoutRef.current = null;
      }
    };
  }, [editor, to, subject, cc, bcc, handleClose]);

  // Reset the form when the dialog is closed
  useEffect(() => {
    if (!open) {
      resetForm();
    }
  }, [open, resetForm]);

  return (
    <Dialog 
      open={open}
      onOpenChange={(newOpen) => {
        if (!newOpen) {
          handleClose();
        }
        onOpenChange(newOpen);
      }}
    >
      <DialogContent 
        className={cn(
          "flex flex-col p-0 border-border bg-background text-foreground transition-all duration-150 w-full h-full",
          isFullPage ? "!w-full !h-full !max-w-full !rounded-none" :
          minimized ? "w-[300px] h-[48px] mb-0 mt-auto ml-auto mr-4 overflow-hidden" : 
          "sm:max-w-[800px] w-[95%] h-[85vh]"
        )}
      >
        {/* Header */}
        <div className="flex-none flex items-center justify-between p-2 bg-muted">
          <h2 className="text-base font-medium px-2">New Message</h2>
          <div className="flex items-center space-x-1">
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-8 w-8"
              onClick={() => {
                if (isFullPage) {
                  router.back();
                } else {
                  onOpenChange(false);
                }
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {!minimized && (
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* Recipients and Subject - Fixed Section */}
            <div className="flex-none">
              {/* Recipients */}
              <div className="border-b border-border">
                <div className="flex items-center">
                  <Input
                    placeholder="To"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    className="border-0 rounded-none focus-visible:ring-0 focus-visible:ring-offset-0 px-4 py-2 h-9"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-foreground px-4"
                    onClick={() => setShowCcBcc(!showCcBcc)}
                  >
                    {showCcBcc ? "Cc Bcc" : "Cc"}
                  </Button>
                </div>
                
                {showCcBcc && (
                  <>
                    <Input
                      placeholder="Cc"
                      value={cc}
                      onChange={(e) => setCc(e.target.value)}
                      className="border-0 border-t border-border rounded-none focus-visible:ring-0 focus-visible:ring-offset-0 px-4 py-2 h-9"
                    />
                    <Input
                      placeholder="Bcc"
                      value={bcc}
                      onChange={(e) => setBcc(e.target.value)}
                      className="border-0 border-t border-border rounded-none focus-visible:ring-0 focus-visible:ring-offset-0 px-4 py-2 h-9"
                    />
                  </>
                )}
              </div>

              {/* Subject */}
              <div className="border-b border-border">
                <Input
                  placeholder="Subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="border-0 rounded-none focus-visible:ring-0 focus-visible:ring-offset-0 px-4 py-2 h-9"
                />
              </div>

              {/* Formatting Toolbar */}
              <div className="flex items-center space-x-1 p-1 border-b border-border">
                <div className="flex items-center border-r border-border pr-1 mr-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <svg viewBox="0 0 24 24" className="h-4 w-4">
                      <path d="M7 10l5 5 5-5z" fill="currentColor" />
                    </svg>
                  </Button>
                  <span className="text-sm mr-1">{selectedFont}</span>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className={cn("h-8 w-8", editor?.isActive('bold') && "bg-accent")}
                  onClick={() => editor?.chain().focus().toggleBold().run()}
                >
                  <Bold className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className={cn("h-8 w-8", editor?.isActive('italic') && "bg-accent")}
                  onClick={() => editor?.chain().focus().toggleItalic().run()}
                >
                  <Italic className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className={cn("h-8 w-8", editor?.isActive('underline') && "bg-accent")}
                  onClick={() => editor?.chain().focus().toggleUnderline().run()}
                >
                  <UnderlineIcon className="h-4 w-4" />
                </Button>
                <div className="border-l border-border h-6 mx-1" />
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className={cn("h-8 w-8", editor?.isActive({ textAlign: 'left' }) && "bg-accent")}
                  onClick={() => editor?.chain().focus().setTextAlign('left').run()}
                >
                  <AlignLeft className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className={cn("h-8 w-8", editor?.isActive({ textAlign: 'center' }) && "bg-accent")}
                  onClick={() => editor?.chain().focus().setTextAlign('center').run()}
                >
                  <AlignCenter className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className={cn("h-8 w-8", editor?.isActive({ textAlign: 'right' }) && "bg-accent")}
                  onClick={() => editor?.chain().focus().setTextAlign('right').run()}
                >
                  <AlignRight className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className={cn("h-8 w-8", editor?.isActive('bulletList') && "bg-accent")}
                  onClick={() => editor?.chain().focus().toggleBulletList().run()}
                >
                  <List className="h-4 w-4" />
                </Button>
                <div className="border-l border-border h-6 mx-1" />
                
                {/* Link Button with Popover */}
                <Popover open={showLinkPopover} onOpenChange={setShowLinkPopover}>
                  <PopoverTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className={cn("h-8 w-8", editor?.isActive('link') && "bg-accent")}
                      onClick={() => {
                        if (editor?.isActive('link')) {
                          editor.chain().focus().unsetLink().run();
                        } else {
                          setShowLinkPopover(true);
                          const previousUrl = editor?.getAttributes('link').href;
                          setLinkUrl(previousUrl || '');
                          setTimeout(() => linkInputRef.current?.focus(), 0);
                        }
                      }}
                    >
                      <Link2 className="h-4 w-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80 p-3" align="start">
                    <div className="space-y-2">
                      <Label>Link URL</Label>
                      <div className="flex gap-2">
                        <Input
                          ref={linkInputRef}
                          value={linkUrl}
                          onChange={(e) => setLinkUrl(e.target.value)}
                          placeholder="https://example.com"
                          className="flex-1"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleLinkSubmit();
                            }
                          }}
                        />
                        <Button 
                          size="sm"
                          onClick={handleLinkSubmit}
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                      </div>
                      {linkUrl && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <ExternalLink className="h-3 w-3" />
                          <span className="truncate">{linkUrl}</span>
                        </div>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>

                {/* Image Button */}
                <Input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  ref={imageInputRef}
                  onChange={(e) => handleImageUpload(e.target.files)}
                />
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-8 w-8"
                  onClick={() => imageInputRef.current?.click()}
                >
                  <ImageIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Scrollable Content Area */}
            <div className="flex-1 overflow-y-auto min-h-0">
              {/* Message Body */}
              <div className="h-full">
                <EditorContent editor={editor} className="h-full" />
              </div>

              {/* Attachments Section */}
              {attachments.length > 0 && (
                <div className="p-2 space-y-2 border-t border-border">
                  <Label>Attachments</Label>
                  <div className="space-y-2">
                    {attachments.map((att) => (
                      <div key={att.id} className="flex items-center gap-2 p-2 rounded-md bg-muted">
                        <Paperclip className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm flex-1 truncate">{att.file.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {(att.file.size / 1024).toFixed(1)}KB
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => removeAttachment(att.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer - Fixed Section */}
            <div className="flex-none flex items-center justify-between p-2 border-t border-border">
              <div className="flex items-center space-x-2">
                <Input
                  type="file"
                  multiple
                  className="hidden"
                  id="file-upload"
                  onChange={(e) => {
                    if (e.target.files) {
                      handleAttachmentUpload(e.target.files);
                    }
                    e.target.value = ''; // Reset input
                  }}
                />
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    type="button"
                    disabled={uploadingAttachment}
                    onClick={() => document.getElementById('file-upload')?.click()}
                  >
                    {uploadingAttachment ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Paperclip className="h-4 w-4" />
                    )}
                  </Button>
                  {uploadingAttachment ? (
                    <span className="text-sm text-muted-foreground">
                      Preparing attachment...
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Max 25MB per file
                    </span>
                  )}
                </div>
              </div>
              <Button 
                type="submit" 
                disabled={sending || !to.trim()} 
                onClick={handleSend}
              >
                {sending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending
                  </>
                ) : (
                  'Send'
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
