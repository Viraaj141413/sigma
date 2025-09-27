import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Bot, User, Send, Paperclip, Mic, Settings, Check, Loader2 } from "lucide-react";
import { ChatMessage, BrowserAction } from "@shared/schema";

interface ChatPanelProps {
  sessionId: string;
  onExecuteActions: (actions: BrowserAction[]) => void;
}

export function ChatPanel({ sessionId, onExecuteActions }: ChatPanelProps) {
  const [message, setMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const { data: messages = [], isLoading } = useQuery<ChatMessage[]>({
    queryKey: ["/api/sessions", sessionId, "messages"],
    enabled: !!sessionId,
  });

  const chatMutation = useMutation({
    mutationFn: async (content: string) => {
      const res = await apiRequest("POST", `/api/sessions/${sessionId}/chat`, {
        message: content,
      });
      return await res.json();
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sessions", sessionId, "messages"] });
      
      // Auto-execute actions if any
      if (response.actions && response.actions.length > 0) {
        // Use requestAnimationFrame for better timing
        requestAnimationFrame(() => {
          onExecuteActions(response.actions);
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Message failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const sendMessage = () => {
    if (!message.trim()) return;
    
    setIsTyping(true);
    chatMutation.mutate(message);
    setMessage("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!chatMutation.isPending) {
      setIsTyping(false);
    }
  }, [chatMutation.isPending]);

  const formatTime = (date: string | Date | null) => {
    if (!date) return '';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Chat Header */}
      <div className="bg-card border-b border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <Bot className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">AI Assistant</h3>
              <p className="text-sm text-muted-foreground">
                {isTyping ? (
                  <span className="flex items-center space-x-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>Thinking...</span>
                  </span>
                ) : (
                  "Ready to help"
                )}
              </p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            size="sm"
            className="text-muted-foreground hover:text-foreground"
            data-testid="button-chat-settings"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      {/* Chat Messages */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {isLoading ? (
            <div className="flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
                <Bot className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h3 className="font-medium text-foreground mb-2">Welcome to BrowserBot!</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  I can help you navigate the web and automate tasks. Try commands like:
                </p>
                <div className="text-xs text-muted-foreground space-y-1 text-left max-w-xs mx-auto">
                  <div>• "Search for coffee shops near me"</div>
                  <div>• "Go to Amazon and find wireless headphones"</div>
                  <div>• "Fill out this form with my information"</div>
                  <div>• "Order me a coffee from Starbucks"</div>
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`flex items-start space-x-3 ${
                msg.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''
              }`}>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  msg.role === 'user' 
                    ? 'bg-accent' 
                    : 'bg-primary'
                }`}>
                  {msg.role === 'user' ? (
                    <User className="h-4 w-4 text-accent-foreground" />
                  ) : (
                    <Bot className="h-4 w-4 text-primary-foreground" />
                  )}
                </div>
                <div className={`flex-1 ${msg.role === 'user' ? 'text-right' : ''}`}>
                  <div className={`rounded-lg p-3 inline-block max-w-[80%] ${
                    msg.role === 'user' 
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-muted'
                  }`}>
                    <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    {msg.actions && Array.isArray(msg.actions) && msg.actions.length > 0 ? (
                      <div className="mt-2 space-y-1">
                        {(msg.actions as BrowserAction[]).map((action: BrowserAction, index: number) => (
                          <div key={`action-${index}`} className="flex items-center space-x-2 text-xs">
                            <Check className="h-3 w-3 text-green-500" />
                            <span className="text-muted-foreground">{action?.description || 'Action performed'}</span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted-foreground mt-1 block">
                    {formatTime(msg.createdAt)}
                  </span>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>
      
      {/* Chat Input */}
      <div className="p-4 border-t border-border">
        <div className="flex items-end space-x-3">
          <div className="flex-1">
            <div className="flex items-end bg-input border border-border rounded-lg overflow-hidden">
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder="Tell me what you'd like me to do on the web..."
                className="flex-1 bg-transparent border-none resize-none focus:ring-0 min-h-[44px] max-h-[120px]"
                rows={1}
                data-testid="textarea-chat-input"
              />
              <div className="flex items-center space-x-1 p-2">
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="p-1 h-auto text-muted-foreground hover:text-foreground"
                  data-testid="button-attach-file"
                >
                  <Paperclip className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="p-1 h-auto text-muted-foreground hover:text-foreground"
                  data-testid="button-voice-input"
                >
                  <Mic className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
          <Button 
            onClick={sendMessage}
            disabled={!message.trim() || chatMutation.isPending}
            className="p-3"
            data-testid="button-send-message"
          >
            {chatMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
        
        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2 mt-3">
          <Button 
            variant="secondary" 
            size="sm" 
            className="text-xs"
            data-testid="button-take-control"
          >
            Take control
          </Button>
          <Button 
            variant="secondary" 
            size="sm" 
            className="text-xs"
            data-testid="button-pause-automation"
          >
            Pause automation
          </Button>
          <Button 
            variant="secondary" 
            size="sm" 
            className="text-xs"
            onClick={() => {
              queryClient.invalidateQueries({ queryKey: ["/api/sessions", sessionId, "messages"] });
            }}
            data-testid="button-clear-chat"
          >
            Clear chat
          </Button>
        </div>
      </div>
    </div>
  );
}
