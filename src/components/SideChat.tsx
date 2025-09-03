"use client";

import React, { useState, useEffect } from 'react';
import { X, Send, Bot, MessageSquare, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
}

export function SideChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isPulsing, setIsPulsing] = useState(false);
  const [showSparkle, setShowSparkle] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: 'Hi there! I\'m your AI assistant. How can I help you today?',
      isUser: false,
      timestamp: new Date()
    }
  ]);

  // Trigger periodic animations to draw attention to the chat button
  useEffect(() => {
    // Pulse animation every 15 seconds
    const pulseInterval = setInterval(() => {
      if (!isOpen) {
        setIsPulsing(true);
        setTimeout(() => setIsPulsing(false), 2000);
      }
    }, 15000);

    // Sparkle animation every 30 seconds
    const sparkleInterval = setInterval(() => {
      if (!isOpen) {
        setShowSparkle(true);
        setTimeout(() => setShowSparkle(false), 1500);
      }
    }, 30000);

    // Initial pulse to draw attention
    setTimeout(() => {
      if (!isOpen) setIsPulsing(true);
      setTimeout(() => setIsPulsing(false), 2000);
    }, 3000);

    return () => {
      clearInterval(pulseInterval);
      clearInterval(sparkleInterval);
    };
  }, [isOpen]);

  const toggleChat = () => {
    setIsOpen(!isOpen);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      text: input,
      isUser: true,
      timestamp: new Date()
    };
    setMessages([...messages, userMessage]);
    
    // Clear input
    setInput('');
    
    // Simulate AI response after a delay
    setTimeout(() => {
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: `I received your message: "${input}". This is a placeholder response. In the actual implementation, this would be a response from the AI.`,
        isUser: false,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, aiMessage]);
    }, 1000);
  };

  return (
    <>
      {/* Toggle Button with enhanced animations */}
      <button
        className={cn(
          "fixed right-6 bottom-6 z-50 p-3.5 rounded-2xl",
          "bg-gradient-to-tr from-indigo-600 to-blue-500",
          "shadow-lg hover:shadow-blue-400/40",
          "transition-all duration-300 ease-out",
          isPulsing && "animate-pulse scale-110",
          !isOpen && "hover:scale-110",
          isOpen && "opacity-0 pointer-events-none" // Hide the button when chat is open
        )}
        onClick={toggleChat}
        aria-label="Toggle AI Chat"
        style={{
          boxShadow: isPulsing 
            ? '0 0 20px 2px rgba(96, 165, 250, 0.7)' 
            : '0 4px 12px rgba(0, 0, 0, 0.15)'
        }}
      >
        <div className="relative">
          <MessageSquare 
            size={26} 
            className="text-white transition-transform duration-300" 
          />
          
          {/* Sparkle effect */}
          {showSparkle && !isOpen && (
            <Sparkles
              size={16}
              className="absolute -top-2 -right-2 text-yellow-300 animate-bounce"
            />
          )}
        </div>
      </button>

      {/* Chat Panel with enhanced sliding animation */}
      <div
        className={cn(
          "fixed right-0 top-0 bottom-0 z-40 w-80 md:w-96",
          "bg-white dark:bg-gray-900 shadow-lg border-l border-gray-200 dark:border-gray-800",
          "transition-all duration-500 ease-in-out",
          isOpen 
            ? "translate-x-0 opacity-100" 
            : "translate-x-full opacity-0"
        )}
        style={{
          boxShadow: isOpen ? '-5px 0 25px rgba(0, 0, 0, 0.1)' : 'none'
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-900">
          <div className="flex items-center space-x-2">
            <Bot className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-semibold text-lg text-gray-800 dark:text-gray-200">AI Assistant</h2>
          </div>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={toggleChat}
            className="h-8 w-8 hover:bg-blue-100 dark:hover:bg-gray-700"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Messages */}
        <div className="flex flex-col h-[calc(100%-8rem)] overflow-y-auto p-4 space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "max-w-[80%] p-3 rounded-lg transition-all duration-300",
                message.isUser 
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white self-end rounded-br-none animate-slideInRight" 
                  : "bg-gradient-to-r from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-700 self-start rounded-bl-none animate-slideInLeft"
              )}
              style={{
                animationDuration: '0.3s'
              }}
            >
              <p className="text-sm">{message.text}</p>
              <span className="text-xs opacity-70 mt-1 block">
                {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}
        </div>

        {/* Input */}
        <form 
          onSubmit={handleSubmit} 
          className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"
        >
          <div className="flex space-x-2">
            <Input
              type="text"
              placeholder="Type your message..."
              value={input}
              onChange={handleInputChange}
              className="flex-1 border-blue-200 dark:border-gray-700 focus-visible:ring-blue-400"
            />
            <Button 
              type="submit" 
              disabled={!input.trim()}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </div>

      {/* Add keyframes for animations */}
      <style jsx global>{`
        @keyframes slideInRight {
          from { transform: translateX(30px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        
        @keyframes slideInLeft {
          from { transform: translateX(-30px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        
        .animate-slideInRight {
          animation: slideInRight 0.3s ease-out;
        }
        
        .animate-slideInLeft {
          animation: slideInLeft 0.3s ease-out;
        }
      `}</style>
    </>
  );
} 