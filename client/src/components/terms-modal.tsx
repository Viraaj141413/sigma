import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept: () => void;
}

export function TermsModal({ isOpen, onClose, onAccept }: TermsModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh]" data-testid="modal-terms">
        <DialogHeader>
          <DialogTitle>Terms of Service</DialogTitle>
          <DialogDescription>
            Please read and accept our terms of service to continue
          </DialogDescription>
        </DialogHeader>
        
        <ScrollArea className="h-96 w-full rounded-md border p-4">
          <div className="space-y-4 text-sm text-muted-foreground">
            <div>
              <h4 className="font-semibold text-foreground mb-2">1. Acceptance of Terms</h4>
              <p>By using BrowserBot, you agree to these terms and conditions. This service allows AI-powered web automation through natural language commands.</p>
            </div>
            
            <div>
              <h4 className="font-semibold text-foreground mb-2">2. Service Description</h4>
              <p>BrowserBot provides automated web browsing capabilities through AI interpretation of user commands. The service operates headless browsers to perform actions on behalf of users.</p>
            </div>
            
            <div>
              <h4 className="font-semibold text-foreground mb-2">3. User Responsibilities</h4>
              <p>Users are responsible for ensuring their automated actions comply with target websites' terms of service and applicable laws. Users maintain full control and can intervene at any time.</p>
            </div>
            
            <div>
              <h4 className="font-semibold text-foreground mb-2">4. Privacy and Data</h4>
              <p>We process automation commands and browser session data to provide the service. We do not store personal information entered into third-party websites during automation.</p>
            </div>
            
            <div>
              <h4 className="font-semibold text-foreground mb-2">5. Limitations</h4>
              <p>The service is provided "as is" without warranties. We are not responsible for actions performed by the automated browser or their consequences.</p>
            </div>
            
            <div>
              <h4 className="font-semibold text-foreground mb-2">6. Termination</h4>
              <p>We reserve the right to terminate accounts that violate these terms or engage in harmful activities.</p>
            </div>
            
            <div>
              <h4 className="font-semibold text-foreground mb-2">7. Changes to Terms</h4>
              <p>We may update these terms at any time. Continued use of the service constitutes acceptance of modified terms.</p>
            </div>
          </div>
        </ScrollArea>
        
        <DialogFooter>
          <Button 
            variant="outline" 
            onClick={onClose}
            data-testid="button-terms-close"
          >
            Cancel
          </Button>
          <Button 
            onClick={onAccept}
            data-testid="button-terms-accept"
          >
            Accept Terms
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
