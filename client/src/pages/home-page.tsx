import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { BrowserPreview } from "@/components/browser-preview";
import { ChatPanel } from "@/components/chat-panel";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { AutomationSession } from "@shared/schema";
import { Bot, User, Pause, Square, Hand, LogOut } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function HomePage() {
  const { user, logoutMutation } = useAuth();
  const [currentSession, setCurrentSession] = useState<AutomationSession | null>(null);
  const { toast } = useToast();

  // Create initial session
  const createSessionMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/sessions");
      return await res.json();
    },
    onSuccess: (session) => {
      setCurrentSession(session);
    },
    onError: (error) => {
      toast({
        title: "Failed to start session",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const executeActionsMutation = useMutation({
    mutationFn: async (actions: any[]) => {
      const res = await apiRequest("POST", `/api/sessions/${currentSession?.id}/execute`, {
        actions,
      });
      return await res.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sessions"] });
      if (result.results.some((r: any) => !r.success)) {
        const failed = result.results.find((r: any) => !r.success);
        toast({
          title: "Action failed",
          description: failed.message,
          variant: "destructive",
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Execution failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const controlSessionMutation = useMutation({
    mutationFn: async (action: string) => {
      const res = await apiRequest("POST", `/api/sessions/${currentSession?.id}/control`, {
        action,
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sessions"] });
    },
  });

  // Removed auto session creation - user must click Start Session button

  const handleControlAction = (action: string) => {
    controlSessionMutation.mutate(action);
    toast({
      title: `Session ${action}`,
      description: `Automation has been ${action}d`,
    });
  };

  const handleExecuteActions = (actions: any[]) => {
    executeActionsMutation.mutate(actions);
  };

  if (!currentSession) {
    return (
      <div className="min-h-screen bg-background flex">
        {/* Left Side - Welcome */}
        <div className="w-1/2 flex items-center justify-center p-8">
          <div className="max-w-md text-center space-y-8">
            <div className="w-20 h-20 bg-primary rounded-2xl flex items-center justify-center mx-auto">
              <Bot className="h-10 w-10 text-primary-foreground" />
            </div>
            <div className="space-y-4">
              <h1 className="text-4xl font-bold text-foreground">
                Welcome to BrowserBot
              </h1>
              <p className="text-lg text-muted-foreground">
                Your AI-powered web automation assistant is ready to help. Start a new session to begin automating tasks across the web.
              </p>
            </div>
            <div className="space-y-4">
              <Button
                size="lg"
                className="w-full text-lg py-6"
                onClick={() => createSessionMutation.mutate()}
                disabled={createSessionMutation.isPending}
              >
                {createSessionMutation.isPending ? (
                  <>
                    <Bot className="h-5 w-5 mr-2 animate-spin" />
                    Starting Session...
                  </>
                ) : (
                  <>
                    <Bot className="h-5 w-5 mr-2" />
                    Start Session
                  </>
                )}
              </Button>
              <p className="text-sm text-muted-foreground">
                Click to initialize your browser automation session
              </p>
            </div>
          </div>
        </div>

        {/* Right Side - Features Preview */}
        <div className="w-1/2 bg-muted flex items-center justify-center p-8">
          <div className="max-w-md space-y-8">
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-foreground">
                What you can do:
              </h2>
              <div className="space-y-4">
                <div className="flex items-start space-x-3">
                  <div className="w-2 h-2 bg-green-500 rounded-full mt-2"></div>
                  <div>
                    <p className="font-medium text-foreground">Natural Language Commands</p>
                    <p className="text-sm text-muted-foreground">Just tell the AI what you want to do in plain English</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                  <div>
                    <p className="font-medium text-foreground">Live Browser Preview</p>
                    <p className="text-sm text-muted-foreground">Watch the AI navigate websites in real-time</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="w-2 h-2 bg-purple-500 rounded-full mt-2"></div>
                  <div>
                    <p className="font-medium text-foreground">Take Control Anytime</p>
                    <p className="text-sm text-muted-foreground">Pause automation and take manual control when needed</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-background rounded-lg p-6 space-y-4">
              <h3 className="font-semibold text-foreground">Example Commands:</h3>
              <div className="space-y-2 text-sm text-muted-foreground">
                <div className="bg-muted rounded p-2">"Search for coffee shops near me"</div>
                <div className="bg-muted rounded p-2">"Go to Amazon and find wireless headphones"</div>
                <div className="bg-muted rounded p-2">"Fill out this form with my information"</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border p-4 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <Bot className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-lg text-foreground">BrowserBot</span>
          </div>
          <div className="text-sm text-muted-foreground">
            AI-Powered Web Automation
          </div>
        </div>
        
        <div className="flex items-center space-x-4">
          {/* Status Indicator */}
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-sm text-muted-foreground" data-testid="text-connection-status">
              Connected
            </span>
          </div>
          
          {/* Control Buttons */}
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={() => handleControlAction("paused")}
              data-testid="button-pause-automation"
            >
              <Pause className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={() => handleControlAction("stopped")}
              data-testid="button-stop-automation"
            >
              <Square className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={() => handleControlAction("manual")}
              data-testid="button-take-control"
            >
              <Hand className="h-4 w-4" />
            </Button>
          </div>
          
          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                className="flex items-center space-x-2 text-sm"
                data-testid="button-user-menu"
              >
                <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center">
                  <User className="h-4 w-4 text-muted-foreground" />
                </div>
                <span data-testid="text-username">
                  {user?.firstName ? `${user.firstName} ${user.lastName}` : user?.username}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem 
                onClick={() => logoutMutation.mutate()}
                data-testid="button-logout"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      
      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Browser Preview Panel */}
        <div className="w-3/5 p-4 border-r border-border">
          <BrowserPreview
            sessionId={currentSession.id}
            currentUrl={currentSession.currentUrl || "https://www.google.com"}
            onControlAction={handleControlAction}
          />
        </div>
        
        {/* Chat Panel */}
        <div className="w-2/5 flex flex-col">
          <ChatPanel
            sessionId={currentSession.id}
            onExecuteActions={handleExecuteActions}
          />
        </div>
      </div>
      
      {/* Footer Status Bar */}
      <footer className="bg-card border-t border-border p-2 text-xs text-muted-foreground">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <span data-testid="text-session-info">Session: {currentSession.id.slice(0, 8)}</span>
            <span>•</span>
            <span>Status: {currentSession.status}</span>
            <span>•</span>
            <span>Live preview active</span>
          </div>
          <div className="flex items-center space-x-2">
            <span>AI Status:</span>
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span data-testid="text-ai-status">Active</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
