import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, RotateCcw, Lock, MoreVertical } from "lucide-react";

interface BrowserPreviewProps {
  sessionId: string;
  currentUrl: string;
  onControlAction: (action: string) => void;
}

export function BrowserPreview({ sessionId, currentUrl, onControlAction }: BrowserPreviewProps) {
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [ws, setWs] = useState<WebSocket | null>(null);

  useEffect(() => {
    // Connect to WebSocket for real-time browser preview
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.hostname;
    const port = window.location.port || (window.location.protocol === "https:" ? "443" : "80");
    const wsUrl = `${protocol}//${host}:${port}/ws`;
    const socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      console.log("WebSocket connected");
      // Subscribe to session updates
      socket.send(JSON.stringify({
        type: 'subscribe',
        sessionId: sessionId
      }));
      setWs(socket);
    };

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'screenshot') {
          setScreenshot(message.data);
        }
      } catch (error) {
        console.error("WebSocket message error:", error);
      }
    };

    socket.onclose = () => {
      console.log("WebSocket disconnected");
      setWs(null);
    };

    socket.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    return () => {
      socket.close();
    };
  }, [sessionId]);

  return (
    <div className="h-full flex flex-col">
      {/* Browser Toolbar */}
      <div className="bg-muted rounded-t-lg p-3 border-b border-border">
        <div className="flex items-center space-x-3">
          {/* Browser Controls */}
          <div className="flex items-center space-x-1">
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
            <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
            <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          </div>
          
          {/* Navigation */}
          <div className="flex items-center space-x-2">
            <Button 
              variant="ghost" 
              size="sm"
              className="p-1 h-auto text-muted-foreground hover:text-foreground"
              data-testid="button-browser-back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm"
              className="p-1 h-auto text-muted-foreground hover:text-foreground"
              data-testid="button-browser-forward"
            >
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm"
              className="p-1 h-auto text-muted-foreground hover:text-foreground"
              data-testid="button-browser-refresh"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
          
          {/* URL Bar */}
          <div className="flex-1 max-w-md">
            <div className="flex items-center bg-input border border-border rounded-md px-3 py-1">
              <Lock className="h-4 w-4 text-green-500 mr-2" />
              <span className="text-sm text-foreground truncate" data-testid="text-current-url">
                {currentUrl}
              </span>
            </div>
          </div>
          
          {/* Browser Menu */}
          <Button 
            variant="ghost" 
            size="sm"
            className="p-1 h-auto text-muted-foreground hover:text-foreground"
            data-testid="button-browser-menu"
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      {/* Browser Viewport */}
      <div className="flex-1 bg-white rounded-b-lg overflow-hidden">
        {screenshot ? (
          <img
            src={`data:image/png;base64,${screenshot}`}
            alt="Browser screenshot"
            className="w-full h-full object-contain"
            data-testid="img-browser-screenshot"
          />
        ) : (
          <div className="h-full flex flex-col items-center justify-center bg-white text-black p-8">
            <div className="text-center space-y-4">
              <div className="text-4xl font-bold text-blue-500 mb-4">Google</div>
              <div className="w-full max-w-md">
                <div className="flex items-center bg-white border border-gray-300 rounded-full px-4 py-3 shadow-lg">
                  <span className="flex-1 text-gray-500 text-left">Search Google or type a URL</span>
                </div>
              </div>
              <div className="flex space-x-4 mt-6">
                <div className="px-6 py-2 bg-gray-100 text-gray-800 rounded">Google Search</div>
                <div className="px-6 py-2 bg-gray-100 text-gray-800 rounded">I'm Feeling Lucky</div>
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Browser Status Bar */}
      <div className="bg-muted p-2 text-xs text-muted-foreground flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <span data-testid="text-browser-status">
            {ws ? "Connected" : "Connecting..."}
          </span>
          <span>•</span>
          <span>Live preview enabled</span>
        </div>
        <div className="flex items-center space-x-2">
          <Lock className="h-3 w-3 text-green-500" />
          <span>Secure</span>
        </div>
      </div>
    </div>
  );
}
